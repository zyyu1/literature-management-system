import { chooseProjectFocus, confirmedResource, projectProgress, projectResult } from './project-model.mjs';
import { languages, pickLanguage, rememberLanguage } from './page-strings.mjs';
import { makeOpenable } from './click-open.mjs';

const $ = (selector) => document.querySelector(selector);
const boundFetch = window.fetch.bind(window);
let language = pickLanguage(() => localStorage.getItem('lms.ui.lang'));
let view = (() => { try { return sessionStorage.getItem('lms.ui.projects.view') === 'list' ? 'list' : 'cards'; } catch { return 'cards'; } })();
let projects = [];
let runId;
let loading = true;
let pending = false;
let editing = null;
let dialogTrigger = null;

const randomToken = () => crypto.randomUUID().replaceAll('-', '');
const operationId = () => 'op_ui4_' + randomToken();
const projectId = () => 'project_ui4_' + randomToken();
const strings = () => languages[language];

async function json(response) {
  try { return await response.json(); } catch { return null; }
}

async function load() {
  loading = true;
  render();
  try {
    const state = $('#state').value || 'active';
    const response = await boundFetch('/api/v1/projects?state=' + encodeURIComponent(state),
      { mode: 'same-origin', redirect: 'error' });
    const body = await json(response);
    if (!response.ok || !Array.isArray(body?.projects)) throw new Error();
    projects = body.projects;
    runId = body.runId;
  } catch {
    projects = [];
    $('#feedback').textContent = strings().unavailable;
  } finally {
    loading = false;
    render();
  }
}

function renderProject(project) {
  const s = strings();
  const article = document.createElement('article');
  article.className = 'project';
  article.dataset.projectId = project.id;
  const header = document.createElement('div');
  header.className = 'project-header';
  const name = document.createElement('h2');
  name.textContent = project.name;
  name.tabIndex = -1;
  header.append(name);
  if (project.archived) {
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = s.archivedBadge;
    header.append(badge);
  }
  const description = document.createElement('p');
  description.className = 'description';
  description.textContent = project.description || '';
  const progress = projectProgress(project);
  const metrics = document.createElement('dl');
  metrics.className = 'metrics';
  for (const [label, value] of [[s.toRead, project.statusCounts.toRead], [s.reading, project.statusCounts.reading],
    [s.read, project.statusCounts.read]]) {
    const group = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value.toLocaleString(language);
    group.append(dt, dd);
    metrics.append(group);
  }
  const progressBox = document.createElement('div');
  progressBox.className = 'progress';
  const total = document.createElement('span');
  total.textContent = s.papers(progress.total.toLocaleString(language));
  const progressLabel = document.createElement('span');
  progressLabel.textContent = progress.total === 0 ? s.noPapers : `${s.progress} ${Math.round(progress.value * 100)}%`;
  const bar = document.createElement('progress');
  bar.max = 1;
  bar.value = progress.value;
  bar.setAttribute('aria-label', s.progress);
  progressBox.append(total, progressLabel, bar);
  const actions = document.createElement('div');
  actions.className = 'project-actions';
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.dataset.action = 'edit';
  edit.textContent = s.edit;
  edit.disabled = pending;
  edit.addEventListener('click', () => openDialog(project, edit));
  const archive = document.createElement('button');
  archive.type = 'button';
  archive.dataset.action = project.archived ? 'restore' : 'archive';
  archive.textContent = project.archived ? s.restore : s.archive;
  archive.disabled = pending;
  archive.addEventListener('click', () => void changeArchived(project));
  actions.append(edit, archive);
  article.append(header, description, metrics, progressBox, actions);
  // UX-CLICK (D10): the whole card or list row opens the project; Edit/Archive/Restore keep their own action.
  return makeOpenable(article, { href: '/projects/' + encodeURIComponent(project.id), name: project.name });
}

function render() {
  const s = strings();
  const options = { query: $('#search').value, state: $('#state').value || 'active',
    sortKey: $('#sort').value || 'updatedAt', direction: $('#direction').value || 'desc' };
  const result = projectResult(projects, { ...options, state: 'all' });
  $('#result-count').textContent = loading ? s.loading : s.count(result);
  const container = $('#projects');
  container.replaceChildren();
  container.className = view === 'list' ? 'project-grid list' : 'project-grid';
  container.setAttribute('aria-busy', String(loading));
  $('#cards').setAttribute('aria-pressed', String(view === 'cards'));
  $('#list').setAttribute('aria-pressed', String(view === 'list'));
  if (!loading && result.projects.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = s.empty;
    container.append(empty);
  } else {
    container.append(...result.projects.map(renderProject));
  }
}

function applyLanguage() {
  const s = strings();
  document.documentElement.lang = language;
  document.title = s.title;
  const text = {
    '#title': s.title, '#subtitle': s.subtitle, '#language-label': s.language, '#search-label': s.search,
    '#view-label': s.view, '#cards': s.cards, '#list': s.list, '#sort-label': s.sort,
    '#direction-label': s.direction, '#state-label': s.archiveView, '#create': s.create,
    '#name-label': s.projectName, '#description-label': s.description, '#cancel': s.cancel, '#save': s.save,
  };
  for (const [selector, value] of Object.entries(text)) $(selector).textContent = value;
  $('#language').value = language;
  const optionText = { '#sort [value="updatedAt"]': s.updated, '#sort [value="name"]': s.name,
    '#sort [value="createdAt"]': s.created, '#direction [value="asc"]': s.ascending,
    '#direction [value="desc"]': s.descending, '#state [value="active"]': s.active,
    '#state [value="archived"]': s.archived, '#state [value="all"]': s.all };
  for (const [selector, value] of Object.entries(optionText)) $(selector).textContent = value;
  $('#search').placeholder = s.search;
  if ($('#project-dialog').open) $('#dialog-title').textContent = editing ? s.dialogEdit : s.dialogCreate;
  render();
}

