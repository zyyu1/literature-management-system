// UI-8 D4: Typora-style block editing for one note field. The field's Markdown string (the hidden whole-field textarea) stays the
// single source of truth: every change goes through sync(), which writes joinBlocks(model) back into it, so storage, autosave,
// CAS, export and import see exactly what they saw before. Rendering is renderNote() per block; only the active block is a textarea.
import {fieldModel, joinBlocks, setBlockText, mergeWithPrevious, startBlockBelow, normalize, createHistory, blockStart, locate, isOpenBlock} from './note-blocks.mjs';
import {renderNote} from './note-preview.mjs';
import {setRenderedHtml} from './note-math.mjs';

const MIRRORED = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing', 'tabSize', 'textIndent',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'boxSizing'];

export function createBlockField({text, host, math, label = '', placeholder = '', onChange = () => {}, onActive = () => {}, keepFocus = () => false, shortcutFor = () => null, runShortcut = () => {}}) {
  const doc = host.ownerDocument;
  const container = doc.createElement('div');
  container.className = 'note-blocks';
  container.setAttribute('role', 'group');
  if (label) container.setAttribute('aria-label', label);
  host.append(container);
  const history = createHistory();
  let model = fieldModel(text.value);
  let activeIndex = -1;
  let elements = [];
  let mode = 'blocks';
  let mirror = null;

  const lone = () => model.blocks.length === 1 && model.blocks[0].text === '';
  const sync = () => { text.value = joinBlocks(model); };
  const activeArea = () => (activeIndex >= 0 ? elements[activeIndex] : null);
  const html = (source) => renderNote(source, {math});

  function autosize(area) {
    area.style.height = 'auto';
    area.style.height = Math.max(area.scrollHeight, 24) + 'px';
  }
  function renderedElement(index) {
    const element = doc.createElement('div');
    element.className = 'note-block';
    element.tabIndex = 0;
    element.dataset.block = String(index);
    const source = model.blocks[index].text;
    const rendered = html(source);
    if (rendered === '') element.classList.add('note-block-empty');
    else setRenderedHtml(element, rendered, doc);
    return element;
  }
  function sourceElement(index) {
    const area = doc.createElement('textarea');
    area.className = 'note-block-source';
    area.rows = 1;
    area.value = model.blocks[index].text;
    if (label) area.setAttribute('aria-label', label);
    if (lone()) area.placeholder = placeholder;
    area.addEventListener('input', () => typed(index, area));
    area.addEventListener('keydown', (event) => keydown(event, area));
    area.addEventListener('focus', () => onActive(area));
    return area;
  }
  function render() {
    elements = model.blocks.map((_, index) => (index === activeIndex || (lone() && mode === 'blocks') ? sourceElement(index) : renderedElement(index)));
    if (lone() && mode === 'blocks') activeIndex = 0;
    container.replaceChildren(...elements);
    if (activeIndex >= 0) autosize(elements[activeIndex]);
  }
  const snapshot = (force = false) => {
    const offset = activeIndex >= 0 ? blockStart(model, activeIndex) + (elements[activeIndex]?.selectionStart ?? 0) : 0;
    history.record(text.value, {offset}, {force});
  };
  function typed(index, area) {
    model = setBlockText(model, index, area.value);
    sync();
    autosize(area);
    snapshot(false);
    onChange();
  }
  function activate(index, caret = 'end') {
    if (mode !== 'blocks' || index < 0 || index >= model.blocks.length) return;
    if (index === activeIndex && elements[index]?.tagName === 'TEXTAREA') { elements[index].focus(); return; }
    if (activeIndex >= 0) history.seal();
    if (activeIndex >= 0 && activeIndex < elements.length && elements[activeIndex].tagName === 'TEXTAREA' && !lone()) {
      const done = renderedElement(activeIndex);
      elements[activeIndex].replaceWith(done);
      elements[activeIndex] = done;
    }
    activeIndex = index;
    const area = sourceElement(index);
    elements[index].replaceWith(area);
    elements[index] = area;
    autosize(area);
    area.focus();
    const length = area.value.length;
    const at = caret === 'end' ? length : caret === 'start' ? 0 : Math.max(0, Math.min(caret, length));
    area.setSelectionRange(at, at);
  }
  // Leave editing: re-split (blank lines typed inside a block become blocks) and render; only the edited block when the shape is unchanged.
  function deactivate({focusRendered = false} = {}) {
    if (activeIndex < 0 || mode !== 'blocks' || lone()) return;
    const index = activeIndex;
    history.seal();
    const next = normalize(model);
    const same = next.blocks.length === model.blocks.length && next.blocks.every((block, at) => block.text === model.blocks[at].text);
    activeIndex = -1;
    if (same) {
      model = next;
      const done = renderedElement(index);
      elements[index].replaceWith(done);
      elements[index] = done;
    } else {
      model = next;
      render();
    }
    if (focusRendered) elements[Math.min(index, elements.length - 1)]?.focus();
  }
  // Undo/redo swap the whole field text. The block to reopen is the one holding the end of the changed region (common prefix/suffix).
  function changeEnd(from, to) {
    let head = 0;
    while (head < from.length && head < to.length && from[head] === to[head]) head++;
    let tail = 0;
    while (tail < from.length - head && tail < to.length - head && from[from.length - 1 - tail] === to[to.length - 1 - tail]) tail++;
    return to.length - tail;
  }
  function restore(value) {
    const offset = changeEnd(text.value, value);
    text.value = value;
    model = fieldModel(value);
    activeIndex = -1;
    render();
    const target = locate(model, offset);
    if (lone()) { elements[0].focus(); } else activate(target.index, target.caret);
    onChange();
  }
  const undo = () => { const step = history.undo(); if (step) restore(step.value); };
  const redo = () => { const step = history.redo(); if (step) restore(step.value); };

  // Row detection for ↑/↓ at a block edge works on the wrapped (visual) lines, measured in an off-screen mirror.
  function rowTop(area, upTo) {
    if (!mirror) { mirror = doc.createElement('div'); mirror.setAttribute('aria-hidden', 'true'); mirror.style.cssText = 'position:absolute;visibility:hidden;top:0;left:-9999px;white-space:pre-wrap;overflow-wrap:break-word;overflow:hidden'; doc.body.append(mirror); }
    const style = doc.defaultView.getComputedStyle(area);
    for (const name of MIRRORED) mirror.style[name] = style[name];
    mirror.style.width = area.clientWidth + parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth) + 'px';
    mirror.textContent = area.value.slice(0, upTo);
    const marker = doc.createElement('span');
    marker.textContent = '​';
    mirror.append(marker);
    return marker.offsetTop;
  }
  const onFirstRow = (area) => rowTop(area, area.selectionStart) === rowTop(area, 0);
  const onLastRow = (area) => rowTop(area, area.selectionStart) === rowTop(area, area.value.length);

  function keydown(event, area) {
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (mod && !event.altKey && (key === 'z' && !event.shiftKey)) { event.preventDefault(); undo(); return; }
    if (mod && !event.altKey && (key === 'y' || (key === 'z' && event.shiftKey))) { event.preventDefault(); redo(); return; }
    const action = shortcutFor(event, area);
    if (action) { event.preventDefault(); runShortcut(action); return; }
    if (event.isComposing) return;
    if (event.key === 'Escape') { event.preventDefault(); deactivate({focusRendered: true}); return; }
    const plain = !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
    const collapsed = area.selectionStart === area.selectionEnd;
    if (plain && collapsed && event.key === 'ArrowUp' && activeIndex > 0 && onFirstRow(area)) { event.preventDefault(); activate(activeIndex - 1, 'end'); return; }
    if (plain && collapsed && event.key === 'ArrowDown' && activeIndex < model.blocks.length - 1 && onLastRow(area)) { event.preventDefault(); activate(activeIndex + 1, 'start'); return; }
    if (plain && collapsed && event.key === 'Backspace' && area.selectionStart === 0 && activeIndex > 0) {
      const merged = mergeWithPrevious(model, activeIndex);
      if (merged) {
        event.preventDefault();
        model = merged.model; activeIndex = -1; sync(); render();
        activate(merged.index, merged.caret);
        snapshot(true); onChange();
      }
      return;
    }
    if (plain && collapsed && event.key === 'Enter' && area.selectionStart === area.value.length && /\n$/.test(area.value) &&
        area.value.replace(/\n+$/, '') !== '' && !isOpenBlock(area.value)) {
      event.preventDefault();
      const below = startBlockBelow(model, activeIndex);
      model = below.model; activeIndex = -1; sync(); render();
      activate(below.index, 0);
      snapshot(true); onChange();
    }
  }

  // Best-effort caret for a click: map the rendered text before the click point onto the source, skipping markup characters.
  function caretFor(event, element, index) {
    const source = model.blocks[index].text;
    if (event.target.closest?.('.katex, .math-display, .math-error')) return 'end';
    let range = null;
    if (doc.caretPositionFromPoint) { const point = doc.caretPositionFromPoint(event.clientX, event.clientY); if (point) { range = doc.createRange(); range.setStart(point.offsetNode, point.offset); } }
    else if (doc.caretRangeFromPoint) range = doc.caretRangeFromPoint(event.clientX, event.clientY);
    if (!range || !element.contains(range.startContainer)) return 'end';
    const before = doc.createRange();
    before.selectNodeContents(element);
    before.setEnd(range.startContainer, range.startOffset);
    const typedText = before.toString().replace(/\s+/g, '');
    let matched = 0; let position = 0;
    for (; position < source.length && matched < typedText.length; position++) if (source[position] === typedText[matched]) matched++;
    return matched === typedText.length ? position : 'end';
  }
  container.addEventListener('click', (event) => {
    if (mode !== 'blocks' || event.target.closest('a')) return;
    const element = event.target.closest('.note-block');
    if (element && container.contains(element)) { const index = elements.indexOf(element); if (index >= 0) activate(index, caretFor(event, element, index)); return; }
    if (event.target === container) activate(model.blocks.length - 1, 'end');
  });
  container.addEventListener('keydown', (event) => {
    const element = event.target.closest?.('.note-block');
    if (!element || event.target !== element) return;
    const index = elements.indexOf(element);
    if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); activate(index, 'end'); }
    else if (event.key === 'ArrowDown' && elements[index + 1]) { event.preventDefault(); elements[index + 1].focus(); }
    else if (event.key === 'ArrowUp' && elements[index - 1]) { event.preventDefault(); elements[index - 1].focus(); }
  });
  container.addEventListener('focusout', () => {
    queueMicrotask(() => {
      const now = doc.activeElement;
      if (activeIndex < 0 || container.contains(now) || keepFocus(now)) return;
      deactivate();
    });
  });

  function setMode(next) {
    if (next === mode) return;
    if (next === 'source') {
      deactivate();
      mode = 'source'; activeIndex = -1;
      container.hidden = true; text.hidden = false;
    } else {
      mode = 'blocks';
      model = fieldModel(text.value); activeIndex = -1;
      text.hidden = true; container.hidden = false;
      render();
      history.record(text.value, {offset: 0}, {force: true});
    }
  }
  history.reset(text.value, {offset: 0});
  text.hidden = true;
  render();
  return {
    container,
    get mode() { return mode; },
    active: () => (mode === 'blocks' && activeIndex >= 0 && elements[activeIndex]?.tagName === 'TEXTAREA' ? elements[activeIndex] : null),
    setMode, undo, redo, activate, deactivate,
    // after a toolbar tool changed the active textarea without an input event
    refresh() { const area = activeArea(); if (area?.tagName === 'TEXTAREA') typed(activeIndex, area); },
    // Moving into a field (outline tab, label) puts focus on its first rendered block, or on the open block; Enter or a click edits.
    focusField() { if (mode === 'source') text.focus(); else (activeArea() ?? elements[0])?.focus(); },
    blocks: () => model.blocks.length,
    canUndo: () => history.canUndo(),
    rerender() { const index = activeIndex; activeIndex = -1; model = fieldModel(text.value); render(); if (index >= 0 && !lone()) activate(Math.min(index, model.blocks.length - 1), 'end'); },
  };
}
