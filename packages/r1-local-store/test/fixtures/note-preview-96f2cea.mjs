// FIX-1 item 4 test oracle: the renderer exactly as of commit 96f2cea (UI-8 candidate before the Amendment 1 performance change).
// Not imported by any product code. test/fix1.test.mjs compares the current renderer with this file on a generated corpus.
// UI-8 D1: deterministic Markdown renderer for research notes. No raw HTML ever reaches the output, no third-party library.
// renderNote(source, {math}) returns an HTML string. `math(tex, display)` is an optional hook that returns HTML for a formula
// (the page passes KaTeX with trust:false); without it a formula is shown as its source text, so the renderer stays pure and testable.
export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
export function safeNoteUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}
const tick = String.fromCharCode(96);
const MAX_LIST_DEPTH = 4;
const MAX_QUOTE_DEPTH = 6;
const ESCAPABLE = /[\\`*_{}[\]()#+\-.!|$~<>"'&]/;
const isSpace = (char) => char === undefined || /\s/.test(char);
const isWord = (char) => char !== undefined && /[\p{L}\p{N}]/u.test(char);

// Inline math: `$` not followed by a space, closing `$` not preceded by a space and not followed by a digit; one line.
export function findInlineMath(text, start) {
  if (text[start] !== '$' || text[start + 1] === '$' || isSpace(text[start + 1])) return -1;
  for (let j = start + 1; j < text.length; j++) {
    const char = text[j];
    if (char === '\n') return -1;
    if (char === '\\') { j++; continue; }
    if (char === '$') {
      if (isSpace(text[j - 1]) || /\d/.test(text[j + 1] ?? '')) return -1;
      return j;
    }
  }
  return -1;
}
function mathHtml(tex, display, options) {
  if (typeof options.math === 'function') return options.math(tex, display);
  return display ? '<pre class="math-source">' + escapeHtml('$$\n' + tex + '\n$$') + '</pre>' : '<code class="math-source">' + escapeHtml('$' + tex + '$') + '</code>';
}
function inline(text, options, noLink = false) {
  let out = '';
  let i = 0;
  const n = text.length;
  while (i < n) {
    const char = text[i];
    if (char === '\\' && i + 1 < n && ESCAPABLE.test(text[i + 1])) { out += escapeHtml(text[i + 1]); i += 2; continue; }
    if (char === '\n') { out += '<br>'; i++; continue; }
    if (char === tick) {
      let run = 1; while (text[i + run] === tick) run++;
      const fence = tick.repeat(run);
      let close = -1;
      for (let j = i + run; j < n; j++) {
        if (text[j] !== tick) continue;
        let length = 1; while (text[j + length] === tick) length++;
        if (length === run) { close = j; break; }
        j += length - 1;
      }
      if (close > 0) {
        let code = text.slice(i + run, close).replace(/\n/g, ' ');
        if (code.length > 2 && code.startsWith(' ') && code.endsWith(' ') && code.trim()) code = code.slice(1, -1);
        out += '<code>' + escapeHtml(code) + '</code>'; i = close + run; continue;
      }
      out += escapeHtml(fence); i += run; continue;
    }
    if (char === '$') {
      if (text[i + 1] === '$') {
        const close = text.indexOf('$$', i + 2);
        if (close > i + 2) { out += '<span class="math-display-inline">' + mathHtml(text.slice(i + 2, close).trim(), true, options) + '</span>'; i = close + 2; continue; }
      } else {
        const close = findInlineMath(text, i);
        if (close > 0) { out += mathHtml(text.slice(i + 1, close), false, options); i = close + 1; continue; }
      }
    }
    if (char === '[' && !noLink) {
      let depth = 0; let close = -1;
      for (let j = i; j < n; j++) {
        if (text[j] === '\\') { j++; continue; }
        if (text[j] === '[') depth++;
        else if (text[j] === ']' && --depth === 0) { close = j; break; }
      }
      const rest = close > 0 ? text.slice(close + 1).match(/^\(([^)\s]*)(?:\s+"[^"]*")?\)/) : null;
      if (rest) {
        const whole = text.slice(i, close + 1 + rest[0].length);
        const url = safeNoteUrl(rest[1]);
        out += url ? '<a href="' + escapeHtml(url) + '" rel="noopener noreferrer">' + inline(text.slice(i + 1, close), options, true) + '</a>' : escapeHtml(whole);
        i += whole.length; continue;
      }
    }
    if (char === '*' || char === '_' || char === '~') {
      const run = text.startsWith(char + char, i) ? 2 : 1;
      const mark = char.repeat(run);
      const intraword = char === '_' && isWord(text[i - 1]);
      if (!intraword && !(char === '~' && run === 1) && !isSpace(text[i + run])) {
        let close = -1;
        for (let j = i + run + 1; j < n; j++) {
          if (text[j] === '\\') { j++; continue; }
          if (text[j] === tick) { const skip = text.indexOf(tick, j + 1); if (skip > 0) j = skip; continue; }
          if (text.startsWith(mark, j) && !isSpace(text[j - 1]) && (run === 2 || text[j + 1] !== char) && !(char === '_' && isWord(text[j + run]))) { close = j; break; }
        }
        if (close > i + run) {
          const tag = char === '~' ? 'del' : run === 2 ? 'strong' : 'em';
          out += '<' + tag + '>' + inline(text.slice(i + run, close), options, noLink) + '</' + tag + '>'; i = close + run; continue;
        }
      }
    }
    out += escapeHtml(char); i++;
  }
  return out;
}

// ---- block level ----
export const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const ITEM = /^( *)([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
const QUOTE = /^ {0,3}>/;
const DELIMITER = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;

export function splitTableRow(line) {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  const cells = []; let cell = ''; let i = 0; let ended = false;
  while (i < text.length) {
    const char = text[i];
    if (char === '\\' && text[i + 1] === '|') { cell += '|'; i += 2; continue; }
    if (char === '\\') { cell += char + (text[i + 1] ?? ''); i += 2; continue; }
    if (char === tick) {
      let run = 1; while (text[i + run] === tick) run++;
      const close = text.indexOf(tick.repeat(run), i + run);
      if (close > 0) { cell += text.slice(i, close + run); i = close + run; continue; }
    }
    if (char === '$') { const close = findInlineMath(text, i); if (close > 0) { cell += text.slice(i, close + 1); i = close + 1; continue; } }
    if (char === '|') { cells.push(cell.trim()); cell = ''; i++; ended = i >= text.length; continue; }
    cell += char; i++;
  }
  if (!ended) cells.push(cell.trim());
  return cells;
}
export const isTableStart = (lines, i) => i + 1 < lines.length && lines[i].includes('|') && DELIMITER.test(lines[i + 1]) && lines[i + 1].includes('-') &&
  splitTableRow(lines[i + 1]).length === splitTableRow(lines[i]).length;
// Index of the line that closes the fence opened at `open` (or the last line when it never closes).
export function fenceEnd(lines, open) {
  const mark = lines[open].match(FENCE)[1];
  for (let j = open + 1; j < lines.length; j++) {
    const closing = lines[j].trim();
    if (closing.startsWith(mark) && closing.replace(new RegExp('^' + (mark[0] === tick ? tick : '~') + '+'), '').trim() === '') return j;
  }
  return lines.length - 1;
}
export const isFenceStart = (line) => { const match = line.match(FENCE); return Boolean(match) && !(match[1][0] === tick && match[2].includes(tick)); };
const startsBlock = (lines, i) => FENCE.test(lines[i]) || HEADING.test(lines[i]) || RULE.test(lines[i]) || QUOTE.test(lines[i]) || ITEM.test(lines[i]) ||
  lines[i].trim().startsWith('$$') || isTableStart(lines, i);

function renderList(rows, options) {
  const root = { indent: -1, type: null, items: [] };
  const levels = [root];
  let lastItem = null;
  for (const row of rows) {
    if (!row.marker) { if (lastItem) lastItem.text += '\n' + row.text.trim(); continue; }
    let level = levels.at(-1);
    if (level === root || row.indent > level.indent) {
      if (level !== root && levels.length - 1 >= MAX_LIST_DEPTH) { /* flatten beyond the fourth level */ }
      else {
        const child = { indent: row.indent, type: row.ordered ? 'ol' : 'ul', start: row.ordered ? Number.parseInt(row.marker, 10) : 1, items: [] };
        if (level === root) root.items.push(child); else lastItem.children.push(child);
        levels.push(child); level = child;
      }
    } else {
      while (levels.length > 2 && row.indent < level.indent) { levels.pop(); level = levels.at(-1); }
    }
    lastItem = { text: row.text, children: [] };
    level.items.push(lastItem);
  }
  const html = (list) => {
    const start = list.type === 'ol' && list.start !== 1 ? ' start="' + list.start + '"' : '';
    return '<' + list.type + start + '>' + list.items.map((item) => {
      const task = item.text.match(/^\[([ xX])\][ \t]+([\s\S]*)$/);
      const body = task ? '<input type="checkbox" disabled' + (task[1] === ' ' ? '' : ' checked') + '> ' + inline(task[2], options) : inline(item.text, options);
      return '<li' + (task ? ' class="task"' : '') + '>' + body + item.children.map(html).join('') + '</li>';
    }).join('') + '</' + list.type + '>';
  };
  return root.items.map(html).join('');
}

function renderBlocks(lines, options, depth) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (isFenceStart(line)) {
      const end = fenceEnd(lines, i);
      const closed = end > i && lines[end].trim().startsWith(line.match(FENCE)[1]);
      out.push('<pre><code>' + escapeHtml(lines.slice(i + 1, closed ? end : end + 1).join('\n')) + '</code></pre>');
      i = end + 1; continue;
    }
    if (line.trim().startsWith('$$')) {
      const rest = line.trim().slice(2);
      const same = rest.indexOf('$$');
      if (same >= 0 && rest.slice(same + 2).trim() === '') { out.push('<div class="math-display">' + mathHtml(rest.slice(0, same).trim(), true, options) + '</div>'); i++; continue; }
      let close = -1; const body = [rest];
      for (let j = i + 1; j < lines.length; j++) { const at = lines[j].indexOf('$$'); if (at >= 0) { body.push(lines[j].slice(0, at)); close = j; break; } body.push(lines[j]); }
      if (close >= 0) { out.push('<div class="math-display">' + mathHtml(body.join('\n').trim(), true, options) + '</div>'); i = close + 1; continue; }
    }
    const heading = line.match(HEADING);
    if (heading) { const level = Math.max(3, heading[1].length); out.push('<h' + level + '>' + inline(heading[2], options) + '</h' + level + '>'); i++; continue; }
    if (RULE.test(line) && !ITEM.test(line.replace(/^ +/, ''))) { out.push('<hr>'); i++; continue; }
    if (RULE.test(line)) { out.push('<hr>'); i++; continue; }
    if (isTableStart(lines, i)) {
      const header = splitTableRow(lines[i]);
      const align = splitTableRow(lines[i + 1]).map((cell) => (cell.startsWith(':') && cell.endsWith(':') ? 'c' : cell.endsWith(':') ? 'r' : cell.startsWith(':') ? 'l' : ''));
      const cellHtml = (tag, text, index) => '<' + tag + (align[index] ? ' class="al-' + align[index] + '"' : '') + '>' + inline(text, options) + '</' + tag + '>';
      const rows = []; i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) rows.push(splitTableRow(lines[i++]));
      out.push('<div class="table-wrap"><table><thead><tr>' + header.map((text, index) => cellHtml('th', text, index)).join('') + '</tr></thead><tbody>' +
        rows.map((row) => '<tr>' + header.map((_, index) => cellHtml('td', row[index] ?? '', index)).join('') + '</tr>').join('') + '</tbody></table></div>');
      continue;
    }
    if (QUOTE.test(line)) {
      const inner = [];
      while (i < lines.length && QUOTE.test(lines[i])) inner.push(lines[i++].replace(/^ {0,3}> ?/, ''));
      out.push('<blockquote>' + (depth < MAX_QUOTE_DEPTH ? renderBlocks(inner, options, depth + 1).join('\n') : '<p>' + inline(inner.join('\n'), options) + '</p>') + '</blockquote>'); continue;
    }
    if (ITEM.test(line)) {
      const rows = [];
      while (i < lines.length && lines[i].trim()) {
        const expanded = lines[i].replace(/^\t+/, (tabs) => ' '.repeat(4 * tabs.length));
        const match = expanded.match(ITEM);
        if (match) rows.push({ indent: match[1].length, marker: match[2], ordered: /\d/.test(match[2]), text: match[3] });
        else if (/^\s+\S/.test(expanded) && rows.length) rows.push({ text: expanded });
        else break;
        i++;
      }
      out.push(renderList(rows, options)); continue;
    }
    const para = [line.trimEnd()]; i++;
    while (i < lines.length && lines[i].trim() && !startsBlock(lines, i)) para.push(lines[i++].trimEnd());
    out.push('<p>' + inline(para.join('\n').trim(), options) + '</p>');
  }
  return out;
}

// HTML comments are hidden in the rendering and stay in the source; fenced code is left alone.
function withoutComments(lines) {
  const kept = []; let fence = null; let text = [];
  const flush = () => { if (text.length) { kept.push(...text.join('\n').replace(/<!--[\s\S]*?-->/g, '').split('\n')); text = []; } };
  for (const line of lines) {
    const match = line.match(FENCE);
    if (fence) { kept.push(line); if (match && match[1][0] === fence[0] && match[1].length >= fence.length && !match[2].trim()) fence = null; continue; }
    if (match && !(match[1][0] === tick && match[2].includes(tick))) { flush(); kept.push(line); fence = match[1]; continue; }
    text.push(line);
  }
  flush();
  return kept;
}
export function renderNote(source, options = {}) {
  const lines = String(source).split(/\r?\n/);
  return renderBlocks(withoutComments(lines), options, 0).join('\n');
}
