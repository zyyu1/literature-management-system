// UI-8 D3: pure block model for the Typora-style editor. The field's Markdown string stays the single source of truth:
// joinBlocks(splitBlocks(text)) === text, byte for byte. Separators (blank lines, trailing newlines) live in `lead` and `after`.
import {FENCE, fenceEnd, isFenceStart, isTableStart, splitTableRow} from './note-preview.mjs';

const blank = (line) => /^[ \t\r]*$/.test(line);
const mathStart = (line) => line.trim().startsWith('$$');
// A `$$` block closes on the same line (`$$x$$`) or on the next line that contains `$$`.
function mathEnd(lines, open) {
  const rest = lines[open].trim().slice(2);
  if (rest.includes('$$')) return rest.slice(rest.indexOf('$$') + 2).trim() === '' ? open : -1;
  for (let j = open + 1; j < lines.length; j++) if (lines[j].includes('$$')) return j;
  return -1;
}
export function splitBlocks(text) {
  const source = String(text);
  const lines = source.split('\n');
  const starts = []; let offset = 0;
  for (const line of lines) { starts.push(offset); offset += line.length + 1; }
  const ranges = [];
  let closeLine = -1;
  for (let at = lines.length - 1; at >= 0 && closeLine < 0; at--) if (lines[at].includes('-->')) closeLine = at;
  let i = 0;
  while (i < lines.length) {
    if (blank(lines[i])) { i++; continue; }
    const first = i; let last = i;
    if (isFenceStart(lines[i])) {
      last = fenceEnd(lines, i);
      // an unclosed fence runs to the end of the text; trailing blank lines are separators, not code
      if (!(last > i && lines[last].trim().startsWith(lines[i].match(FENCE)[1]))) while (last > i && blank(lines[last])) last--;
    }
    else if (mathStart(lines[i]) && mathEnd(lines, i) >= 0) last = mathEnd(lines, i);
    else if (isTableStart(lines, i)) { last = i + 1; while (last + 1 < lines.length && !blank(lines[last + 1]) && lines[last + 1].includes('|')) last++; }
    else {
      for (;;) {
        while (last + 1 < lines.length && !blank(lines[last + 1]) && !isFenceStart(lines[last + 1]) &&
          !(mathStart(lines[last + 1]) && mathEnd(lines, last + 1) >= 0) && !isTableStart(lines, last + 1)) last++;
        // QA70 P2-1: an HTML comment that is still open at the end of the run continues (blank lines included) up to the line that
        // closes it, and the run goes on from there
        const run = lines.slice(first, last + 1).join('\n');
        const open = run.lastIndexOf('<!--');
        if (open < 0 || run.indexOf('-->', open + 4) >= 0 || closeLine <= last) break;
        let next = last + 1;
        while (next < lines.length && !lines[next].includes('-->')) next++;
        if (next >= lines.length) break;
        last = next;
      }
    }
    ranges.push([first, last]); i = last + 1;
  }
  if (!ranges.length) return { lead: source, blocks: [] };
  const end = (last) => starts[last] + lines[last].length;
  const blocks = ranges.map(([first, last], index) => {
    const from = starts[first]; const to = end(last);
    const next = index + 1 < ranges.length ? starts[ranges[index + 1][0]] : source.length;
    return { text: source.slice(from, to), after: source.slice(to, next) };
  });
  return { lead: source.slice(0, starts[ranges[0][0]]), blocks };
}
export const joinBlocks = (model) => model.lead + model.blocks.map((block) => block.text + block.after).join('');
export const fieldModel = (text) => {
  const model = splitBlocks(text);
  if (!model.blocks.length) return { lead: '', blocks: [{ text: '', after: model.lead }] }; // empty / blank field: one empty source block
  return model;
};

// ---- structural operations (each returns a new model plus where the caret goes) ----
export function setBlockText(model, index, text) {
  return { ...model, blocks: model.blocks.map((block, at) => (at === index ? { ...block, text } : block)) };
}
export function mergeWithPrevious(model, index) {
  if (index <= 0 || index >= model.blocks.length) return null;
  const previous = model.blocks[index - 1]; const current = model.blocks[index];
  const blocks = model.blocks.slice();
  blocks.splice(index - 1, 2, { text: previous.text + current.text, after: current.after });
  return { model: { ...model, blocks }, index: index - 1, caret: previous.text.length };
}
export function startBlockBelow(model, index) {
  const current = model.blocks[index];
  const blocks = model.blocks.slice();
  const trimmed = current.text.replace(/\n+$/, '');
  const separator = current.after === '' || current.after === '\n' ? '\n\n' : current.after;
  blocks.splice(index, 1, { text: trimmed, after: separator }, { text: '', after: current.after });
  return { model: { ...model, blocks }, index: index + 1, caret: 0 };
}
// Re-split after the user left a block, so blank lines typed inside it become separate blocks again.
// Offset of the first character of block `index` inside the joined field text.
export function blockStart(model, index) {
  let offset = model.lead.length;
  for (let at = 0; at < index; at++) offset += model.blocks[at].text.length + model.blocks[at].after.length;
  return offset;
}
// The block that holds `offset` (a separator belongs to the block before it) and the caret inside that block.
export function locate(model, offset) {
  let index = 0;
  for (let at = 0; at < model.blocks.length; at++) if (blockStart(model, at) <= offset) index = at;
  const caret = Math.max(0, Math.min(offset - blockStart(model, index), model.blocks[index].text.length));
  return { index, caret };
}
// A fenced code block or `$$` block that is not closed yet: Enter must keep adding lines there.
export function isOpenBlock(text) {
  const lines = String(text).split('\n');
  if (isFenceStart(lines[0])) { const end = fenceEnd(lines, 0); return end === 0 || !lines[end].trim().startsWith(lines[0].match(FENCE)[1]); }
  return mathStart(lines[0]) && mathEnd(lines, 0) < 0;
}
export const normalize = (model) => fieldModel(joinBlocks(model));

// ---- field-level undo / redo (D4): snapshots of the whole field, coalesced while typing ----
export function createHistory({ interval = 500, now = () => Date.now(), limit = 200 } = {}) {
  let stack = []; let index = -1; let stamp = 0;
  return {
    reset(value, meta = {}) { stack = [{ value, meta }]; index = 0; stamp = 0; },
    // typing: at most one new snapshot per `interval`; structural (force): always a new snapshot.
    record(value, meta = {}, { force = false } = {}) {
      const top = stack[index];
      if (top && top.value === value) { top.meta = meta; return false; }
      const at = now();
      stack.length = index + 1;
      if (!force && stamp && at - stamp < interval && index > 0) { stack[index] = { value, meta }; return true; }
      stack.push({ value, meta }); index = stack.length - 1; stamp = force ? 0 : at;
      if (stack.length > limit) { stack.shift(); index--; }
      return true;
    },
    // undo returns the restored snapshot plus the meta of the state it left (where the undone change happened).
    // leaving a block ends the typing run: the next edit starts a new snapshot instead of joining the last one (D4)
    seal() { stamp = 0; },
    undo() { if (index <= 0) return null; const leaving = stack[index].meta; index--; stamp = 0; return { ...stack[index], leaving }; },
    redo() { if (index >= stack.length - 1) return null; index++; stamp = 0; return { ...stack[index], leaving: stack[index].meta }; },
    canUndo: () => index > 0,
    canRedo: () => index < stack.length - 1,
    size: () => stack.length,
  };
}
export { FENCE, splitTableRow };
