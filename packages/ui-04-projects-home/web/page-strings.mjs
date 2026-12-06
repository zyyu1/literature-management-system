export const en = Object.freeze({
  title: 'Projects', subtitle: 'Organize your synthetic research projects', language: 'Language',
  search: 'Search name or description', view: 'View', cards: 'Cards', list: 'List', sort: 'Sort',
  updated: 'Recently updated', name: 'Name', created: 'Created', direction: 'Direction',
  ascending: 'Ascending', descending: 'Descending', archiveView: 'Archive view', active: 'Active',
  archived: 'Archived', all: 'All', create: 'New project', edit: 'Edit', archive: 'Archive',
  restore: 'Restore', archivedBadge: 'Archived', description: 'Description', projectName: 'Project name',
  save: 'Save', cancel: 'Cancel', toRead: 'To read', reading: 'Reading', read: 'Read',
  papers: (count) => `${count} papers`, noPapers: 'No literature', progress: 'Reading progress',
  count: ({ shown, total }) => `Showing ${shown} / ${total} projects`, loading: 'Loading projects…',
  empty: 'No matching projects', saved: 'Project saved', failed: 'The operation could not be completed',
  stale: 'This project changed elsewhere. Refresh and try again.', required: 'Enter a project name',
  descriptionLimit: 'Description must be at most 2,000 characters', unavailable: 'Projects are unavailable',
  busy: 'Saving…', dialogCreate: 'Create project', dialogEdit: 'Edit project',
});

export const zhCN = Object.freeze({
  title: '项目', subtitle: '整理你的合成研究项目', language: '界面语言',
  search: '搜索名称或描述', view: '视图', cards: '卡片', list: '列表', sort: '排序',
  updated: '最近更新', name: '名称', created: '创建时间', direction: '方向',
  ascending: '升序', descending: '降序', archiveView: '归档视图', active: '进行中',
  archived: '已归档', all: '全部', create: '新建项目', edit: '编辑', archive: '归档',
  restore: '恢复', archivedBadge: '已归档', description: '描述', projectName: '项目名称',
  save: '保存', cancel: '取消', toRead: '未读', reading: '在读', read: '已读',
  papers: (count) => `共 ${count} 篇文献`, noPapers: '暂无文献', progress: '阅读进度',
  count: ({ shown, total }) => `显示 ${shown} / 共 ${total} 个项目`, loading: '正在加载项目…',
  empty: '没有匹配的项目', saved: '项目已保存', failed: '操作未能完成',
  stale: '项目已在别处更改，请刷新后重试', required: '请输入项目名称',
  descriptionLimit: '描述不能超过 2,000 个字符', unavailable: '项目暂不可用',
  busy: '正在保存…', dialogCreate: '新建项目', dialogEdit: '编辑项目',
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
  const active = pickLanguage(language);
  try {
    storage().setItem('lms.ui.lang', active);
    return active;
  } catch {
    return 'zh-CN';
  }
}
