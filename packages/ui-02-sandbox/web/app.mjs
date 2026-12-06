import { createNoteClient } from './ui-1/api/client.mjs';
import { applyLanguage, languages, pickLanguage, rememberLanguage } from './page-strings.mjs';
let language = pickLanguage(() => localStorage.getItem('lms.ui.lang'));
let strings;
import { createConflictModel, FIELDS } from './ui-1/model/conflict-model.mjs';
import './ui-1/ui/components.mjs';
import { notePath, papers } from './papers.mjs';

const select = (selector) => document.querySelector(selector);
const boundFetch = window.fetch.bind(window);
const dialog = select('lms-conflict-dialog');
const banner = select('lms-conflict-banner');
const feedback = select('#feedback');
const fieldSelector = select('#field');
const rows = new Map();
const fields = new Map();
let selected = papers[0];
let displayed;
let refreshing = false;
let actionPending = false;
let views = new Map();
let model;
let dialogPaper;
let deviceInfo;
let statusInput = {};
let feedbackKey;
let feedbackStatus;
const fieldLabels = new Map();
let preview;

// The client requires a nonempty value. The gateway replaces this marker with the owner token.
const clients = new Map(papers.map((paper) => [paper,
  createNoteClient({ fetch: boundFetch, path: notePath(paper), csrf: 'sandbox-gateway' })]));

for (const paper of papers) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  const badge = document.createElement('lms-conflict-badge');
  button.type = 'button';
  button.textContent = paper;
  button.addEventListener('click', () => {
    selected = paper;
    renderNote(views.get(paper));
    void refresh();
  });
  badge.hidden = true;
  item.append(button, badge);
  select('#papers').append(item);
  rows.set(paper, { button, badge });
}

for (const key of FIELDS) {
  const label = document.createElement('dt');
  const text = document.createElement('dd');
  const option = document.createElement('option');
  label.textContent = languages[language].note;
  option.value = key;
  option.textContent = languages[language].note;
  select('#fields').append(label, text);
  fieldSelector.append(option);
  fields.set(key, text);
  fieldLabels.set(key, label);
}

function showDialog(trigger) {
  const view = views.get(selected);
  if (!view?.conflict) return;
  model = createConflictModel(view);
  dialogPaper = selected;
  dialog.configure({ model, client: clients.get(dialogPaper), strings,
    onResolved: () => { void refresh(); } });
  dialog.open(trigger);
}

function renderNote(view) {
  for (const [paper, { button, badge }] of rows) {
    button.setAttribute('aria-pressed', String(paper === selected));
    const show = views.get(paper)?.conflict === true;
    if (badge.hidden === show) badge.update(show, strings);
  }
  const conflict = view?.conflict === true;
  if (banner.hidden === conflict) banner.update(conflict, showDialog, strings);
  const defaultFields = preview?.paper === selected && preview.revision === view?.defaultRevision ? preview.fields : null;
  const displayedFields = view?.fields ?? defaultFields;
  select('#note-message').textContent = view?.exists === false ? languages[language].noNote :
    view?.readable === false ? strings.unreadable : conflict && defaultFields ? strings.defaultVersion :
      view ? '' : languages[language].unavailable;
  select('#fields').hidden = !displayedFields;
  for (const [key, node] of fields) {
    const value = displayedFields?.[key] ?? '';
    if (node.textContent !== value) node.textContent = value;
  }
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const [status, ...results] = await Promise.all([
      clients.get(papers[0]).syncStatus(), ...papers.map((paper) => clients.get(paper).note()),
    ]);
    views = new Map(results.map((result, index) => [papers[index], result.ok ? result.value : undefined]));
    const paper = selected;
    const view = views.get(paper);
    const revision = view?.conflict ? view.defaultRevision : null;
    const readableDefault = revision && view.versions.some((version) => version.revision === revision && version.readable);
    if (readableDefault && (preview?.paper !== paper || preview.revision !== revision)) {
      const result = await clients.get(paper).version(revision);
      if (result.ok) preview = { paper, revision, fields: result.value.fields };
    }
    const current = views.get(selected);
    renderNote(current);
    const input = { state: status.value?.state, syncState: current?.syncState, conflict: current?.conflict };
    statusInput = input;
    const next = JSON.stringify(input);
    if (next !== displayed) {
      displayed = next;
      select('lms-sync-status').update(input, strings);
    }
  } finally {
    refreshing = false;
  }
}

async function post(path, body) {
  if (actionPending) return;
  actionPending = true;
  try {
    const response = await boundFetch(path, { method: 'POST', mode: 'same-origin', redirect: 'error',
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    feedbackKey = response.ok ? 'accepted' : 'failed';
    feedbackStatus = response.ok ? null : response.status;
    renderLanguage();
  } catch {
    feedbackKey = 'offline';
    renderLanguage();
  } finally {
    actionPending = false;
    await refresh();
  }
}

select('#sync').addEventListener('click', () => void post('/api/v1/sync/now'));
for (const button of document.querySelectorAll('#dev button')) {
  button.addEventListener('click', () => {
    const { action, edit } = button.dataset;
    const body = ['write', 'delete', 'unreadable'].includes(action) ? { paper: selected, field: fieldSelector.value, edit } : undefined;
    void post('/dev/' + action, body);
  });
}


function renderLanguage() {
  strings = applyLanguage(language, {
    page(page, active) {
      document.documentElement.lang = active;
      document.title = page.title;
      select('#language').value = active;
      select('#language-label').textContent = page.language;
      select('nav').setAttribute('aria-label', page.papers);
      select('nav h2').textContent = page.papers;
      select('#note-heading').textContent = page.note;
      select('#sync').textContent = page.sync;
      select('#dev-heading').textContent = page.dev;
      select('label[for="field"]').textContent = page.field;
      select('#device-name').textContent = deviceInfo ? page.device + ' ' + deviceInfo.name.slice(-1) : page.title;
      const actionKeys = { write: 'write', delete: 'delete', unreadable: 'unreadable',
        offline: 'goOffline', online: 'online', revoke: 'revoke', restore: 'restore' };
      for (const button of document.querySelectorAll('#dev button')) {
        const { action, edit } = button.dataset;
        button.textContent = page[action === 'write' ? 'write' + edit : actionKeys[action]];
      }
      feedback.textContent = feedbackKey ? page[feedbackKey] + (feedbackStatus ? ' (' + feedbackStatus + ')' : '') : '';
    },
    badges: [...rows].map(([paper, row]) => ({ element: row.badge, conflict: views.get(paper)?.conflict === true })),
    banner: { element: banner, conflict: views.get(selected)?.conflict === true },
    status: select('lms-sync-status'), statusInput, fieldLabels,
    fieldOptions: [...fieldSelector.options], dialog, model,
    client: clients.get(dialogPaper), onResolved: () => { void refresh(); }, openConflict: showDialog,
  });
  renderNote(views.get(selected));
}

select('#language').addEventListener('change', () => {
  language = rememberLanguage(() => localStorage, select('#language').value);
  renderLanguage();
});
renderLanguage();

try {
  const response = await boundFetch('/device.json', { mode: 'same-origin', redirect: 'error' });
  if (!response.ok) throw new Error();
  const device = await response.json();
  deviceInfo = device;
  renderLanguage();
  select('#device-url').textContent = device.url;
  select('#device').dataset.color = device.color;
  await refresh();
  window.setInterval(() => void refresh(), 2000);
} catch {
  feedbackKey = 'offline';
    renderLanguage();
}
