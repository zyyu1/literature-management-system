export const en = Object.freeze({
  openProject: 'Open',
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
  openProject: '打开',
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

export const literatureStrings = {
  en: {
    back: 'Back to projects', heading: 'Project literature', all: 'All papers', important: 'Important papers',
    search: 'Search title, author, year or DOI', filter: 'Reading status', any: 'All',
    addedAt: 'Date added to project', importantMarkedAt: 'Date marked important',
    year: 'Year', title: 'Title', readingStatus: 'Reading status', author: 'Authors', actions: 'Actions',
    unknownYear: 'Year unknown', moreAuthors: ' et al.', authorSeparator: ', ',
    noPapers: 'This project has no papers', noMatches: 'No matching papers', clear: 'Clear search and filters',
    noImportant: 'No important papers yet. Star a paper in All papers.',
    count: (n, total) => `Showing ${n} of ${total} papers`, tabName: (name, count) => `${name}, ${count} papers`,
    mark: 'Mark as important', unmark: 'Remove important mark', projectOnly: ' (this project only)',
    setStatus: (status) => `Set to ${status}`, globalNotice: 'Reading status is shared across projects',
    retry: 'Retry', saved: 'Saved', failed: 'The change was not saved',
    stale: 'This paper changed elsewhere', unknown: 'Save outcome could not be confirmed',
    unavailable: 'Could not load project literature', loading: 'Loading literature…',
  },
  'zh-CN': {
    back: '返回项目首页', heading: '项目文献', all: '全部文献', important: '重要文献',
    search: '搜索标题、作者、年份或 DOI', filter: '阅读状态', any: '全部',
    addedAt: '加入本项目时间', importantMarkedAt: '标记重要时间',
    year: '出版年份', title: '标题', readingStatus: '阅读状态', author: '作者', actions: '操作',
    unknownYear: '年份未知', moreAuthors: ' 等', authorSeparator: '、',
    noPapers: '本项目暂无文献', noMatches: '没有符合条件的文献', clear: '清除搜索和筛选',
    noImportant: '还没有重要文献，可在“全部文献”中点击星标标记',
    count: (n, total) => `显示 ${n} 篇（共 ${total} 篇）`, tabName: (name, count) => `${name}，共 ${count} 篇`,
    mark: '标记为重要', unmark: '取消重要', projectOnly: '（仅本项目）',
    setStatus: (status) => `设为${status}`, globalNotice: '阅读状态在所有项目中同步',
    retry: '重试', saved: '已保存', failed: '操作未能保存',
    stale: '该文献已在别处更改', unknown: '无法确认保存结果',
    unavailable: '无法加载项目文献', loading: '正在加载文献…',
  },
};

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
