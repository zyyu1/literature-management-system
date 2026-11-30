import { TransportError } from '../../wp-sync-2-sync-cycle/src/transport.mjs';

const DAV = 'DAV:';
const NAME = '[A-Za-z_][\\w.-]*(?::[A-Za-z_][\\w.-]*)?';
const ATTRIBUTE = new RegExp('^\\s+(' + NAME + ')\\s*=\\s*(?:"([^"<]*)"|\'([^\'<]*)\')');
const OPENING = new RegExp('^<(' + NAME + ')(?=[\\s/>])');
const CLOSING = new RegExp('^</(' + NAME + ')\\s*>');
const INVALID_CHAR = /[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]/u;
const ENTITIES = { amp: '&', lt: '<', gt: '>', apos: "'", quot: '"' };

function invalid() {
  return new TransportError('PROPFIND_XML_INVALID', 'Invalid WebDAV multistatus');
}

function xmlText(value) {
  if (INVALID_CHAR.test(value) || /&(?!amp;|lt;|gt;|apos;|quot;)/.test(value)) throw invalid();
  return value.replace(/&(amp|lt|gt|apos|quot);/g, (_, name) => ENTITIES[name]);
}

function loadTree(input) {
  let xml;
  try {
    xml = new TextDecoder('utf-8', { fatal: true }).decode(input);
  } catch {
    throw invalid();
  }
  const document = { children: [], text: '', namespaces: new Map([['xml', 'http://www.w3.org/XML/1998/namespace']]) };
  const stack = [document];
  let index = xml.match(/^<\?xml\s+version=(?:"1\.0"|'1\.0')(?:\s+encoding=(?:"UTF-8"|'UTF-8'))?(?:\s+standalone=(?:"(?:yes|no)"|'(?:yes|no)'))?\s*\?>/i)?.[0].length ?? 0;
  while (index < xml.length) {
    const parent = stack.at(-1);
    if (xml[index] !== '<') {
      const next = xml.indexOf('<', index);
      const end = next === -1 ? xml.length : next;
      parent.text += xmlText(xml.slice(index, end));
      index = end;
      continue;
    }
    const fragment = xml.slice(index);
    const closing = CLOSING.exec(fragment);
    if (closing) {
      if (stack.length === 1 || parent.name !== closing[1]) throw invalid();
      stack.pop();
      index += closing[0].length;
      continue;
    }
    const opening = OPENING.exec(fragment);
    if (!opening || stack.length > 32) throw invalid();
    const namespaces = new Map(parent.namespaces);
    const attributes = new Set();
    let cursor = index + opening[0].length;
    let attr;
    while ((attr = ATTRIBUTE.exec(xml.slice(cursor)))) {
      if (attributes.has(attr[1])) throw invalid();
      attributes.add(attr[1]);
      const value = xmlText(attr[2] ?? attr[3]);
      if (attr[1] === 'xmlns') namespaces.set('', value);
      if (attr[1].startsWith('xmlns:')) {
        const prefix = attr[1].slice(6);
        if (!value || prefix === 'xml' || prefix === 'xmlns') throw invalid();
        namespaces.set(prefix, value);
      }
      cursor += attr[0].length;
    }
    const end = /^\s*(\/?)>/.exec(xml.slice(cursor));
    if (!end) throw invalid();
    const name = opening[1];
    const parts = name.split(':');
    const prefix = parts.length === 2 ? parts[0] : '';
    if (prefix && !namespaces.has(prefix)) throw invalid();
    for (const attribute of attributes) {
      const [attrPrefix, local] = attribute.split(':');
      if (local && attrPrefix !== 'xmlns' && !namespaces.has(attrPrefix)) throw invalid();
    }
    const node = {
      name, local: parts.at(-1), namespace: namespaces.get(prefix),
      namespaces, children: [], text: '',
    };
    parent.children.push(node);
    if (!end[1]) stack.push(node);
    index = cursor + end[0].length;
  }
  if (stack.length !== 1 || document.text.trim() || document.children.length !== 1) throw invalid();
  return document.children[0];
}

function matching(node, local) {
  return node.children.filter((child) => child.namespace === DAV && child.local === local);
}

function unique(node, local, required = false) {
  const children = matching(node, local);
  if (children.length > 1 || (required && children.length !== 1)) throw invalid();
  return children[0];
}

function content(node) {
  if (node.children.length) throw invalid();
  return node.text.trim();
}

export function parseETag(value) {
  return typeof value === 'string' && /^(?:W\/)?"[\x21\x23-\x7e\x80-\xff]*"$/.test(value)
    ? value
    : undefined;
}

function parseHref(href) {
  const absolute = /^(https?:\/\/[^/?#]+)(\/[^?#]*)$/.exec(href);
  const pathname = absolute ? absolute[2] : href;
  if (!pathname.startsWith('/') || pathname.startsWith('//') || /[?#\\]/.test(pathname)) throw invalid();
  const parts = pathname.replace(/\/$/, '').slice(1).split('/');
  try {
    const decoded = parts.map((part) => {
      const value = decodeURIComponent(part);
      if (!value || value === '.' || value === '..' || /[/\\\x00]/.test(value)) throw invalid();
      return value;
    });
    return { origin: absolute?.[1] ?? null, path: '/' + decoded.join('/') };
  } catch {
    throw invalid();
  }
}

export function parseMultistatus(input, maxBytes = 256 * 1024) {
  const bytes = typeof input === 'string' ? Buffer.from(input) : input;
  if (!(bytes instanceof Uint8Array) || (typeof input === 'string' && INVALID_CHAR.test(input))) throw invalid();
  if (bytes.length > maxBytes) throw new TransportError('BODY_TOO_LARGE', 'WebDAV response exceeds its byte limit');
  const root = loadTree(bytes);
  if (root.namespace !== DAV || root.local !== 'multistatus' || root.text.trim()) throw invalid();
  const responses = matching(root, 'response');
  if (responses.length !== root.children.length) throw invalid();
  return responses.flatMap((response) => {
    if (response.text.trim()) throw invalid();
    const href = parseHref(content(unique(response, 'href', true)));
    const byStatus = matching(response, 'propstat');
    const responseStatus = unique(response, 'status');
    if (responseStatus) {
      if (byStatus.length || !/^HTTP\/1\.[01] [2-5]\d\d(?: .*)?$/.test(content(responseStatus))) throw invalid();
      return [];
    }
    if (!byStatus.length) throw invalid();
    const props = byStatus.flatMap((propstat) => {
      const status = content(unique(propstat, 'status', true));
      const prop = unique(propstat, 'prop', true);
      if (propstat.text.trim() || prop.text.trim() || !/^HTTP\/1\.[01] [2-5]\d\d(?: .*)?$/.test(status)) throw invalid();
      return /^HTTP\/1\.[01] 2/.test(status) ? prop.children : [];
    });
    if (!props.length) return [];
    const type = unique({ children: props }, 'resourcetype');
    const etag = unique({ children: props }, 'getetag');
    const record = { ...href, collection: type ? Boolean(unique(type, 'collection')) : false };
    const validTag = etag && parseETag(content(etag));
    if (validTag) record.etag = validTag;
    return [record];
  });
}
