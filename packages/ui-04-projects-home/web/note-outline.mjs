// UI-7 D1: pure outline model for the detail page (left outline, one section at a time). No DOM here.
// Item ids are also the URL hash: '#field=<noteKey>' for note fields, '#section=<quotes|import|info>' for the rest.
export const SECTION_IDS = ['quotes', 'import', 'info'];

// keys: the editor's note keys in order (five in demo mode, seven in local mode).
// local: local mode, hasImports: an imports entity exists for this paper.
export function outlineItems({ keys, local = false, hasImports = false }) {
  const items = keys.map((key) => ({ id: 'field:' + key, kind: 'field', key }));
  if (local && hasImports) items.push({ id: 'section:quotes', kind: 'section', key: 'quotes' }, { id: 'section:import', kind: 'section', key: 'import' });
  items.push({ id: 'section:info', kind: 'section', key: 'info' });
  return items;
}
export function hashFor(item) {
  return '#' + (item.kind === 'field' ? 'field=' : 'section=') + item.key;
}
// An unknown, malformed or unavailable hash falls back to the first item (the first note field).
export function itemFromHash(hash, items) {
  const match = /^#(field|section)=([A-Za-z]{1,40})$/.exec(String(hash ?? ''));
  if (!match) return items[0];
  return items.find((item) => item.id === match[1] + ':' + match[2]) ?? items[0];
}
// Arrow keys move focus only (manual activation); Enter or Space then selects the focused tab.
export function moveFocus(count, current, key) {
  if (!count) return -1;
  if (key === 'ArrowDown' || key === 'ArrowRight') return (current + 1) % count;
  if (key === 'ArrowUp' || key === 'ArrowLeft') return (current - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return current;
}
// D1: only the selected item is shown. Returns a Map of item id -> visible.
export function visibility(items, selectedId) {
  return new Map(items.map((item) => [item.id, item.id === selectedId]));
}
export const isFilled = (fields, key) => typeof fields?.[key] === 'string' && fields[key].trim() !== '';
export function itemLabel(strings, item) {
  if (item.kind === 'field') {
    const index = ['researchQuestion', 'argumentsAndContent', 'theoriesAndMethods', 'contributionsAndInnovations', 'limitations'].indexOf(item.key);
    return index >= 0 ? strings.fields[index] : strings.extraFields[item.key];
  }
  return strings.sections[item.key];
}
