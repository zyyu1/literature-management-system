// UI-8 Amendment 2 T1/T4: the 排版 drawer. Non-modal, Esc closes it, every control is labelled and keyboard operable.
import {RANGES, PRESET_NAMES, CJK_FONTS, LATIN_FONTS, DEFAULT_TYPOGRAPHY, withPreset, withChange, applyTypography} from './note-typography.mjs';
const SLIDERS = ['fontSize', 'lineHeight', 'paragraphGap', 'headingAbove', 'headingBelow', 'listGap', 'cellPaddingY', 'cellPaddingX', 'mathMargin'];
const UNITS = {fontSize: ' px', lineHeight: '', paragraphGap: ' em', headingAbove: ' em', headingBelow: ' em', listGap: ' em', cellPaddingY: ' px', cellPaddingX: ' px', mathMargin: ' em', maxWidth: ' px'};
const round = (number) => Math.round(number * 100) / 100;
// strings(): the current language's typography strings; save(value): Promise<boolean> or null when nothing is persisted (demo mode)
export function createTypographyPanel({button, target, strings, initial = DEFAULT_TYPOGRAPHY, save = null, delay = 400}) {
  let value = {...initial};
  let timer = null;
  let sequence = 0;
  const make = (tag, props = {}, ...children) => { const element = document.createElement(tag); Object.assign(element, props); element.append(...children); return element; };
  const panel = make('aside', {id: 'typography-panel', className: 'typography-panel', hidden: true});
  panel.setAttribute('role', 'region');
  const title = make('h2', {id: 'typography-title'});
  panel.setAttribute('aria-labelledby', 'typography-title');
  const close = make('button', {type: 'button', id: 'typography-close'});
  const status = make('p', {id: 'typography-status', className: 'typography-status'});
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const presetBox = make('fieldset', {className: 'typography-presets'});
  const presetLegend = make('legend');
  const presetState = make('span', {className: 'typography-preset-state'});
  const radios = new Map();
  const presetLabels = new Map();
  presetBox.append(presetLegend);
  for (const name of PRESET_NAMES) {
    const input = make('input', {type: 'radio', name: 'typography-preset', id: 'typography-preset-' + name, value: name});
    const label = make('label', {htmlFor: input.id});
    radios.set(name, input); presetLabels.set(name, label);
    presetBox.append(make('span', {className: 'typography-preset'}, input, label));
  }
  presetBox.append(presetState);
  const rows = new Map();
  const grid = make('div', {className: 'typography-grid'});
  for (const key of SLIDERS) {
    const [min, max, step] = RANGES[key];
    const input = make('input', {type: 'range', id: 'typography-' + key, min, max, step});
    const label = make('label', {htmlFor: input.id});
    const output = make('output', {htmlFor: input.id});
    rows.set(key, {input, label, output});
    grid.append(make('div', {className: 'typography-row'}, label, input, output));
  }
  const [wMin, wMax, wStep] = RANGES.maxWidth;
  const widthInput = make('input', {type: 'range', id: 'typography-maxWidth', min: wMin, max: wMax, step: wStep});
  const widthLabel = make('label', {htmlFor: widthInput.id});
  const widthOutput = make('output', {htmlFor: widthInput.id});
  const fullInput = make('input', {type: 'checkbox', id: 'typography-full'});
  const fullLabel = make('label', {htmlFor: fullInput.id});
  grid.append(make('div', {className: 'typography-row'}, widthLabel, widthInput, widthOutput), make('div', {className: 'typography-row typography-full'}, fullInput, fullLabel));
  const select = (id, options) => { const input = make('select', {id}); for (const option of options) input.append(make('option', {value: option})); return input; };
  const cjk = select('typography-cjkFont', CJK_FONTS); const cjkLabel = make('label', {htmlFor: cjk.id});
  const latin = select('typography-latinFont', LATIN_FONTS); const latinLabel = make('label', {htmlFor: latin.id});
  grid.append(make('div', {className: 'typography-row'}, cjkLabel, cjk), make('div', {className: 'typography-row'}, latinLabel, latin));
  const reset = make('button', {type: 'button', id: 'typography-reset'});
  panel.append(make('div', {className: 'typography-head'}, title, close), presetBox, grid, make('div', {className: 'typography-foot'}, reset, status));
  (target ?? document.body).append(panel);

  function relabel() {
    const text = strings();
    title.textContent = text.title; close.textContent = text.close; close.setAttribute('aria-label', text.close);
    button.textContent = text.button; panel.setAttribute('aria-label', text.title);
    presetLegend.textContent = text.presets;
    for (const name of PRESET_NAMES) presetLabels.get(name).textContent = text.presetNames[name];
    for (const key of SLIDERS) rows.get(key).label.textContent = text.labels[key];
    widthLabel.textContent = text.labels.maxWidth; fullLabel.textContent = text.full;
    cjkLabel.textContent = text.labels.cjkFont; latinLabel.textContent = text.labels.latinFont;
    for (const option of cjk.options) option.textContent = text.cjkNames[option.value];
    for (const option of latin.options) option.textContent = text.latinNames[option.value];
    reset.textContent = text.reset;
    render();
  }
  function render() {
    const text = strings();
    for (const key of SLIDERS) { const row = rows.get(key); row.input.value = String(value[key]); row.output.textContent = value[key] + UNITS[key]; }
    const full = value.maxWidth === 'full';
    fullInput.checked = full; widthInput.disabled = full;
    if (!full) widthInput.value = String(value.maxWidth);
    widthOutput.textContent = full ? text.full : value.maxWidth + UNITS.maxWidth;
    cjk.value = value.cjkFont; latin.value = value.latinFont;
    for (const [name, input] of radios) input.checked = value.preset === name;
    presetState.textContent = value.preset === 'custom' ? text.presetNames.custom : '';
  }
  function say(key) { status.textContent = key ? strings()[key] : ''; }
  function persist(immediately) {
    if (!save) { say('sessionOnly'); return; }
    clearTimeout(timer);
    const run = async () => {
      const mine = ++sequence;
      say('saving');
      let ok = false;
      try { ok = await save({...value}); } catch { ok = false; }
      if (mine === sequence) say(ok ? 'saved' : 'saveFailed');
    };
    if (immediately) void run(); else timer = setTimeout(run, delay);
  }
  function commit(next, immediately) {
    value = next;
    applyTypography(document.querySelector('#note-workspace'), value);
    render();
    persist(immediately);
  }
  for (const [name, input] of radios) input.addEventListener('change', () => { if (input.checked) commit(withPreset(name), true); });
  for (const key of SLIDERS) rows.get(key).input.addEventListener('input', () => commit(withChange(value, key, round(Number(rows.get(key).input.value))), false));
  widthInput.addEventListener('input', () => commit(withChange(value, 'maxWidth', Math.round(Number(widthInput.value))), false));
  fullInput.addEventListener('change', () => commit(withChange(value, 'maxWidth', fullInput.checked ? 'full' : Number(widthInput.value)), true));
  cjk.addEventListener('change', () => commit(withChange(value, 'cjkFont', cjk.value), true));
  latin.addEventListener('change', () => commit(withChange(value, 'latinFont', latin.value), true));
  reset.addEventListener('click', () => commit({...DEFAULT_TYPOGRAPHY}, true));
  function open() {
    panel.hidden = false; button.setAttribute('aria-expanded', 'true');
    (radios.get(value.preset) ?? rows.get('fontSize').input).focus();
  }
  function shut() {
    if (panel.hidden) return;
    panel.hidden = true; button.setAttribute('aria-expanded', 'false'); button.focus();
  }
  button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', panel.id);
  button.addEventListener('click', () => (panel.hidden ? open() : shut()));
  close.addEventListener('click', shut);
  panel.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); shut(); } });
  applyTypography(document.querySelector('#note-workspace'), value);
  relabel();
  if (!save) say('sessionOnly');
  return {panel, relabel, open, close: shut, get value() { return {...value}; }, set(next) { commit(next, false); }};
}
