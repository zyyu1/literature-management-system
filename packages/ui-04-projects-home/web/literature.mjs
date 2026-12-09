import { languages, literatureStrings, pickLanguage, rememberLanguage } from './page-strings.mjs';
import { makeOpenable } from './click-open.mjs';
import { createLiteratureView, createPaperWrites, identity, literatureResult, selectLiteratureTab, sortKeys, statuses, tabs } from './literature-model.mjs';

const $ = (selector) => document.querySelector(selector);
const projectId = location.pathname.split('/').at(-1);
let language = pickLanguage(() => localStorage.getItem('lms.ui.lang'));
const view = createLiteratureView();
const focusTargets = new Map();
let model = null;
let loading = true;
let loadError = false;

const labels = () => ({ ...languages[language], ...literatureStrings[language] });
const element = (tag, text) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
};
const button = (text, action) => {
  const node = element('button', text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
};
const statusLabel = (value) => labels()[['toRead', 'reading', 'read'][statuses.indexOf(value)]];
const listPath = '/api/v1/projects/' + encodeURIComponent(projectId) + '/papers';
const parse = (response) => response.json().catch(() => null);

async function readModel() {
  const response = await fetch(listPath, { mode: 'same-origin', redirect: 'error' });
  const result = await parse(response);
  if (!response.ok || !Array.isArray(result?.papers)) throw new Error('LITERATURE_UNAVAILABLE');
  return result;
}

const writes = createPaperWrites({
  async request(key, action) {
    const row = model.papers.find((item) => identity(item) === key);
    if (!row) return { code: 404 };
    const important = action.kind === 'important';
    const path = important ? listPath + '/' + key + '/important' : '/api/v1/papers/' + key + '/reading-status';
    const revision = important ? row.importantRevision : row.readingStatusRevision;
    const result = await fetch(path, { method: 'PATCH', mode: 'same-origin', redirect: 'error',
      headers: { 'Content-Type': 'application/json', 'If-Match': '"' + revision + '"' },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({ operationId: 'op_ui5_' + crypto.randomUUID().replaceAll('-', ''),
        modelRunId: model.runId, scope: important ? 'PROJECT_ASSOCIATION' : 'GLOBAL_PAPER',
        action: important ? 'SET_IMPORTANT' : 'SET_READING_STATUS', value: action.value }),
    });
    return { code: result.status, body: await parse(result) };
  },
  confirm(key, action, resource) {
    const row = model.papers.find((item) => identity(item) === key);
    if (!row || typeof resource.revision !== 'string') return false;
    if (action.kind === 'important') {
      if (resource.kind !== 'association' || resource.projectId !== projectId || !resource.paper ||
          identity(resource.paper) !== key || resource.important !== action.value) return false;
      Object.assign(row, { important: resource.important, importantMarkedAt: resource.importantMarkedAt,
        importantRevision: resource.revision });
    } else {
      if (resource.kind !== 'paper' || identity(resource) !== key || resource.readingStatus !== action.value) return false;
      Object.assign(row, { readingStatus: resource.readingStatus, readingStatusRevision: resource.revision });
    }
    return true;
  },
  async refresh(key, action) {
    const fresh = await readModel();
    model = fresh;
    const row = fresh.papers.find((item) => identity(item) === key);
    return Boolean(row && !fresh.archived && (action.kind === 'important' ? row.important : row.readingStatus) !== action.value);
  },
  changed(key) {
    const entry = writes.get(key);
    const s = labels();
    $('#write-feedback').textContent = entry.pending ? s.busy : s[entry.status];
    render();
    const target = focusTargets.get(key)?.[entry.action.trigger];
    (target ?? $('#literature-tabs').querySelector('[aria-pressed="true"]'))?.focus();
    if (entry.status === 'saved') setTimeout(() => {
      if (writes.get(key) !== entry) return;
      writes.clearSaved(key);
      focusTargets.get(key)?.feedback?.replaceChildren();
    }, 1400);
  },
});

function fillOptions(control, choices, value) {
  control.replaceChildren(...choices.map(([key, title]) => {
    const option = element('option', title);
    option.value = key;
    return option;
  }));
  control.value = value;
}

function renderControls(counts) {
  const s = labels();
  const host = $('#literature-tabs');
  const buttons = [...host.children];
  if (!buttons.length) {
    for (const tab of tabs) host.append(button('', () => { selectLiteratureTab(view, tab); render(); }));
  }
  for (const [index, tab] of tabs.entries()) {
    const node = host.children[index];
    const count = counts?.[tab] ?? (loading ? '…' : '—');
    const pill = element('span', count);
    pill.className = 'count-pill';
    node.replaceChildren(document.createTextNode(s[tab] + ' '), pill);
    node.setAttribute('aria-label', s.tabName(s[tab], count));
    node.setAttribute('aria-pressed', String(view.tab === tab));
  }
  const current = view.sort[view.tab];
  fillOptions($('#sort'), [...sortKeys, ...(view.tab === 'important' ? ['importantMarkedAt'] : [])]
    .map((key) => [key, s[key]]), current.key);
  fillOptions($('#direction'), [['asc', s.ascending], ['desc', s.descending]], current.direction);
}

function appendHighlighted(node, text, ranges = []) {
  let cursor = 0;
  for (const [start, end] of ranges) {
    node.append(document.createTextNode(text.slice(cursor, start)), element('mark', text.slice(start, end)));
    cursor = end;
  }
  node.append(document.createTextNode(text.slice(cursor)));
}

function renderRow(row, ranges, s) {
  const key = identity(row);
  const entry = writes.get(key);
  const disabled = Boolean(entry?.pending || model.archived);
  const tr = element('tr');
  const title = element('th');
  title.scope = 'row';
  const link = element('a');
  link.href = '/papers/' + identity(row) + '?from=' + encodeURIComponent(projectId);
  appendHighlighted(link, row.title, ranges[0]);
  title.append(link);
  const authors = element('td');
  row.creators.slice(0, 2).forEach((value, i) => {
    if (i) authors.append(s.authorSeparator);
    appendHighlighted(authors, value, ranges[i + 1]);
  });
  if (row.creators.length > 2) authors.append(s.moreAuthors);
  authors.title = row.creators.join(s.authorSeparator);
  const year = element('td');
  appendHighlighted(year, row.year == null ? s.unknownYear : String(row.year), ranges[row.creators.length + 1]);
  if (row.doi && ranges[row.creators.length + 2]?.length) {
    const doi = element('small');
    appendHighlighted(doi, row.doi, ranges[row.creators.length + 2]);
    title.append(doi);
  }
  if (row.creators.slice(2).some((_, i) => ranges[i + 3]?.length)) {
    const extraAuthors = element('small');
    row.creators.slice(2).forEach((value, i) => {
      if (i) extraAuthors.append(s.authorSeparator);
      appendHighlighted(extraAuthors, value, ranges[i + 3]);
    });
    title.append(extraAuthors);
  }
  const status = element('td', statusLabel(row.readingStatus));
  const controls = element('td');
  controls.className = 'paper-controls';
  const write = (kind, value, trigger) => writes.write(key, { kind, value, trigger });
  const star = button(row.important ? '★' : '☆', () => {
    if (!disabled) void write('important', !row.important, 'star');
  });
  star.setAttribute('aria-label', (row.important ? s.unmark : s.mark) + s.projectOnly);
  star.setAttribute('aria-pressed', String(row.important));
  star.setAttribute('aria-disabled', String(disabled));
  const details = element('details');
  const menu = element('summary', '···');
  menu.setAttribute('aria-label', s.actions);
  const menuPanel = element('div');
  menuPanel.className = 'literature-menu';
  const mark = button(row.important ? s.unmark : s.mark, () => void write('important', !row.important, 'menu'));
  mark.disabled = disabled;
  menuPanel.append(mark, element('small', s.globalNotice));
  for (const value of statuses) {
    const change = button(s.setStatus(statusLabel(value)), () => void write('status', value, 'menu'));
    change.disabled = disabled || value === row.readingStatus;
    menuPanel.append(change);
  }
  details.append(menu, menuPanel);
  details.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && details.open) { details.open = false; menu.focus(); }
  });
  const feedback = element('div');
  if (entry?.pending) feedback.append(s.busy);
  else if (entry?.status) {
    feedback.append(s[entry.status]);
    if (entry.canRetry && !model.archived) feedback.append(button(s.retry,
      () => void writes.write(key, entry.action)));
  }
  controls.append(star, details, feedback);
  tr.append(title, authors, year, status, controls);
  focusTargets.set(key, { star, menu, feedback });
  // UX-CLICK (D10): the whole row opens the paper detail; Important and the status menu keep their own action.
  return makeOpenable(tr, { href: link.href, name: row.title });
}

