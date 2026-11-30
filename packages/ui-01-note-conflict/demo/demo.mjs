import '../src/ui/components.mjs';
import zh from '../src/i18n/zh-CN.mjs';
import en from '../src/i18n/en.mjs';
import { createNoteClient } from '../src/api/client.mjs';
import { createConflictModel } from '../src/model/conflict-model.mjs';
import { makeFakeApi, NOTE_PATH, SCENARIOS } from './fake-api.mjs';

const $ = (selector) => document.querySelector(selector);
const scenario = $('#scenario');
const language = $('#language');
const dialog = $('lms-conflict-dialog');
const banner = $('lms-conflict-banner');
const badge = $('lms-conflict-badge');
const status = $('lms-sync-status');
const states = $('#states');
const result = $('#result');
const LANGUAGES = Object.freeze({ 'zh-CN': zh, en });
const labels = ['scenarioTwo', 'scenarioDelete', 'scenarioUnreadable', 'scenarioStale', 'scenarioStatus', 'scenarioLong', 'scenarioDeletedAll'];
const allStates = [
  { unsaved: true }, { syncState: 'saved-local' }, { state: 'syncing' }, { state: 'idle-synced' },
  { state: 'offline' }, { state: 'failed-retrying' }, { state: 'auth-required' }, { conflict: true },
];
let strings = zh;
let selected = 'two';
let view;
let syncState;
let client;
let model;
let generation = 0;

function option(value, label) {
  const entry = document.createElement('option');
  entry.value = value;
  entry.textContent = label;
  return entry;
}

function present() {
  const conflict = view?.conflict === true && Boolean(model);
  banner.update(conflict, (trigger) => dialog.open(trigger), strings);
  badge.update(conflict, strings);
  status.update({ state: syncState, syncState: view?.syncState, conflict }, strings);
  dialog.configure({ model, client, strings, onResolved(value) {
    view = { ...value, conflict: false };
    syncState = 'pending';
    result.textContent = strings.saved;
    present();
  } });
  states.hidden = selected !== 'status';
  const heading = document.createElement('h2');
  heading.id = 'states-title';
  heading.textContent = strings.scenarioStatus;
  states.replaceChildren(heading, ...allStates.map((input) => {
    const row = document.createElement('lms-sync-status');
    row.update(input, strings);
    return row;
  }));
}

function localize() {
  strings = LANGUAGES[language.value] ?? zh;
  document.documentElement.lang = language.value;
  document.title = strings.title;
  $('#page-title').textContent = strings.title;
  $('#scenario-label').textContent = strings.scenario;
  $('#language-label').textContent = strings.language;
  $('#paper-name').textContent = strings.paper;
  $('#note-title').textContent = strings.note;
  scenario.replaceChildren(...SCENARIOS.map((key, index) => option(key, strings[labels[index]])));
  scenario.value = selected;
  present();
}

async function changeScenario() {
  const running = ++generation;
  selected = scenario.value;
  result.textContent = '';
  view = undefined;
  model = undefined;
  present();
  const fake = await makeFakeApi(selected, {
    deviceLabel: (index) => strings.device.replace('{number}', String(index)),
  });
  const next = createNoteClient({ fetch: fake, path: NOTE_PATH, csrf: 'synthetic-ui-token' });
  const [note, sync] = await Promise.all([next.note(), next.syncStatus()]);
  if (running !== generation) return;
  client = next;
  view = note.ok ? note.value : null;
  syncState = sync.ok ? sync.value.state : 'offline';
  model = view?.conflict ? createConflictModel(view) : undefined;
  present();
}

language.replaceChildren(option('zh-CN', zh.chinese), option('en', en.english));
language.value = 'zh-CN';
language.addEventListener('change', localize);
scenario.addEventListener('change', () => void changeScenario());
localize();
void changeScenario();
