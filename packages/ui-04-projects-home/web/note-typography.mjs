// UI-8 Amendment 2 (A230, DEC-154): typography settings for the note page. Pure and DOM free: the closed schema, ranges,
// presets and the mapping to CSS custom properties. The same module validates on the server (r1-local-store store/api) and in the page.
export const SETTING_KEYS = ['preset', 'fontSize', 'lineHeight', 'paragraphGap', 'headingAbove', 'headingBelow', 'listGap',
  'cellPaddingY', 'cellPaddingX', 'mathMargin', 'maxWidth', 'cjkFont', 'latinFont'];
export const PRESET_NAMES = ['compact', 'standard', 'relaxed'];
export const CJK_FONTS = ['system', 'serif', 'sans'];
export const LATIN_FONTS = ['sans', 'serif'];
// [min, max, step, integer?]; units: px for fontSize / cell padding / maxWidth, em for the gaps, unitless for lineHeight
export const RANGES = Object.freeze({
  fontSize: [14, 20, 1, true], lineHeight: [1.4, 2, 0.05, false], paragraphGap: [0.4, 1.6, 0.05, false],
  headingAbove: [0.6, 2.4, 0.05, false], headingBelow: [0.2, 1.2, 0.05, false], listGap: [0, 0.8, 0.05, false],
  cellPaddingY: [4, 14, 1, true], cellPaddingX: [6, 20, 1, true], mathMargin: [0.4, 2, 0.05, false], maxWidth: [640, 1400, 20, true],
});
const base = { cjkFont: 'system', latinFont: 'sans' };
export const PRESETS = Object.freeze({
  // 紧凑 ≈ the look before Amendment 2
  compact: Object.freeze({ ...base, fontSize: 16, lineHeight: 1.55, paragraphGap: 0.4, headingAbove: 0.6, headingBelow: 0.2, listGap: 0, cellPaddingY: 4, cellPaddingX: 10, mathMargin: 1, maxWidth: 'full' }),
  standard: Object.freeze({ ...base, fontSize: 16, lineHeight: 1.75, paragraphGap: 0.9, headingAbove: 1.4, headingBelow: 0.6, listGap: 0.35, cellPaddingY: 8, cellPaddingX: 12, mathMargin: 1, maxWidth: 960 }),
  // 宽松 ≈ +20 %
  relaxed: Object.freeze({ ...base, fontSize: 17, lineHeight: 1.9, paragraphGap: 1.1, headingAbove: 1.7, headingBelow: 0.75, listGap: 0.45, cellPaddingY: 10, cellPaddingX: 14, mathMargin: 1.2, maxWidth: 1120 }),
});
export const DEFAULT_TYPOGRAPHY = Object.freeze({ preset: 'standard', ...PRESETS.standard });

const isPlain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const decimals = (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;
// Returns null when valid, otherwise the first problem as a code. Closed: every key required, unknown keys rejected, every value in range.
export function typographyProblem(value) {
  if (!isPlain(value)) return 'INVALID_SETTINGS';
  for (const key of Object.keys(value)) if (!SETTING_KEYS.includes(key)) return 'UNKNOWN_FIELD';
  for (const key of SETTING_KEYS) if (!(key in value)) return 'MISSING_FIELD';
  if (![...PRESET_NAMES, 'custom'].includes(value.preset)) return 'INVALID_PRESET';
  if (!CJK_FONTS.includes(value.cjkFont) || !LATIN_FONTS.includes(value.latinFont)) return 'INVALID_FONT';
  for (const [key, [min, max, , integer]] of Object.entries(RANGES)) {
    const item = value[key];
    if (key === 'maxWidth' && item === 'full') continue;
    if (typeof item !== 'number' || !Number.isFinite(item) || item < min || item > max || (integer ? !Number.isInteger(item) : !decimals(item))) return 'OUT_OF_RANGE';
  }
  return value.preset === presetOf(value) ? null : 'PRESET_MISMATCH';
}
export const validTypography = (value) => typographyProblem(value) === null;
// The preset a value equals, or 'custom'
export function presetOf(value) {
  for (const name of PRESET_NAMES) if (SETTING_KEYS.every((key) => key === 'preset' || value[key] === PRESETS[name][key])) return name;
  return 'custom';
}
export const withPreset = (name) => ({ preset: name, ...PRESETS[name] });
export function withChange(current, key, value) {
  const next = { ...current, [key]: value };
  return { ...next, preset: presetOf(next) === 'custom' ? 'custom' : presetOf(next) };
}
const LATIN_STACKS = { sans: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial', serif: 'Georgia, "Times New Roman", Times' };
const CJK_STACKS = {
  system: 'system-ui, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC"',
  serif: '"Songti SC", SimSun, "Noto Serif CJK SC", "Source Han Serif SC"',
  sans: '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC", SimHei',
};
// CSS custom properties set on the note container (T2); system font stacks only, nothing is loaded.
export function cssVariables(value) {
  return {
    '--note-font-size': value.fontSize + 'px', '--note-line-height': String(value.lineHeight), '--note-paragraph-gap': value.paragraphGap + 'em',
    '--note-heading-above': value.headingAbove + 'em', '--note-heading-below': value.headingBelow + 'em', '--note-list-gap': value.listGap + 'em',
    '--note-cell-y': value.cellPaddingY + 'px', '--note-cell-x': value.cellPaddingX + 'px', '--note-math-margin': value.mathMargin + 'em',
    '--note-max-width': value.maxWidth === 'full' ? 'none' : value.maxWidth + 'px',
    '--note-latin-font': LATIN_STACKS[value.latinFont], '--note-cjk-font': CJK_STACKS[value.cjkFont],
  };
}
export function applyTypography(container, value) {
  for (const [name, text] of Object.entries(cssVariables(value))) container.style.setProperty(name, text);
}
