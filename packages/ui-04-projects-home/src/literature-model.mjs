import { confirmedResource } from './project-model.mjs';

export const statuses = ['To Read', 'Reading', 'Read'];
export const tabs = ['all', 'important'];
export const sortKeys = ['addedAt', 'year', 'title', 'readingStatus'];
const collator = new Intl.Collator('zh-CN', { sensitivity: 'base', numeric: true });
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
export const identity = (paper) => [paper.libraryType, paper.libraryId, paper.itemKey].join('/');
const fold = (text) => text.normalize('NFC').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

function textIndex(value) {
  let text = '';
  const offsets = [];
  for (const match of value.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    const part = fold(match[0]);
    text += part;
    for (let i = 0; i < part.length; i++) offsets.push([match.index, match.index + match[0].length]);
  }
  return { text, offsets };
}

export function matchPaper(paper, query) {
  const authorFields = paper.creators.map(String);
  const fields = [paper.title, ...authorFields, String(paper.year ?? ''), paper.doi ?? ''];
  const terms = fold(query).trim().split(/\s+/u).filter(Boolean);
  const indexes = fields.map(textIndex);
  const matched = terms.every((term) => indexes.some(({ text }) => text.includes(term)));
  const ranges = matched ? indexes.map(({ text, offsets }) => {
    const found = [];
    for (const term of terms) {
      for (let start = text.indexOf(term); start !== -1; start = text.indexOf(term, start + 1)) {
        found.push([offsets[start][0], offsets[start + term.length - 1][1]]);
      }
    }
    const merged = [];
    for (const range of found.sort((a, b) => a[0] - b[0])) {
      const previous = merged.at(-1);
      if (previous && range[0] <= previous[1]) previous[1] = Math.max(previous[1], range[1]);
      else merged.push(range);
    }
    return merged;
  }) : [];
  return { matched, ranges };
}

export function createLiteratureView() {
  return { tab: 'all', query: '', status: '', sort: {
    all: { key: 'addedAt', direction: 'desc' },
    important: { key: 'importantMarkedAt', direction: 'desc' },
  } };
}

export function selectLiteratureTab(view, tab) {
  view.tab = tab;
}

export function sortPapers(rows, { key, direction }) {
  const factor = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (key === 'year' && (a.year == null || b.year == null) && a.year !== b.year) return a.year == null ? 1 : -1;
    const order = key === 'title' ? collator.compare(a.title, b.title) :
      key === 'readingStatus' ? statuses.indexOf(a.readingStatus) - statuses.indexOf(b.readingStatus) :
      compare(a[key], b[key]);
    return order ? order * factor : compare(identity(a), identity(b));
  });
}

export function literatureResult(rows, view) {
  const inTab = view.tab === 'important' ? rows.filter((row) => row.important) : rows;
  const matches = new Map(inTab.map((row) => [identity(row), matchPaper(row, view.query)]));
  const filtered = inTab.filter((row) => matches.get(identity(row)).matched &&
    (!view.status || row.readingStatus === view.status));
  return { rows: sortPapers(filtered, view.sort[view.tab]), matches, total: inTab.length,
    counts: { all: rows.length, important: rows.filter((row) => row.important).length } };
}

export function createPaperWrites({ request, refresh, confirm, changed }) {
  const entries = new Map();
  async function write(key, action) {
    if (entries.get(key)?.pending) return;
    entries.set(key, { action, pending: true });
    changed(key);
    let status = 'failed';
    let canRetry = true;
    try {
      const { code, body } = await request(key, action);
      const resource = confirmedResource(code, body);
      if (resource && confirm(key, action, resource)) status = 'saved';
      else if (code === 412 || code >= 500 || body?.outcome === 'UNKNOWN' || resource ||
          ['STALE_MODEL_RUN', 'TARGET_QUARANTINED'].includes(body?.error?.code)) {
        status = code === 412 ? 'stale' : 'unknown';
        canRetry = false;
        canRetry = await refresh(key, action);
      }
    } catch {
      status = 'unknown';
      canRetry = false;
      canRetry = await refresh(key, action).catch(() => false);
    } finally {
      entries.set(key, { action, pending: false, status, canRetry: status !== 'saved' && canRetry });
      changed(key);
    }
  }
  return { write, get: (key) => entries.get(key), clearSaved(key) {
    if (entries.get(key)?.status === 'saved') entries.delete(key);
  } };
}
