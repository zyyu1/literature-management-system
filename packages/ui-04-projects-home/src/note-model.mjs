export const noteKeys = ['researchQuestion', 'argumentsAndContent', 'theoriesAndMethods', 'contributionsAndInnovations', 'limitations'];
// UI-7 D1/D4: local mode adds two optional fields; demo/sandbox stays at the five WP-04 fields.
export const localNoteKeys = [...noteKeys, 'keyQuotes', 'other'];
export const noteKeysFor = (local) => (local ? localNoteKeys : noteKeys);
export const blankNote = (keys = noteKeys) => Object.fromEntries(keys.map((key) => [key, '']));
const tick = String.fromCharCode(96);
export const tools = {
  heading: ['## ', ''], bold: ['**', '**'], italic: ['*', '*'], list: ['- ', ''],
  numbered: ['1. ', ''], quote: ['> ', ''], code: [tick, tick], fence: ['\n'+tick.repeat(3)+'\n', '\n'+tick.repeat(3)+'\n'],
  link: ['[', '](https://)'], math: ['$', '$'], displayMath: ['\n$$\n', '\n$$\n'],
};
export function applyTool(field, action) {
  const pair = tools[action];
  if (!pair) return;
  const start = field.selectionStart;
  const end = field.selectionEnd;
  const inserted = pair[0] + field.value.slice(start, end) + pair[1];
  field.focus?.();
  field.setSelectionRange?.(start, end);
  const command = field.ownerDocument?.execCommand?.bind(field.ownerDocument) ?? (() => false);
  if (command('insertText', false, inserted) === false) {
    field.setRangeText(inserted, start, end, 'select');
  }
}

export function createToolbarFocus() {
  let current = null;
  return {
    focus(field) { current = field; },
    preview(field) { if (current === field) current = null; },
    blur() { current = null; },
    target() { return current; },
  };
}
export function shortcut(event, activeField) {
  if (event.altKey || !(event.ctrlKey || event.metaKey) || event.target !== activeField) return null;
  return { b: 'bold', i: 'italic', k: 'link' }[event.key.toLowerCase()] ?? null;
}
export function savedFilename(title, key) {
  const safe = String(title).replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_').replace(/^\.+|[. ]+$/g, '').slice(0, 100) || 'research-note';
  return safe + '_' + key + '_SAVED.md';
}
export function createNoteEditor({ read, put, changed = () => {}, schedule = setTimeout, cancel = clearTimeout, keys = noteKeys }) {
  const equal = (a, b) => JSON.stringify(keys.map((key) => a[key])) === JSON.stringify(keys.map((key) => b[key]));
  // An absent key means empty; keys outside this editor's list are not carried.
  const fill = (fields) => Object.fromEntries(keys.map((key) => [key, typeof fields?.[key] === 'string' ? fields[key] : '']));
  const state = { fields: blankNote(keys), saved: blankNote(keys), revision: null, runId: null,
    phase: 'loading', busy: false, conflict: null, dirty: false };
  let timer;
  let delay = 2000;
  let disposed = false;
  const emit = () => { state.dirty = !equal(state.fields, state.saved); if (!disposed) changed(state); };
  const later = (ms) => { cancel(timer); if (!disposed) timer = schedule(() => void save(), ms); };
  async function load() {
    try {
      const current = await read();
      state.runId = current.runId;
      state.revision = current.revision ?? null;
      state.fields = fill(current.fields);
      state.saved = structuredClone(state.fields);
      state.phase = 'ready';
    } catch { state.phase = 'unavailable'; }
    emit();
  }
  function edit(fields) {
    state.fields = structuredClone(fields);
    if (!state.conflict) { if (state.phase !== 'unknown') state.phase = 'dirty'; later(2000); }
    emit();
  }
  async function reconcile(sent, conflict) {
    try {
      const current = await read();
      state.runId = current.runId;
      const fields = fill(current.fields);
      if (!conflict && equal(fields, sent)) {
        state.saved = structuredClone(fields);
        state.revision = current.revision ?? null;
        state.phase = 'saved';
        return;
      }
      state.conflict = { fields, revision: current.revision ?? null };
      state.phase = 'conflict';
    } catch { state.phase = 'unknown'; }
  }
  async function save() {
    cancel(timer);
    if (disposed || state.busy || state.conflict || !state.runId || !state.dirty) return;
    if (state.phase === 'unknown') {
      state.busy = true;
      emit();
      await reconcile(state.saved, false);
      state.busy = false;
      emit();
      return;
    }
    const sent = structuredClone(state.fields);
    const previousRevision = state.revision;
    state.busy = true;
    state.phase = 'saving';
    emit();
    try {
      const result = await put(sent, previousRevision, state.runId);
      if (result.code === 412) await reconcile(sent, true);
      else if (result.code >= 200 && result.code < 300 && result.body?.outcome === 'CONFIRMED' &&
          typeof result.body.revision === 'string' && result.body.revision !== previousRevision) {
        state.saved = sent;
        state.revision = result.body.revision;
        state.phase = 'saved';
        delay = 2000;
      } else if (result.code >= 500 || result.body?.outcome === 'UNKNOWN') await reconcile(sent, false);
      else state.phase = 'failed';
    } catch { await reconcile(sent, false); }
    state.busy = false;
    emit();
    if (state.dirty && !state.conflict && state.phase !== 'unknown') {
      if (state.phase === 'failed') { later(delay); delay = Math.min(delay * 2, 30000); }
      else { state.phase = 'dirty'; later(2000); emit(); }
    }
  }
  async function keepMine() {
    if (!state.conflict || state.busy) return;
    state.saved = structuredClone(state.conflict.fields);
    state.revision = state.conflict.revision;
    state.conflict = null;
    emit();
    await save();
  }
  function useTheirs(confirm) {
    if (!state.conflict || !confirm()) return false;
    state.fields = structuredClone(state.conflict.fields);
    state.saved = structuredClone(state.fields);
    state.revision = state.conflict.revision;
    state.conflict = null;
    state.phase = 'ready';
    emit();
    return true;
  }
  return { state, load, edit, save, keepMine, useTheirs, dispose() { disposed = true; cancel(timer); } };
}
