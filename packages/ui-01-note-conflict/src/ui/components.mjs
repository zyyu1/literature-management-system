import zh from '../i18n/zh-CN.mjs';
import { getStatus } from '../model/status-model.mjs';
import { preserveManualEdit, spliceManualText } from '../model/manual-text.mjs';

const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const fmt = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => values[key]);
const a11y = (node, attrs) => {
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  return node;
};
const button = (label, action, focus, { disabled = false, secondary = false, pressed } = {}) => {
  const node = element('button', label, secondary ? 'button button-secondary' : 'button');
  node.type = 'button';
  node.disabled = disabled;
  node.dataset.focus = focus;
  if (pressed !== undefined) node.setAttribute('aria-pressed', String(pressed));
  node.addEventListener('click', action);
  return node;
};

class SyncStatus extends HTMLElement {
  update(input, strings = zh) {
    const status = getStatus(input, strings);
    const icon = a11y(element('span', status.icon, 'status-icon'), { 'aria-hidden': 'true' });
    this.dataset.state = status.key;
    a11y(this, { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    this.replaceChildren(icon, element('span', status.announcement));
  }
}

class ConflictBadge extends HTMLElement {
  update(show, strings = zh) {
    this.hidden = !show;
    this.replaceChildren(
      a11y(element('span', '◆', 'status-icon'), { 'aria-hidden': 'true' }),
      element('span', strings.conflict),
    );
  }
}

class ConflictBanner extends HTMLElement {
  update(show, open, strings = zh) {
    this.hidden = !show;
    this.replaceChildren(
      element('p', strings.conflictNotice),
      button(strings.open, (event) => open(event.currentTarget), 'conflict-open'),
    );
  }
}

class ConflictDialog extends HTMLElement {
  #dialog;
  #content;
  #title;
  #live;
  #position;
  #footer;
  #model;
  #client;
  #strings = zh;
  #callback;
  #trigger;
  #index = 0;
  #notice = '';
  #submitting = false;
  #epoch = 0;
  #resize;

  connectedCallback() {
    this.#dialog = a11y(element('dialog', undefined, 'conflict-dialog'), { 'aria-labelledby': 'conflict-title' });
    const pane = element('div', undefined, 'dialog-pane');
    const header = element('header', undefined, 'dialog-header');
    this.#title = a11y(element('h2'), { id: 'conflict-title', tabindex: -1 });
    this.#position = element('p', undefined, 'field-position');
    this.#live = a11y(element('p', '', 'dialog-notice'), { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    header.append(this.#title, this.#position, this.#live);
    this.#content = a11y(element('section', undefined, 'dialog-content'), { 'aria-labelledby': 'conflict-field' });
    this.#footer = element('footer', undefined, 'dialog-footer');
    pane.append(header, this.#content, this.#footer);
    this.#dialog.append(pane);
    this.replaceChildren(this.#dialog);
    this.#dialog.addEventListener('close', () => {
      const fallback = document.querySelector('[data-safe-focus]');
      (this.#trigger?.isConnected ? this.#trigger : fallback)?.focus();
    });
    this.#resize = () => {
      const viewport = window.visualViewport;
      if (viewport) this.#dialog.style.setProperty('--visible-height', Math.floor(viewport.height) + 'px');
    };
    window.visualViewport?.addEventListener('resize', this.#resize);
    this.#resize();
  }

  disconnectedCallback() { window.visualViewport?.removeEventListener('resize', this.#resize); }

  configure({ model, client, strings = zh, onResolved }) {
    if (model !== this.#model) {
      this.#epoch += 1;
      this.#index = 0;
      this.#notice = '';
      this.#submitting = false;
    }
    this.#model = model;
    this.#client = client;
    this.#strings = strings;
    this.#callback = onResolved;
    if (this.#dialog.open) this.#render();
  }

  open(trigger) {
    if (!this.#model || this.#dialog.open) return;
    this.#trigger = trigger;
    this.#render();
    this.#dialog.showModal();
    this.#title.focus();
    void this.#loadAll();
  }

  #move(index) {
    this.#index = index;
    this.#content.scrollTop = 0;
    this.#render(true);
  }

  #available() { return this.#model.canResolve() && !this.#submitting; }

  #renderFooter() {
    const strings = this.#strings;
    const length = this.#model.view().length;
    const missing = this.#model.completeness().length;
    this.#position.textContent = fmt(strings.fieldPosition, { current: this.#index + 1, total: length });
    const notice = this.#notice ? strings[this.#notice] ?? '' : '';
    if (this.#live.textContent !== notice) this.#live.textContent = notice;
    this.#footer.replaceChildren(
      button(strings.previous, () => this.#move(this.#index - 1), 'previous', { disabled: this.#index === 0, secondary: true }),
      button(strings.next, () => this.#move(this.#index + 1), 'next', { disabled: this.#index === length - 1, secondary: true }),
      element('span', this.#submitting ? strings.submitting : fmt(strings.remaining, { count: missing }), 'remaining'),
      button(strings.later, () => this.#dialog.close(), 'later', { secondary: true }),
      button(strings.resolve, () => void this.#submit(), 'resolve', { disabled: !this.#available() }),
    );
  }

  #render(moveFocus = false) {
    const strings = this.#strings;
    const active = document.activeElement;
    const focus = this.#dialog.contains(active) ? active?.dataset?.focus : null;
    const selection = active instanceof HTMLTextAreaElement ? [active.selectionStart, active.selectionEnd, active.selectionDirection] : null;
    const scroll = this.#content.scrollTop;
    const field = this.#model.view()[this.#index];
    this.#title.textContent = strings.dialogTitle;
    const heading = a11y(element('h3', strings[field.name], 'field-heading'), { id: 'conflict-field', tabindex: -1 });
    const nodes = [heading];
    if (field.changed) nodes.push(element('p', strings.fieldChanged, 'field-changed'));
    if (!field.differs) nodes.push(element('p', strings.same, 'collapsed-field'));
    for (const version of field.versions) nodes.push(this.#version(field, version));
    if (field.differs) nodes.push(this.#manual(field));
    this.#content.replaceChildren(...nodes);
    this.#renderFooter();
    this.#content.scrollTop = scroll;
    if (moveFocus) heading.focus({ preventScroll: true });
    else if (focus) {
      const replacement = [...this.#dialog.querySelectorAll('[data-focus]')].find((item) => item.dataset.focus === focus);
      if (replacement && !replacement.disabled) {
        replacement.focus({ preventScroll: true });
        if (selection && replacement instanceof HTMLTextAreaElement) replacement.setSelectionRange(...selection);
      } else {
        heading.focus({ preventScroll: true });
      }
    }
  }

  #version(field, version) {
    const strings = this.#strings;
    const card = element('article', undefined, 'version-card');
    const heading = element('h4', fmt(strings.version, { number: version.label }), 'version-title');
    const kind = { create: 'created', edit: 'edited', resolve: 'merged', delete: 'deleted' }[version.kind];
    const time = version.time === null ? strings.todayUnknown : new Intl.DateTimeFormat(
      document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' },
    ).format(new Date(version.time));
    const details = [version.device, version.thisDevice ? strings.currentDevice : '', time,
      strings[kind], version.shownByDefault ? strings.defaultVersion : ''].filter(Boolean).join(' · ');
    card.append(heading, element('p', details, 'version-details'));
    if (version.kind === 'delete') card.append(element('p', strings.deletedHint));
    else if (!version.readable) card.append(element('p', strings.unreadable));
    else if (version.load === 'failed') {
      card.append(element('p', strings.loadFailed),
        button(strings.retry, () => void this.#load(version.revision), 'retry-' + version.revision, { secondary: true }));
    } else if (version.load !== 'ready') {
      card.append(element('p', strings.loading));
    } else {
      if (field.differs) {
        card.append(element('pre', version.text, 'version-text'));
        card.append(button(strings.acceptField, () => {
          this.#model.chooseVersion(field.name, version.revision);
          this.#render();
        }, 'use-' + version.revision, { secondary: true, pressed: field.choice?.revision === version.revision }));
      }
      card.append(button(strings.keepWhole, () => {
        this.#model.keepWhole(version.revision);
        this.#render();
      }, 'keep-' + version.revision, { secondary: true }));
    }
    return card;
  }

  #manual(field) {
    const strings = this.#strings;
    const section = element('div', undefined, 'manual');
    const label = a11y(element('label', strings.manual), { for: 'manual-merge' });
    const textarea = a11y(element('textarea'), { id: 'manual-merge', rows: 5, spellcheck: 'true' });
    textarea.dataset.focus = 'manual';
    let original = field.choice?.type === 'manual' ? field.choice.text : '';
    textarea.value = original;
    const choose = (value) => {
      original = value;
      this.#model.chooseManual(field.name, original);
      this.#renderFooter();
    };
    textarea.addEventListener('input', () => choose(preserveManualEdit(original, textarea.value)));
    textarea.addEventListener('paste', (event) => {
      if (!event.clipboardData) return;
      event.preventDefault();
      const position = textarea.selectionStart;
      const inserted = event.clipboardData.getData('text/plain');
      choose(spliceManualText(original, position, textarea.selectionEnd, inserted));
      textarea.value = original;
      const after = position + inserted.replace(/\r\n?/g, '\n').length;
      textarea.setSelectionRange(after, after);
    });
    section.append(label, textarea, button(strings.manualChoose, () => {
      choose(original);
      textarea.focus();
    }, 'manual-use', { secondary: true }));
    return section;
  }

  async #loadAll() {
    const epoch = this.#epoch;
    for (const revision of this.#model.revisionToLoad()) {
      if (epoch !== this.#epoch) break;
      await this.#load(revision);
    }
  }

  async #load(revision) {
    const epoch = this.#epoch;
    const generation = this.#model.startVersion(revision);
    if (generation === null) return;
    if (this.#dialog.open) this.#render();
    const response = await this.#client.version(revision);
    if (epoch !== this.#epoch) return;
    this.#model.finishVersion(revision, generation, response);
    if (this.#dialog.open) this.#render();
  }

  async #submit() {
    if (!this.#available()) return;
    this.#submitting = true;
    const epoch = this.#epoch;
    this.#render();
    try {
      const response = await this.#client.resolve(this.#model.buildResolveRequest());
      if (epoch !== this.#epoch) return;
      if (response.ok) {
        this.#notice = '';
        this.#dialog.close();
        this.#callback?.(response.value);
      } else if (response.kind === 'conflict-changed') {
        const view = response.view ?? (await this.#client.note()).value;
        if (epoch !== this.#epoch) return;
        this.#model.applyConflictChanged(view);
        this.#notice = 'changed';
        void this.#loadAll();
      } else {
        this.#notice = response.kind === 'response-too-large' ? 'tooLarge' : 'submitFailed';
      }
    } catch {
      if (epoch === this.#epoch) this.#notice = 'submitFailed';
    } finally {
      if (epoch === this.#epoch) {
        this.#submitting = false;
        if (this.#dialog.open) this.#render();
      }
    }
  }
}

customElements.define('lms-sync-status', SyncStatus);
customElements.define('lms-conflict-badge', ConflictBadge);
customElements.define('lms-conflict-banner', ConflictBanner);
customElements.define('lms-conflict-dialog', ConflictDialog);
