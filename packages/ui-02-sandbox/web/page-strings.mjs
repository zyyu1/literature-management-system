import enUi from '../../ui-01-note-conflict/src/i18n/en.mjs';
import zhUi from '../../ui-01-note-conflict/src/i18n/zh-CN.mjs';

export const en = Object.freeze({
  title: 'UI-2 sync sandbox', device: 'Device', papers: 'Synthetic papers', note: 'Research note',
  sync: 'Sync now', noNote: 'No research note', unavailable: 'Research note unavailable',
  accepted: 'Action accepted', failed: 'Action could not be completed', offline: 'Sandbox unavailable',
  dev: 'DEV actions', field: 'DEV field to edit', language: 'Language',
  writeA: 'DEV · Write edit A', writeB: 'DEV · Write edit B', delete: 'DEV · Delete note',
  unreadable: 'DEV · Make unreadable', goOffline: 'DEV · Go offline', online: 'DEV · Go online',
  revoke: 'DEV · Revoke password', restore: 'DEV · Restore password',
});
export const zhCN = Object.freeze({
  title: 'UI-2 同步沙盒', device: '设备', papers: '合成论文', note: '研究笔记',
  sync: '立即同步', noNote: '暂无研究笔记', unavailable: '研究笔记暂不可用',
  accepted: '操作已接受', failed: '操作未能完成', offline: '沙盒暂不可用',
  dev: 'DEV 开发操作', field: 'DEV 选择编辑字段', language: '界面语言',
  writeA: 'DEV · 写入编辑 A', writeB: 'DEV · 写入编辑 B', delete: 'DEV · 删除笔记',
  unreadable: 'DEV · 设为不可读', goOffline: 'DEV · 离线', online: 'DEV · 上线',
  revoke: 'DEV · 撤销密码', restore: 'DEV · 恢复密码',
});
export const languages = Object.freeze({ en, 'zh-CN': zhCN });

export function pickLanguage(stored) {
  try {
    const value = typeof stored === 'function' ? stored() : stored;
    return value === 'en' ? 'en' : 'zh-CN';
  } catch {
    return 'zh-CN';
  }
}

export function rememberLanguage(storage, language) {
  try {
    storage().setItem('lms.ui.lang', pickLanguage(language));
    return pickLanguage(language);
  } catch {
    return 'zh-CN';
  }
}

export function applyLanguage(language, { page, badges, banner, status, statusInput, fieldLabels,
  fieldOptions, dialog, model, client, onResolved, openConflict }) {
  const active = pickLanguage(language);
  const strings = active === 'en' ? enUi : zhUi;
  page(languages[active], active);
  for (const { element, conflict } of badges) element.update(conflict, strings);
  banner.element.update(banner.conflict, openConflict, strings);
  status.update(statusInput, strings);
  for (const [key, element] of fieldLabels) element.textContent = strings[key];
  for (const option of fieldOptions) option.textContent = strings[option.value];
  if (model) dialog.configure({ model, client, strings, onResolved });
  return strings;
}