function openDialog(project, trigger) {
  editing = project ?? null;
  dialogTrigger = trigger;
  $('#dialog-title').textContent = editing ? strings().dialogEdit : strings().dialogCreate;
  $('#project-name').value = editing?.name ?? '';
  $('#project-description').value = editing?.description ?? '';
  $('#form-error').textContent = '';
  $('#project-dialog').showModal();
  $('#project-name').focus();
}

function closeDialog() {
  $('#project-dialog').close();
  const target = dialogTrigger?.isConnected ? dialogTrigger : $('#create');
  dialogTrigger = null;
  target.focus();
}

function restoreProjectFocus(id, action) {
  const project = [...$('#projects').children].find((item) => item.dataset.projectId === id);
  const control = project?.querySelector(`[data-action="${action}"]:not([disabled])`);
  chooseProjectFocus({
    action, control, heading: project?.querySelector('h2'), create: $('#create'), filter: $('#state'),
  })?.focus();
}

async function mutate(path, method, body, conditional) {
  const response = await boundFetch(path, { method, mode: 'same-origin', redirect: 'error',
    headers: { 'Content-Type': 'application/json', ...conditional }, body: JSON.stringify(body) });
  const value = await json(response);
  return { status: response.status, body: value, resource: confirmedResource(response.status, value) };
}

async function changeArchived(project) {
  if (pending) return;
  pending = true;
  render();
  try {
    const action = project.archived ? 'RESTORE' : 'ARCHIVE';
    const result = await mutate('/api/v1/projects/' + encodeURIComponent(project.id), 'PATCH', {
      operationId: operationId(), modelRunId: runId, scope: 'PROJECT', action,
    }, { 'If-Match': `"${project.revision}"` });
    if (result.status === 412) $('#feedback').textContent = strings().stale;
    else if (!result.resource) $('#feedback').textContent = strings().failed;
    else $('#feedback').textContent = strings().saved;
    await load();
  } catch {
    $('#feedback').textContent = strings().failed;
  } finally {
    pending = false;
    render();
    restoreProjectFocus(project.id, project.archived ? 'restore' : 'archive');
  }
}

$('#project-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (pending) return;
  const name = $('#project-name').value.trim();
  const description = $('#project-description').value.normalize('NFC').trim();
  if (!name) { $('#form-error').textContent = strings().required; $('#project-name').focus(); return; }
  if ([...description].length > 2000) { $('#form-error').textContent = strings().descriptionLimit; return; }
  pending = true;
  $('#save').disabled = true;
  $('#save').textContent = strings().busy;
  let savedProject;
  const focusAction = editing ? 'edit' : 'create';
  try {
    const body = { operationId: operationId(), modelRunId: runId, scope: 'PROJECT',
      action: editing ? 'SET_DETAILS' : 'CREATE', name, description,
      ...(!editing && { projectId: projectId() }) };
    const result = await mutate(editing ? '/api/v1/projects/' + encodeURIComponent(editing.id) : '/api/v1/projects',
      editing ? 'PATCH' : 'POST', body, editing ? { 'If-Match': `"${editing.revision}"` } : { 'If-None-Match': '*' });
    if (result.status === 412) {
      $('#form-error').textContent = strings().stale;
      await load();
    } else if (!result.resource) {
      $('#form-error').textContent = strings().failed;
    } else {
      savedProject = result.resource.id;
      closeDialog();
      $('#feedback').textContent = strings().saved;
      await load();
    }
  } catch {
    $('#form-error').textContent = strings().failed;
  } finally {
    pending = false;
    $('#save').disabled = false;
    $('#save').textContent = strings().save;
    render();
    if (savedProject) restoreProjectFocus(savedProject, focusAction);
  }
});

$('#project-dialog').addEventListener('cancel', (event) => { event.preventDefault(); closeDialog(); });
$('#project-dialog').addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  const focusable = [...$('#project-dialog').querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled])')];
  const first = focusable[0];
  const last = focusable.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});
$('#cancel').addEventListener('click', closeDialog);
$('#create').addEventListener('click', (event) => openDialog(null, event.currentTarget));
$('#cards').addEventListener('click', () => { view = 'cards'; try { sessionStorage.setItem('lms.ui.projects.view', view); } catch {} render(); });
$('#list').addEventListener('click', () => { view = 'list'; try { sessionStorage.setItem('lms.ui.projects.view', view); } catch {} render(); });
$('#search').addEventListener('input', render);
$('#sort').addEventListener('change', () => { $('#direction').value = $('#sort').value === 'name' ? 'asc' : 'desc'; render(); });
$('#direction').addEventListener('change', render);
$('#state').addEventListener('change', () => void load());
$('#language').addEventListener('change', () => { language = rememberLanguage(() => localStorage, $('#language').value); applyLanguage(); });

$('#sort').value = 'updatedAt';
$('#direction').value = 'desc';
$('#state').value = 'active';
applyLanguage();
await load();