function render() {
  const s = labels();
  const host = $('#literature-results');
  host.setAttribute('aria-busy', String(loading));
  const result = model && literatureResult(model.papers, view);
  renderControls(result?.counts);
  $('#literature-title').textContent = model?.project?.name ?? s.heading;
  $('#literature-count').textContent = result && (view.query.trim() || view.status)
    ? s.count(result.rows.length, result.total) : '';
  host.replaceChildren();
  focusTargets.clear();
  if (!result) {
    host.append(element('p', loadError ? s.unavailable : s.loading));
    return;
  }
  if (!result.rows.length) {
    const message = !result.counts.all ? s.noPapers :
      view.tab === 'important' && !result.total ? s.noImportant : s.noMatches;
    host.append(element('p', message));
    if (view.query || view.status) host.append(button(s.clear, () => {
      view.query = $('#query').value = '';
      view.status = $('#status-filter').value = '';
      render();
      $('#query').focus();
    }));
    return;
  }
  const table = element('table');
  table.className = 'literature-table';
  const head = element('tr');
  for (const label of [s.title, s.author, s.year, s.readingStatus, s.actions]) {
    const th = element('th', label);
    th.scope = 'col';
    head.append(th);
  }
  table.createTHead().append(head);
  table.createTBody().append(...result.rows.map((row) => renderRow(row, result.matches.get(identity(row)).ranges, s)));
  host.append(table);
}

function applyLanguage() {
  const s = labels();
  document.documentElement.lang = language;
  document.title = s.heading;
  for (const [id, label] of [['back', s.back], ['language-label', s.language], ['search-label', s.search],
    ['filter-label', s.filter], ['sort-label', s.sort], ['direction-label', s.direction]]) $('#' + id).textContent = label;
  fillOptions($('#status-filter'), [['', s.any], ...statuses.map((status) => [status, statusLabel(status)])], view.status);
  $('#language').value = language;
  render();
}

$('#query').addEventListener('input', (event) => { view.query = event.target.value; render(); });
$('#status-filter').addEventListener('change', (event) => { view.status = event.target.value; render(); });
$('#sort').addEventListener('change', (event) => { view.sort[view.tab].key = event.target.value; render(); });
$('#direction').addEventListener('change', (event) => { view.sort[view.tab].direction = event.target.value; render(); });
$('#language').addEventListener('change', (event) => {
  language = rememberLanguage(() => localStorage, event.target.value);
  applyLanguage();
});

applyLanguage();
try { model = await readModel(); } catch { loadError = true; }
loading = false;
render();
