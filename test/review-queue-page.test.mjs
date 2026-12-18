// The review-queue page's two-pane style, and the plugin's own settings
// switch, checked against a fake host.
//
// The client half is a browser module: it registers itself with
// window.__ModuleLoader__.load({ id, factory }) and, inside apply(ctx), with
// ctx.slots.inject / ctx.slots.register. This suite loads the real file
// (client.js) in a fake host -- a fake window.__ModuleLoader__, a fake React
// and a fake ctx whose slot registrations can be taken away again -- and
// asserts:
//
//   1. the plugin owns NO settings section, NO row configuration page and NO
//      head control: the switch is drawn into the Components row of the
//      plugin's own page inside the Plugins app, right behind the switch that
//      enables the plugin, and it is one switch, "Show the review queue in the
//      sidebar";
//   2. the control is drawn into the row of this plugin and into no other
//      row, it goes back into the row when the host redraws the list, and it
//      leaves the row with the client half;
//   3. the switch reads the Host's value through the configForms service and
//      writes it back through the form, and it finds the namespace the Host
//      actually serves (both candidates are probed);
//   4. the switch is the host's own switcher -- the primitives package -- and
//      a host without that package still gets a switch of its own;
//   5. the sidebar row and its count follow the switch, live: they are
//      removed when the switch is off and are back when it is on again, with
//      no reload, and the page says that the row is hidden and offers the
//      switch back, so the user cannot be locked out;
//   6. a host without the settings service still loads the client half: the
//      row stays, the switch is disabled and the page says that the setting
//      is unavailable;
//   7. the page is the two-pane page of the shipped "Code review" page, with
//      the measured values of ReviewPage.module.css;
//   8. the five segments still carry data-segment and still filter.
//   9. the list column carries the header of the reference list -- the title,
//      the refresh button and the search field -- the search field narrows the
//      list, and the gear control that used to sit beside the refresh button
//      is gone: the header carries one icon button, not two;
//  10. the queue is HIGHLIGHTED: the first item is selected when the page
//      opens, the selected row is marked as the current one, the row that
//      carries open findings is marked in the severity colour, and the state
//      of every item is carried by a mark in the state colour;
//  11. each tab carries the count of the items it would show;
//  12. the count at the end of the sidebar row is a badge.
//
// The file under test is an optional argument, so the same suite can be
// pointed at a mutated copy of the client half (the negative proof).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = fileURLToPath(new URL('.', import.meta.url));
const bundle = resolve(here, '..');
const clientPath = process.argv[2] ? resolve(process.argv[2]) : resolve(bundle, 'client.js');

let failures = 0;
let checks = 0;

function check(label, fn) {
  checks += 1;
  try {
    fn();
    console.log('ok    ' + label);
  } catch (error) {
    failures += 1;
    console.log('FAIL  ' + label + ' -> ' + error.message);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// A React stand-in: the client half needs createElement, and the pages need
// the hooks they use. The shape returned here is enough to walk the tree the
// host would render.
function createElement(type, props, ...children) {
  return { type, props: props || {}, children };
}
const react = { createElement, instance: null, cursor: 0 };

react.useState = function useState(initial) {
  const instance = react.instance;
  const index = react.cursor;
  react.cursor += 1;
  if (!(index in instance.hooks)) {
    instance.hooks[index] = typeof initial === 'function' ? initial() : initial;
  }
  const setState = (next) => {
    instance.hooks[index] = typeof next === 'function' ? next(instance.hooks[index]) : next;
  };
  return [instance.hooks[index], setState];
};

react.useEffect = function useEffect(effect, deps) {
  const instance = react.instance;
  const index = react.cursor;
  react.cursor += 1;
  const previous = instance.effects[index];
  const changed = previous === undefined
    || deps === undefined
    || previous.deps === null
    || deps.length !== previous.deps.length
    || deps.some((dep, i) => dep !== previous.deps[i]);
  instance.effects[index] = {
    deps: deps ? deps.slice() : null,
    cleanup: previous ? previous.cleanup : null,
  };
  if (changed) instance.pending.push({ index, effect });
};

function createInstance() {
  return { hooks: [], effects: [], pending: [] };
}

function renderInto(instance, component, props) {
  react.instance = instance;
  react.cursor = 0;
  let node;
  try {
    node = component(props);
  } finally {
    react.instance = null;
  }
  const pending = instance.pending;
  instance.pending = [];
  for (const entry of pending) {
    const slot = instance.effects[entry.index];
    if (slot.cleanup) slot.cleanup();
    const cleanup = entry.effect();
    slot.cleanup = typeof cleanup === 'function' ? cleanup : null;
  }
  return node;
}

// A DOM stand-in: the plugin draws its switch into the row the host draws in
// the Plugins app, so the suite needs the little of the DOM that placement
// touches -- the row, the host's switch on it, and the observer that watches
// the list.
function fakeDom() {
  const timers = [];
  const observers = [];
  let document = null;

  function matches(element, selector) {
    const compound = selector.trim();
    const tag = compound.match(/^[a-zA-Z][a-zA-Z0-9-]*/);
    let rest = compound;
    if (tag) {
      if (element.tagName !== tag[0].toUpperCase()) return false;
      rest = compound.slice(tag[0].length);
    }
    for (const attribute of rest.match(/\[[^\]]+\]/g) || []) {
      const parsed = attribute.slice(1, -1).match(/^([^=]+)(?:="([^"]*)")?$/);
      if (!parsed) return false;
      if (!element.hasAttribute(parsed[1])) return false;
      if (parsed[2] !== undefined && element.getAttribute(parsed[1]) !== parsed[2]) return false;
    }
    return true;
  }

  function element(tagName) {
    return {
      tagName: tagName.toUpperCase(),
      attributes: Object.create(null),
      childNodes: [],
      parentNode: null,
      style: {},
      textContent: '',
      className: '',
      setAttribute(name, value) { this.attributes[name] = String(value); },
      getAttribute(name) { return name in this.attributes ? this.attributes[name] : null; },
      hasAttribute(name) { return name in this.attributes; },
      // The host's own element, copied: the client half takes the class of the
      // row, of its line and of its icon.
      cloneNode(deep) {
        const copy = element(this.tagName);
        for (const name of Object.keys(this.attributes)) copy.setAttribute(name, this.attributes[name]);
        copy.className = this.className;
        if (deep) {
          for (const child of this.childNodes) copy.appendChild(child.cloneNode(true));
        }
        return copy;
      },
      get isConnected() {
        let current = this;
        while (current.parentNode) current = current.parentNode;
        return current === document.body;
      },
      appendChild(child) { return this.insertBefore(child, null); },
      insertBefore(child, reference) {
        if (child.parentNode) child.parentNode.removeChild(child);
        const index = reference ? this.childNodes.indexOf(reference) : -1;
        if (index === -1) this.childNodes.push(child);
        else this.childNodes.splice(index, 0, child);
        child.parentNode = this;
        return child;
      },
      removeChild(child) {
        const index = this.childNodes.indexOf(child);
        if (index !== -1) this.childNodes.splice(index, 1);
        child.parentNode = null;
        return child;
      },
      remove() { if (this.parentNode) this.parentNode.removeChild(this); },
      get nextSibling() {
        if (!this.parentNode) return null;
        const index = this.parentNode.childNodes.indexOf(this);
        const next = this.parentNode.childNodes[index + 1];
        return next === undefined ? null : next;
      },
      descendants(out = []) {
        for (const child of this.childNodes) {
          out.push(child);
          child.descendants(out);
        }
        return out;
      },
      querySelectorAll(selector) {
        return this.descendants().filter((child) => matches(child, selector));
      },
      querySelector(selector) {
        const found = this.querySelectorAll(selector);
        return found.length > 0 ? found[0] : null;
      },
      closest(selector) {
        let current = this;
        while (current) {
          if (matches(current, selector)) return current;
          current = current.parentNode;
        }
        return null;
      },
    };
  }

  document = {
    body: element('body'),
    createElement(tag) { return element(tag); },
    querySelectorAll(selector) { return this.body.querySelectorAll(selector); },
    querySelector(selector) { return this.body.querySelector(selector); },
  };

  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.disconnected = false;
      observers.push(this);
    }
    observe(target, options) { this.target = target; this.options = options; }
    disconnect() { this.disconnected = true; }
    // The host redraws the list: the observer sees the change.
    fire() { if (!this.disconnected) this.callback([], this); }
  }

  return {
    document,
    FakeMutationObserver,
    timers,
    observers,
    // Run the checks the client half scheduled.
    flush() {
      while (timers.length > 0) {
        const pending = timers.splice(0, timers.length);
        for (const fn of pending) fn();
      }
    },
  };
}

// Load the client half in a fake browser: the module loader captures what the
// file registers with the host. A document hands the client half a page to
// draw its switch into.
function loadClientHalf(path, dom) {
  const definitions = [];
  const sandbox = {
    window: { __ModuleLoader__: { load(definition) { definitions.push(definition); } } },
    console,
  };
  if (dom) {
    sandbox.document = dom.document;
    sandbox.MutationObserver = dom.FakeMutationObserver;
    sandbox.setTimeout = (fn) => { dom.timers.push(fn); return dom.timers.length; };
  }
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(path, 'utf8'), sandbox, { filename: path });
  assert(definitions.length === 1,
    'the client half must register exactly one module with the host, saw ' + definitions.length);
  return definitions[0];
}

// The host's own switcher: the primitives package is a platform module of
// every dynamic client bundle, so the client half asks the module table for
// the control the Plugins app itself draws.
function fakeSwitch(props) {
  return createElement('button', {
    type: 'button',
    role: 'switch',
    'aria-checked': Boolean(props.checked),
    'aria-label': props.label,
    disabled: Boolean(props.disabled),
    title: props.title,
  });
}

// The module table's answer for the primitives package.
const fakePrimitives = { Switch: fakeSwitch };

// The React DOM root API: the client half draws its switch into the row the
// host draws, and a root of its own is how it draws into a row it does not
// own. The root keeps the element it was given, the way the host would keep
// the rendered control.
function fakeReactDom() {
  return {
    createRoot(container) {
      return {
        render(element) { container.rendered = element; },
        unmount() { container.rendered = null; },
      };
    },
  };
}

function materialize(definition, options = {}) {
  const primitives = options.primitives === undefined ? fakePrimitives : options.primitives;
  return definition.factory((name) => {
    if (name === 'react') return react;
    if (name === '@deepseek-ai/dsh-client-ui-primitives/client') {
      if (!primitives) throw new Error('the module table does not answer the primitives');
      return primitives;
    }
    if (name === 'react-dom/client') return fakeReactDom();
    throw new Error('the client half asked for an unexpected module: ' + name);
  });
}

// Every string the host would render for this element tree.
function textsOf(node, out = []) {
  if (node === null || node === undefined) return out;
  if (typeof node === 'string') { out.push(node); return out; }
  if (Array.isArray(node)) { for (const child of node) textsOf(child, out); return out; }
  if (typeof node === 'object') {
    for (const child of node.children || []) textsOf(child, out);
    if (node.props && node.props.children !== undefined) textsOf(node.props.children, out);
  }
  return out;
}

// Every node of the tree the predicate accepts.
function findAll(node, predicate, out = []) {
  if (node === null || node === undefined) return out;
  if (Array.isArray(node)) { for (const child of node) findAll(child, predicate, out); return out; }
  if (typeof node === 'object') {
    if (predicate(node)) out.push(node);
    for (const child of node.children || []) findAll(child, predicate, out);
    if (node.props && node.props.children !== undefined) findAll(node.props.children, predicate, out);
  }
  return out;
}

// The one node of the tree that carries the class name.
function byClass(node, className) {
  const found = findAll(node, (entry) => entry.props && entry.props.className === className);
  return found.length > 0 ? found[0] : null;
}

// Every node of the tree that carries the class name.
function allByClass(node, className) {
  return findAll(node, (entry) => entry.props && entry.props.className === className);
}

// The style of the node, as the host would apply it.
function styleOf(node, label) {
  assert(node, 'the tree carries no ' + label);
  assert(node.props && node.props.style, 'the ' + label + ' carries no style');
  return node.props.style;
}

// A fake host: the slot registrations are tracked, and every one of them can
// be taken away again -- that is what the switch does to the sidebar row.
function fakeHost() {
  const live = [];
  const history = [];
  const providers = [];
  const services = [];
  const effects = [];
  const ctx = {
    slots: {
      inject(key, provider) { providers.push({ key, provider }); },
      register(options, component) {
        const entry = { options, component };
        live.push(entry);
        history.push(entry);
        let disposed = false;
        return () => {
          if (disposed) return;
          disposed = true;
          const index = live.indexOf(entry);
          if (index !== -1) live.splice(index, 1);
        };
      },
    },
    inject(names, callback) { services.push({ names, callback }); },
    // The effects the client half registers: each one hands back the cleanup
    // that runs when the client half goes.
    effect(factory, label) {
      const cleanup = factory();
      effects.push(cleanup);
      return () => {
        const index = effects.indexOf(cleanup);
        if (index !== -1) effects.splice(index, 1);
      };
    },
  };
  return {
    ctx, live, history, providers, services,
    // The client half leaves: the effects it registered run their cleanups.
    dispose() {
      for (const cleanup of effects.splice(0)) {
        if (typeof cleanup === 'function') cleanup();
      }
    },
  };
}

// The settings service the host serves: a form per served namespace. A
// namespace the host does not serve answers "unavailable", the way the real
// client API does.
function fakeConfigForms(servedNamespaces, value) {
  const writes = [];
  const listeners = [];
  const forms = new Map();
  const service = {
    get(entryId) {
      if (!servedNamespaces.includes(entryId)) {
        return { getSnapshot: () => ({ status: 'unavailable', value: undefined, revision: undefined, writable: false }) };
      }
      let form = forms.get(entryId);
      if (form) return form;
      const state = { value };
      form = {
        getSnapshot() {
          return {
            status: 'ready',
            value: { showReviewQueueInSidebar: state.value },
            base: { showReviewQueueInSidebar: state.value },
            user: { showReviewQueueInSidebar: state.value },
            revision: 1,
            writable: true,
          };
        },
        subscribe(listener) {
          listeners.push(listener);
          return () => {
            const index = listeners.indexOf(listener);
            if (index !== -1) listeners.splice(index, 1);
          };
        },
        set(field, next) {
          writes.push([field, next]);
          state.value = next;
          for (const listener of listeners.slice()) listener();
          return Promise.resolve(true);
        },
      };
      forms.set(entryId, form);
      return form;
    },
    whileServed(watched, register) {
      const served = new Set(servedNamespaces.filter((name) => watched.includes(name)));
      const dispose = register(served);
      return () => { dispose(); };
    },
  };
  return { service, writes };
}


// A Remote face over a directory of item files.
function fakeRemote(files) {
  const names = Object.keys(files);
  return {
    workspaceFiles: {
      calls: [],
      list(sessionId, path) {
        this.calls.push(['list', sessionId, path]);
        return Promise.resolve({
          ok: true,
          value: { path, entries: names.map((name) => ({ name, type: 'file' })) },
        });
      },
      read(sessionId, path) {
        this.calls.push(['read', sessionId, path]);
        const name = path.split('/').pop();
        const text = files[name];
        if (text === undefined) {
          return Promise.resolve({ ok: false, error: { code: 'workspace-file/not-found' } });
        }
        return Promise.resolve({
          ok: true,
          value: { offset: 0, text, lines: text.split('\n'), eof: true },
        });
      },
    },
  };
}

function fakeUseSessions(sessionId) {
  const state = { byId: {} };
  state.byId[sessionId] = { id: sessionId, cwd: 'D:\\project', retainedBy: { mainView: 1 } };
  return (selector) => selector(state);
}

// One queue item file, in the shape the review tool writes.
function reviewFile(id, state, updatedAt) {
  return JSON.stringify({
    schema: 'swarm.review/1',
    id,
    title: id + ' title',
    subject: { kind: 'requirement-set', path: '.agents/requirements/' + id + '.md', repo: 'D:/project/swarm-lab' },
    state,
    claims: [
      { id: 'AC-1', verdict: 'met', evidence: 'src/core.py:12' },
      { id: 'AC-2', verdict: 'not-met', evidence: 'src/core.py:40' },
    ],
    findings: [{ id: 'F1', severity: 'material', summary: 'needs work', open: true }],
    provenance: { updatedAt },
  }, null, 2);
}

// One queue item that records the repository facts: the directory, the branch
// the work is on, and the branch it is based on.
function reviewFileWithFacts(id, state, updatedAt) {
  return JSON.stringify({
    schema: 'swarm.review/1',
    id,
    title: id + ' title',
    subject: {
      kind: 'requirement-set',
      path: '.agents/requirements/' + id + '.md',
      repo: 'D:/project/swarm-lab',
      branch: 'feature/x',
      upstream: 'main',
      base: '127047e',
      head: '9f2c1ab',
    },
    state,
    claims: [
      { id: 'AC-1', verdict: 'met', evidence: 'src/core.py:12' },
      { id: 'AC-2', verdict: 'not-met', evidence: 'src/core.py:40' },
    ],
    findings: [{ id: 'F1', severity: 'material', summary: 'needs work', open: true }],
    provenance: { updatedAt },
  }, null, 2);
}

// One queue item that records no repository at all.
function bareReviewFile(id, state, updatedAt) {
  return JSON.stringify({
    schema: 'swarm.review/1',
    id,
    title: id + ' title',
    subject: { kind: 'requirement-set', path: '.agents/requirements/' + id + '.md' },
    state,
    claims: [{ id: 'AC-1', verdict: 'met', evidence: 'src/core.py:12' }],
    findings: [],
    provenance: { updatedAt },
  }, null, 2);
}

function tick() {
  return new Promise((resolve) => { setTimeout(resolve, 0); });
}

// One queue item whose findings are all closed: nothing in it needs work.
function closedReviewFile(id, state, updatedAt) {
  return JSON.stringify({
    schema: 'swarm.review/1',
    id,
    title: id + ' title',
    subject: { kind: 'requirement-set', path: '.agents/requirements/' + id + '.md', repo: 'D:/project/swarm-lab' },
    state,
    claims: [
      { id: 'AC-1', verdict: 'met', evidence: 'src/core.py:12' },
      { id: 'AC-2', verdict: 'not-met', evidence: 'src/core.py:40' },
    ],
    findings: [{ id: 'F1', severity: 'non-blocking', summary: 'closed already', open: false }],
    provenance: { updatedAt },
  }, null, 2);
}

async function checkAsync(label, fn) {
  checks += 1;
  try {
    await fn();
    console.log('ok    ' + label);
  } catch (error) {
    failures += 1;
    console.log('FAIL  ' + label + ' -> ' + error.message);
  }
}

// Mount the client half on a fake host: apply(ctx), then the providers of the
// slots, then the services the client half asked for.
function mount(definition, options = {}) {
  const host = fakeHost();
  const module = materialize(definition, { primitives: options.primitives });
  module.apply(host.ctx);
  runProviders(host);
  const settings = options.settings === undefined ? null : options.settings;
  if (settings) {
    const service = host.services.find((entry) => entry.names.includes('configForms'));
    assert(service, 'the client half asked for no "configForms" service');
    service.callback({ configForms: settings.service });
  }
  return host;
}

// The providers of the slots: the host runs them when the client half is
// applied, and each of them registers what it owns.
function runProviders(host) {
  for (const entry of host.providers) entry.provider();
}

// Mount the client half on a fake host that serves a Remote face: the host
// injects the namespace service the client half asked for.
function mountWithRemote(definition, remote) {
  const host = fakeHost();
  const module = materialize(definition);
  module.apply(host.ctx);
  runProviders(host);
  const service = host.services.find((entry) => entry.names.includes('remote.workspaceFiles'));
  assert(service, 'the client half asked for no "remote.workspaceFiles" service');
  const namespace = remote.workspaceFiles;
  service.callback({
    'remote.workspaceFiles': namespace,
    remote: { workspaceFiles: namespace },
    get: (name) => (name === 'remote.workspaceFiles' ? namespace : undefined),
  });
  return host;
}

// The registrations of a slot the fake host is holding.
function entriesOf(host, name, id) {
  return host.live.filter((entry) => entry.options.name === name
    && (id === undefined || entry.options.id === id || entry.options.key === id));
}

const definition = loadClientHalf(clientPath);
console.log('client half under test: ' + clientPath);

// --- the switch under the Components row of the plugin ---------------------------------

// The Components list of the Plugins app, as the host draws it: a list of
// rows, the row of a component, the text of the row, and the switch at the
// end of its line.
function hostRow(dom, options = {}) {
  const list = dom.document.createElement('ul');
  const row = dom.document.createElement('li');
  row.className = 'row';
  const attribute = options.attribute === undefined ? 'swarm-workflow' : options.attribute;
  if (attribute !== null) row.setAttribute('data-plugin-row', attribute);
  const line = dom.document.createElement('div');
  line.className = 'rowLine';
  const icon = dom.document.createElement('span');
  icon.className = 'rowIcon';
  icon.setAttribute('aria-hidden', 'true');
  const artwork = dom.document.createElement('img');
  artwork.setAttribute('src', 'data:image/svg+xml;base64,swarm');
  icon.appendChild(artwork);
  const main = dom.document.createElement('div');
  main.className = 'rowMain';
  const title = dom.document.createElement('span');
  title.className = 'rowId';
  title.textContent = options.text === undefined ? 'Swarm Workflow' : options.text;
  main.appendChild(title);
  const description = dom.document.createElement('span');
  description.className = 'rowModule';
  description.textContent = 'Ships the swarm orchestration policy';
  main.appendChild(description);
  const state = dom.document.createElement('span');
  state.className = 'rowState';
  state.textContent = 'Running';
  const hostSwitch = dom.document.createElement('button');
  hostSwitch.setAttribute('role', 'switch');
  hostSwitch.setAttribute('aria-label', 'Enable Swarm Workflow');
  line.appendChild(icon);
  line.appendChild(main);
  line.appendChild(state);
  line.appendChild(hostSwitch);
  row.appendChild(line);
  list.appendChild(row);
  dom.document.body.appendChild(list);
  return { list, row, line, icon, main, title, hostSwitch };
}

// The client half mounted on a fake host whose Plugins app shows the
// Components list.
function mountWithRow(options = {}) {
  const dom = fakeDom();
  const row = hostRow(dom, options.row || {});
  const rowDefinition = loadClientHalf(clientPath, dom);
  const host = mount(rowDefinition, { settings: options.settings, primitives: options.primitives });
  return { dom, row, host };
}

// The control the client half drew on its row, as the host would render it.
function controlOf(dom) {
  const container = dom.document.querySelector('[data-swarm-review-row-switch]');
  assert(container, 'the client half drew no control for the switch');
  const element = container.rendered;
  assert(element, 'the control carries nothing the host could render');
  return renderInto(createInstance(), element.type, element.props);
}

// The switcher the control draws.
function switcherOf(dom) {
  const control = controlOf(dom);
  const found = findAll(control, (entry) => entry.type === fakeSwitch);
  assert(found.length === 1,
    'the control drew ' + found.length + ' switches, expected 1');
  return found[0];
}

check('the plugin owns no settings section, no row page and no head control of its own', () => {
  const host = mount(definition);
  assert(entriesOf(host, 'settings.section', undefined).length === 0,
    'the client half registered a settings section: the switch belongs to the Components row');
  assert(entriesOf(host, 'plugins.row.config', undefined).length === 0,
    'the client half registered a row configuration page: the switch belongs to the Components row');
  assert(entriesOf(host, 'plugins.detail.actions', undefined).length === 0,
    'the client half registered a head control: the switch belongs to the Components row');
});

check('the switch is drawn on its own row under the row of the plugin', () => {
  const settings = fakeConfigForms(['swarm-workflow'], true);
  const { dom, row } = mountWithRow({ settings });
  const panel = dom.document.querySelector('[data-swarm-review-row-panel]');
  assert(panel, 'the client half drew no row for the switch');
  assert(panel.tagName === 'LI',
    'the row of the switch is a ' + panel.tagName + ', expected a list item');
  assert(panel.parentNode === row.row.parentNode,
    'the row of the switch is in another list than the row of the plugin');
  assert(row.row.nextSibling === panel,
    'the row of the switch does not follow the row of the plugin');
  const container = dom.document.querySelector('[data-swarm-review-row-switch]');
  assert(container, 'the client half drew no control for the switch');
  assert(container.closest('[data-swarm-review-row-panel]') === panel,
    'the control is not on the row of the switch');
  assert(container.closest('[data-plugin-row]') === null,
    'the control is still drawn into the row of the plugin');
});

check('the row of the switch names the setting', () => {
  const settings = fakeConfigForms(['swarm-workflow'], true);
  const { dom } = mountWithRow({ settings });
  const panel = dom.document.querySelector('[data-swarm-review-row-panel]');
  assert(panel, 'the client half drew no row for the switch');
  const label = panel.descendants().find((child) =>
    child.textContent === 'Show the review queue in the sidebar');
  assert(label,
    'the row of the switch does not name the setting: '
    + JSON.stringify(panel.descendants().map((child) => child.textContent)));
});

check('the row of the switch is laid out like the row of the plugin', () => {
  const settings = fakeConfigForms(['swarm-workflow'], true);
  const { dom, row } = mountWithRow({ settings });
  const panel = dom.document.querySelector('[data-swarm-review-row-panel]');
  assert(panel, 'the client half drew no row for the switch');
  assert(panel.className === row.row.className,
    'the row of the switch has the class ' + JSON.stringify(panel.className)
    + ', expected the class of the row of the plugin: ' + JSON.stringify(row.row.className));
  const line = panel.descendants().find((child) => child.className === 'rowLine');
  assert(line,
    'the row of the switch has no line of its own: '
    + JSON.stringify(panel.descendants().map((child) => child.className)));
  const icon = line.childNodes.find((child) => child.className === 'rowIcon');
  assert(icon, 'the row of the switch has no icon');
  assert(icon.childNodes.length === 1,
    'the icon of the row of the switch carries no artwork');
  assert(line.childNodes[0] === icon,
    'the icon of the row of the switch does not stand at the start of the line');
  const main = line.childNodes.find((child) => child.className === 'rowMain');
  assert(main, 'the row of the switch has no column of text');
  const title = main.childNodes.find((child) => child.className === 'rowId');
  assert(title,
    'the text of the row of the switch is not styled like the title of the host');
  assert(title.textContent === 'Show the review queue in the sidebar',
    'the title of the row of the switch says ' + JSON.stringify(title.textContent));
  const container = dom.document.querySelector('[data-swarm-review-row-switch]');
  assert(line.childNodes[line.childNodes.length - 1] === container,
    'the control of the row of the switch does not stand at the end of the line');
});

check('a host that draws no parts of its own row still gets the setting and the control', () => {
  const settings = fakeConfigForms(['swarm-workflow'], true);
  const dom = fakeDom();
  // A host whose row of the plugin carries no line, no icon and no text.
  const list = dom.document.createElement('ul');
  const row = dom.document.createElement('li');
  row.setAttribute('data-plugin-row', 'swarm-workflow');
  list.appendChild(row);
  dom.document.body.appendChild(list);
  const definition = loadClientHalf(clientPath, dom);
  mount(definition, { settings });
  const panel = dom.document.querySelector('[data-swarm-review-row-panel]');
  assert(panel, 'the client half drew no row for the switch');
  const label = panel.descendants().find((child) =>
    child.textContent === 'Show the review queue in the sidebar');
  assert(label, 'the row of the switch does not name the setting');
  assert(dom.document.querySelector('[data-swarm-review-row-switch]'),
    'the client half drew no control for the switch');
});

check('the control draws the host\'s own switcher, labelled for the sidebar row', () => {
  const settings = fakeConfigForms(['swarm-workflow'], true);
  const { dom } = mountWithRow({ settings });
  const control = switcherOf(dom);
  assert(control.props.label === 'Show the review queue in the sidebar',
    'the switcher is named ' + JSON.stringify(control.props.label));
  assert(control.props.checked === true,
    'the switcher is checked ' + JSON.stringify(control.props.checked) + ', expected true');
  assert(control.props.disabled === false,
    'the switcher is disabled on a host that serves the setting');
});

check('the control is drawn into no other list', () => {
  const settings = fakeConfigForms(['swarm-workflow'], true);
  const { dom } = mountWithRow({
    settings,
    row: { attribute: 'some-other-plugin', text: 'Some Other Plugin' },
  });
  assert(dom.document.querySelector('[data-swarm-review-row-switch]') === null,
    'the client half drew its control into the list of another plugin');
});

check('the switcher follows the value the Host serves', () => {
  const settings = fakeConfigForms(['swarm-workflow'], false);
  const { dom } = mountWithRow({ settings });
  const control = switcherOf(dom);
  assert(control.props.checked === false,
    'the switcher is checked ' + JSON.stringify(control.props.checked) + ', expected false');
});

check('the client half finds the namespace the Host serves, whichever of the two it is', () => {
  for (const namespace of ['swarm-workflow', 'dsh-swarm-workflow']) {
    const settings = fakeConfigForms([namespace], false);
    const { dom } = mountWithRow({ settings });
    const control = switcherOf(dom);
    assert(control.props.checked === false,
      'the switcher did not follow the value the Host serves under ' + namespace
      + ': checked ' + JSON.stringify(control.props.checked));
    assert(control.props.disabled === false,
      'the switcher is disabled under ' + namespace + ', expected it to be live');
  }
});

// --- the switcher writes through the form ---------------------------------------------

check('the switcher writes the field through the form of the served namespace', () => {
  const settings = fakeConfigForms(['swarm-workflow'], true);
  const { dom } = mountWithRow({ settings });
  const control = switcherOf(dom);
  control.props.onChange(false);
  assert(settings.writes.length === 1,
    'the host saw ' + JSON.stringify(settings.writes) + ' writes, expected 1');
  assert(settings.writes[0][0] === 'showReviewQueueInSidebar',
    'the switcher wrote the field ' + JSON.stringify(settings.writes[0][0])
    + ', expected "showReviewQueueInSidebar"');
  assert(settings.writes[0][1] === false,
    'the switcher wrote the value ' + JSON.stringify(settings.writes[0][1]) + ', expected false');
});

check('a host without the settings service locks the switcher and says why', () => {
  const { dom } = mountWithRow({});
  const control = switcherOf(dom);
  assert(control.props.disabled === true,
    'the switcher is enabled on a host that offers no way to change it');
  assert(typeof control.props.title === 'string' && control.props.title.includes('setting is unavailable'),
    'the switcher does not say that the setting is unavailable: ' + JSON.stringify(control.props.title));
});

check('a host without the host\'s primitives still draws a switcher', () => {
  const settings = fakeConfigForms(['swarm-workflow'], true);
  const { dom } = mountWithRow({ settings, primitives: null });
  const control = controlOf(dom);
  const local = findAll(control, (candidate) => typeof candidate.type === 'function' && candidate.type !== fakeSwitch);
  assert(local.length === 1,
    'the control drew ' + local.length + ' local switches, expected 1');
  const drawn = renderInto(createInstance(), local[0].type, local[0].props);
  assert(drawn.props.role === 'switch',
    'the local control is a ' + JSON.stringify(drawn.props.role) + ', expected a switch');
  assert(drawn.props['aria-checked'] === true,
    'the local switch is checked ' + JSON.stringify(drawn.props['aria-checked']) + ', expected true');
});

check('the row of the switch goes back when the host redraws the list', () => {
  const settings = fakeConfigForms(['swarm-workflow'], true);
  const { dom, row } = mountWithRow({ settings });
  const panel = dom.document.querySelector('[data-swarm-review-row-panel]');
  assert(panel, 'the client half drew no row for the switch');
  // The host redraws the row: the control goes with it.
  panel.remove();
  assert(dom.document.querySelector('[data-swarm-review-row-panel]') === null,
    'the row of the switch is still in the list after the host redrew it');
  // The observer sees the change and the row goes back in.
  assert(dom.observers.length === 1,
    'the client half watches the page ' + dom.observers.length + ' times, expected 1');
  dom.observers[0].fire();
  dom.flush();
  const again = dom.document.querySelector('[data-swarm-review-row-panel]');
  assert(again, 'the row of the switch did not go back into the list');
  assert(row.row.nextSibling === again,
    'the row of the switch does not follow the row of the plugin after the redraw');
});

check('the row of the switch leaves the list with the client half', () => {
  const settings = fakeConfigForms(['swarm-workflow'], true);
  const { dom, host } = mountWithRow({ settings });
  assert(dom.document.querySelector('[data-swarm-review-row-panel]'),
    'the client half drew no row for the switch');
  host.dispose();
  assert(dom.document.querySelector('[data-swarm-review-row-panel]') === null,
    'the row of the switch is still in the list after the client half is gone');
  assert(dom.observers[0].disconnected,
    'the observer still watches the page after the client half is gone');
});

// --- the sidebar row follows the switch ---------------------------------------------

check('with the switch on, the sidebar row and its count are registered', () => {
  const settings = fakeConfigForms(['swarm-workflow'], true);
  const host = mount(definition, { settings });
  assert(entriesOf(host, 'sidebar.panellist', 'swarm-review').length === 1,
    'the client half registered no sidebar row for id "swarm-review"');
  assert(entriesOf(host, 'sidebar.panellist.trailing', 'swarm-review').length === 1,
    'the client half registered no trailing count for id "swarm-review"');
});

check('with the switch off, the sidebar row and its count are taken away, live', () => {
  const settings = fakeConfigForms(['swarm-workflow'], false);
  const host = mount(definition, { settings });
  assert(entriesOf(host, 'sidebar.panellist', 'swarm-review').length === 0,
    'the sidebar row is still registered with the switch off');
  assert(entriesOf(host, 'sidebar.panellist.trailing', 'swarm-review').length === 0,
    'the trailing count is still registered with the switch off');
  // The row was registered and then removed: the removal is what took it away.
  const registered = host.history.filter((entry) =>
    entry.options.name === 'sidebar.panellist' && entry.options.id === 'swarm-review');
  assert(registered.length === 1,
    'the client half registered the sidebar row ' + registered.length + ' times, expected 1');
});

check('turning the switch on again brings the sidebar row back, without a reload', () => {
  const settings = fakeConfigForms(['swarm-workflow'], false);
  const { dom, host } = mountWithRow({ settings });
  assert(entriesOf(host, 'sidebar.panellist', 'swarm-review').length === 0,
    'the sidebar row is still registered with the switch off');
  switcherOf(dom).props.onChange(true);
  assert(entriesOf(host, 'sidebar.panellist', 'swarm-review').length === 1,
    'the sidebar row did not come back when the switch was turned on');
  assert(entriesOf(host, 'sidebar.panellist.trailing', 'swarm-review').length === 1,
    'the trailing count did not come back when the switch was turned on');
});

check('the main page stays registered while the row is hidden', () => {
  const settings = fakeConfigForms(['swarm-workflow'], false);
  const host = mount(definition, { settings });
  assert(entriesOf(host, 'main', 'swarm-review').length === 1,
    'the main page for key "swarm-review" is not registered while the row is hidden');
});

await checkAsync('the page says that the row is hidden and offers the switch back', async () => {
  const settings = fakeConfigForms(['swarm-workflow'], false);
  const host = mount(definition, { settings });
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const node = renderInto(instance, page.component, props);
  const rendered = textsOf(node);
  assert(rendered.some((text) => text.includes('hidden from the sidebar')),
    'the page does not say that the row is hidden: ' + JSON.stringify(rendered));
  const action = byClass(node, 'dsh-swarm-review-settings-action');
  assert(action, 'the page offers no way to bring the row back: ' + JSON.stringify(rendered));
  action.props.onClick();
  assert(settings.writes.some((write) => write[0] === 'showReviewQueueInSidebar' && write[1] === true),
    'the action did not write the switch back: ' + JSON.stringify(settings.writes));
});

await checkAsync('a host without the settings service still loads the plugin, keeps the row and says the setting is unavailable', async () => {
  const { dom, host } = mountWithRow({});
  assert(entriesOf(host, 'sidebar.panellist', 'swarm-review').length === 1,
    'the sidebar row is not registered on a host without the settings service');
  const control = switcherOf(dom);
  assert(control.props.disabled === true,
    'the switcher is enabled on a host without the settings service');
  assert(typeof control.props.title === 'string' && control.props.title.includes('setting is unavailable'),
    'the switcher does not say that the setting is unavailable: ' + JSON.stringify(control.props.title));

  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const rendered = textsOf(renderInto(instance, page.component, props));
  assert(rendered.some((text) => text.includes('setting is unavailable')),
    'the page does not say that the setting is unavailable: ' + JSON.stringify(rendered));
});

// --- the two-pane page ---------------------------------------------------------------

await checkAsync('the review-queue page is the two-pane page of the Code review page', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'beta.json': reviewFile('beta', 'accepted', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const node = renderInto(instance, page.component, props);

  // The frame: the list column beside the detail column.
  const frame = styleOf(byClass(node, 'dsh-swarm-review'), 'the page frame');
  assert(frame.display === 'grid', 'the page frame is ' + JSON.stringify(frame.display) + ', expected grid');
  assert(frame.gridTemplateColumns === 'minmax(260px, 320px) minmax(0, 1fr)',
    'the page frame is ' + JSON.stringify(frame.gridTemplateColumns)
    + ', expected "minmax(260px, 320px) minmax(0, 1fr)"');
  assert(frame.height === '100%', 'the page frame is ' + JSON.stringify(frame.height) + ', expected 100%');
  assert(frame.minHeight === '0', 'the page frame is ' + JSON.stringify(frame.minHeight) + ', expected 0');
  assert(frame.color === 'var(--dsw-alias-label-primary)',
    'the page frame is ' + JSON.stringify(frame.color) + ', expected the label-primary token');
  assert(frame.fontSize === 'var(--dsh-content-font-size-secondary, 13px)',
    'the page frame is ' + JSON.stringify(frame.fontSize) + ', expected the content font size');
  assert(frame.lineHeight === '20px', 'the page frame is ' + JSON.stringify(frame.lineHeight) + ', expected 20px');

  // The list column: the title, the five segments, the rows.
  const title = styleOf(byClass(node, 'dsh-swarm-review-title'), 'the list title');
  assert(title.fontWeight === 600, 'the list title is ' + JSON.stringify(title.fontWeight) + ', expected 600');
  assert(title.fontSize === '15px', 'the list title is ' + JSON.stringify(title.fontSize) + ', expected 15px');
  const segments = allByClass(node, 'dsh-swarm-review-segment');
  assert(segments.length === 5,
    'the page rendered ' + segments.length + ' segments, expected 5');
  const segmentIds = segments.map((entry) => entry.props['data-segment']);
  for (const id of ['all', 'needs-review', 'in-review', 'changes-requested', 'accepted']) {
    assert(segmentIds.includes(id),
      'the switcher rendered the segments ' + JSON.stringify(segmentIds) + ', expected ' + id);
  }
  const items = allByClass(node, 'dsh-swarm-review-item');
  assert(items.length === 2,
    'the list rendered ' + items.length + ' items, expected the 2 the queue holds');

  // The detail column: the queue holds items, so the first one is selected
  // and the detail shows it -- the page never opens on an empty detail.
  const empty = byClass(node, 'dsh-swarm-review-empty-detail');
  assert(!empty,
    'the detail shows the empty state although the queue holds ' + items.length + ' items');
  const detailTitle = byClass(node, 'dsh-swarm-review-detail-title');
  assert(detailTitle, 'the detail shows no title although the queue holds items');
  assert(textsOf(detailTitle).includes('alpha title'),
    'the detail shows ' + JSON.stringify(textsOf(detailTitle)) + ', expected the first item of the queue');
});

await checkAsync('the detail of the selected item is drawn with the measured values', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'beta.json': reviewFile('beta', 'accepted', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  let node = renderInto(instance, page.component, props);

  // The user picks the first item: the detail shows it.
  const item = allByClass(node, 'dsh-swarm-review-item')[0];
  item.props.onClick();
  node = renderInto(instance, page.component, props);

  const header = styleOf(byClass(node, 'dsh-swarm-review-detail-header'), 'the detail header');
  assert(header.padding === '12px 20px 0',
    'the detail header is padded ' + JSON.stringify(header.padding) + ', expected "12px 20px 0"');
  assert(header.borderBottom === '0.5px solid var(--dsw-alias-border-l3)',
    'the detail header is ruled ' + JSON.stringify(header.borderBottom)
    + ', expected the l3 border');
  const bar = styleOf(byClass(node, 'dsh-swarm-review-detail-bar'), 'the detail bar');
  assert(bar.display === 'flex', 'the detail bar is ' + JSON.stringify(bar.display) + ', expected flex');
  assert(bar.flexWrap === 'wrap', 'the detail bar is ' + JSON.stringify(bar.flexWrap) + ', expected wrap');
  assert(bar.alignItems === 'center',
    'the detail bar is ' + JSON.stringify(bar.alignItems) + ', expected center');
  assert(bar.gap === '8px', 'the detail bar has the gap ' + JSON.stringify(bar.gap) + ', expected 8px');
  assert(bar.minHeight === '32px',
    'the detail bar is ' + JSON.stringify(bar.minHeight) + ' tall, expected 32px');
  const detailTitle = styleOf(byClass(node, 'dsh-swarm-review-detail-title'), 'the detail title');
  assert(detailTitle.fontSize === '20px',
    'the detail title is ' + JSON.stringify(detailTitle.fontSize) + ', expected 20px');
  assert(detailTitle.fontWeight === 600,
    'the detail title is ' + JSON.stringify(detailTitle.fontWeight) + ', expected 600');
  assert(detailTitle.margin === '8px 0 4px',
    'the detail title is margined ' + JSON.stringify(detailTitle.margin) + ', expected "8px 0 4px"');
  const detailMeta = styleOf(byClass(node, 'dsh-swarm-review-detail-meta'), 'the detail meta');
  assert(detailMeta.fontSize === '12px',
    'the detail meta is ' + JSON.stringify(detailMeta.fontSize) + ', expected 12px');
  assert(detailMeta.color === 'var(--dsw-alias-label-tertiary)',
    'the detail meta is ' + JSON.stringify(detailMeta.color) + ', expected the label-tertiary token');
  const body = styleOf(byClass(node, 'dsh-swarm-review-detail-body'), 'the detail body');
  assert(body.display === 'grid', 'the detail body is ' + JSON.stringify(body.display) + ', expected grid');
  assert(body.gridTemplateColumns === 'minmax(0, 1fr) minmax(280px, 340px)',
    'the detail body is ' + JSON.stringify(body.gridTemplateColumns)
    + ', expected "minmax(0, 1fr) minmax(280px, 340px)"');
  assert(body.gap === '24px', 'the detail body has the gap ' + JSON.stringify(body.gap) + ', expected 24px');
  assert(body.padding === '16px 20px 24px',
    'the detail body is padded ' + JSON.stringify(body.padding) + ', expected "16px 20px 24px"');
  const card = styleOf(byClass(node, 'dsh-swarm-review-status-card'), 'the status card');
  assert(card.border === '0.5px solid var(--dsw-alias-border-l3)',
    'the status card is ruled ' + JSON.stringify(card.border) + ', expected the l3 border');
  assert(card.borderRadius === 'var(--dsw-radius-md, 8px)',
    'the status card has the radius ' + JSON.stringify(card.borderRadius) + ', expected the md radius');
  const chip = styleOf(byClass(node, 'dsh-swarm-review-state-chip'), 'the state chip');
  assert(chip.padding === '2px 10px 2px 8px',
    'the state chip is padded ' + JSON.stringify(chip.padding) + ', expected "2px 10px 2px 8px"');
  assert(chip.borderRadius === '999px',
    'the state chip has the radius ' + JSON.stringify(chip.borderRadius) + ', expected 999px');
  const pill = styleOf(byClass(node, 'dsh-swarm-review-pill'), 'the label pill');
  assert(pill.padding === '0 8px', 'the pill is padded ' + JSON.stringify(pill.padding) + ', expected "0 8px"');
  assert(pill.border === '0.5px solid var(--dsw-alias-border-l2)',
    'the pill is ruled ' + JSON.stringify(pill.border) + ', expected the l2 border');
  assert(pill.borderRadius === '999px',
    'the pill has the radius ' + JSON.stringify(pill.borderRadius) + ', expected 999px');
  assert(pill.fontSize === '12px', 'the pill is ' + JSON.stringify(pill.fontSize) + ', expected 12px');

  // The claims of the item, and the status card beside them.
  const claims = allByClass(node, 'dsh-swarm-review-claim');
  assert(claims.length === 2, 'the detail rendered ' + claims.length + ' claims, expected 2');
  const rows = allByClass(node, 'dsh-swarm-review-status-row');
  assert(rows.length >= 5,
    'the status card rendered ' + rows.length + ' rows, expected the state, the claims, the findings, the time and the provenance');
});

await checkAsync('the segments filter the list, and the selected segment is marked', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'beta.json': reviewFile('beta', 'accepted', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  let node = renderInto(instance, page.component, props);

  const accepted = findAll(node, (entry) => entry.props && entry.props['data-segment'] === 'accepted');
  assert(accepted.length === 1, 'the page rendered ' + accepted.length + ' Accepted segments, expected 1');
  assert(accepted[0].props['aria-selected'] === 'false',
    'the Accepted segment is selected before it is picked');
  accepted[0].props.onClick();
  node = renderInto(instance, page.component, props);
  const items = allByClass(node, 'dsh-swarm-review-item');
  assert(items.length === 1, 'the Accepted segment rendered ' + items.length + ' items, expected 1');
  assert(items[0].props['data-swarm-review-id'] === 'beta',
    'the Accepted segment shows ' + JSON.stringify(items[0].props['data-swarm-review-id'])
    + ', expected beta');
  const selected = findAll(node, (entry) => entry.props && entry.props['data-segment'] === 'accepted');
  assert(selected[0].props['aria-selected'] === 'true',
    'the Accepted segment is not marked as selected after it was picked');
});

await checkAsync('the page carries exactly one scoped stylesheet, for the hover and the selected state', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const node = renderInto(instance, page.component, props);
  const styles = findAll(node, (entry) => entry.type === 'style');
  assert(styles.length === 1,
    'the page carries ' + styles.length + ' stylesheets, expected exactly 1');
  const css = textsOf(styles[0]).join('\n');
  assert(css.includes('.dsh-swarm-review-item:hover'),
    'the stylesheet carries no hover rule: ' + JSON.stringify(css));
  assert(css.includes('var(--dsw-alias-interactive-bg-hover)'),
    'the stylesheet carries no hover token: ' + JSON.stringify(css));
  assert(css.includes(".dsh-swarm-review-segment[aria-selected='true']"),
    'the stylesheet carries no rule for the selected segment: ' + JSON.stringify(css));
});

// --- the list column of the reference list -----------------------------------------

await checkAsync('the list column carries the header of the reference list', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'beta.json': reviewFile('beta', 'accepted', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const node = renderInto(instance, page.component, props);

  // The two icon buttons of the reference header -- one of them is gone.
  const refresh = byClass(node, 'dsh-swarm-review-refresh');
  assert(refresh, 'the header of the list column carries no refresh button');
  assert(refresh.props['aria-label'] === 'Read the queue again',
    'the refresh button is labelled ' + JSON.stringify(refresh.props['aria-label']));
  assert(String(refresh.props.title || '').indexOf('.agents/reviews') >= 0,
    'the refresh button does not say what it reads: ' + JSON.stringify(refresh.props.title));
  const refreshStyle = styleOf(refresh, 'the refresh button');
  assert(refreshStyle.width === '28px',
    'the refresh button is ' + JSON.stringify(refreshStyle.width) + ' wide, expected 28px');
  assert(refreshStyle.height === '28px',
    'the refresh button is ' + JSON.stringify(refreshStyle.height) + ' tall, expected 28px');
  // The gear control that used to sit beside the refresh button is removed: no
  // button of the page is a toggle any more, and the header carries one icon
  // button only.
  assert(byClass(node, 'dsh-swarm-review-attention') === null,
    'the header of the list column still carries the gear control');
  const toggles = findAll(node, (entry) => entry.type === 'button'
    && entry.props['aria-pressed'] !== undefined);
  assert(toggles.length === 0,
    'the page still carries ' + toggles.length + ' toggle button(s)');
  const labelled = findAll(node, (entry) => entry.type === 'button'
    && entry.props['aria-label'] === 'Only items with open findings');
  assert(labelled.length === 0,
    'the page still carries ' + labelled.length + ' control(s) labelled for the open findings');

  // The search field of the reference list.
  const search = byClass(node, 'dsh-swarm-review-search-input');
  assert(search, 'the list column carries no search field');
  assert(search.props['aria-label'] === 'Search the review queue',
    'the search field is labelled ' + JSON.stringify(search.props['aria-label']));
});

await checkAsync('the search field narrows the list', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'beta.json': reviewFile('beta', 'accepted', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  let node = renderInto(instance, page.component, props);
  assert(allByClass(node, 'dsh-swarm-review-item').length === 2,
    'the list does not hold the 2 items the queue holds');

  // The user types "beta" into the search field.
  byClass(node, 'dsh-swarm-review-search-input').props.onChange({ target: { value: 'beta' } });
  node = renderInto(instance, page.component, props);
  const rows = allByClass(node, 'dsh-swarm-review-item');
  assert(rows.length === 1, 'the search left ' + rows.length + ' items in the list, expected 1');
  assert(rows[0].props['data-swarm-review-id'] === 'beta',
    'the search kept ' + JSON.stringify(rows[0].props['data-swarm-review-id']) + ', expected beta');
});

await checkAsync('the list keeps every item: the open findings are marked, not filtered away', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'gamma.json': closedReviewFile('gamma', 'accepted', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const node = renderInto(instance, page.component, props);
  const rows = allByClass(node, 'dsh-swarm-review-item');
  assert(rows.length === 2,
    'the list holds ' + rows.length + ' items, expected the 2 the queue holds');
  // The item that still carries open findings is marked in the severity
  // colour -- it is not filtered away.
  const marked = rows.filter((row) => String((row.props.style || {}).boxShadow || '')
    .indexOf('inset 2px 0 0') === 0);
  assert(marked.length === 1,
    'the list marks ' + marked.length + ' items as carrying open findings, expected 1');
  assert(marked[0].props['data-swarm-review-id'] === 'alpha',
    'the marked item is ' + JSON.stringify(marked[0].props['data-swarm-review-id']) + ', expected alpha');
});

await checkAsync('the queue is highlighted: the first item is selected and the rows are marked', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'gamma.json': closedReviewFile('gamma', 'accepted', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const node = renderInto(instance, page.component, props);

  const rows = allByClass(node, 'dsh-swarm-review-item');
  assert(rows.length === 2, 'the list rendered ' + rows.length + ' items, expected 2');
  assert(rows[0].props['aria-current'] === 'true',
    'the first row is not the current one: ' + JSON.stringify(rows[0].props['aria-current']));
  assert(rows[1].props['aria-current'] === 'false',
    'the second row is the current one: ' + JSON.stringify(rows[1].props['aria-current']));

  // The row that carries open findings is marked in the severity colour: the
  // finding of the first item is material.
  const marked = styleOf(rows[0], 'the first row');
  assert(marked.boxShadow === 'inset 2px 0 0 var(--dsw-alias-state-business-primary)',
    'the first row is marked ' + JSON.stringify(marked.boxShadow) + ', expected the material colour');
  // The row without open findings carries no bar.
  const quiet = styleOf(rows[1], 'the second row');
  assert(!quiet.boxShadow,
    'the row without open findings is marked ' + JSON.stringify(quiet.boxShadow));

  // The state of every item is carried by a mark in the state colour.
  const glyph = styleOf(byClass(rows[0], 'dsh-swarm-review-item-glyph'), 'the state mark');
  assert(glyph.background === 'var(--dsw-alias-state-success-primary)',
    'the state mark is ' + JSON.stringify(glyph.background) + ', expected the success colour of needs-review');
  const doneGlyph = styleOf(byClass(rows[1], 'dsh-swarm-review-item-glyph'), 'the state mark of the second row');
  assert(doneGlyph.background === 'var(--dsw-alias-state-done-primary)',
    'the state mark of the second row is ' + JSON.stringify(doneGlyph.background)
    + ', expected the done colour of accepted');
});

await checkAsync('each tab carries the count of the items it would show', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'beta.json': reviewFile('beta', 'accepted', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const node = renderInto(instance, page.component, props);

  const counts = {};
  for (const tab of allByClass(node, 'dsh-swarm-review-segment')) {
    counts[tab.props['data-segment']] = textsOf(tab)[1];
  }
  assert(counts.all === '2', 'the All tab counts ' + JSON.stringify(counts.all) + ', expected 2');
  assert(counts['needs-review'] === '1',
    'the Needs review tab counts ' + JSON.stringify(counts['needs-review']) + ', expected 1');
  assert(counts.accepted === '1',
    'the Accepted tab counts ' + JSON.stringify(counts.accepted) + ', expected 1');
  assert(counts['in-review'] === '0',
    'the In review tab counts ' + JSON.stringify(counts['in-review']) + ', expected 0');
});

await checkAsync('the count at the end of the sidebar row is a badge', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'beta.json': reviewFile('beta', 'accepted', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  renderInto(instance, page.component, props);

  const trailing = entriesOf(host, 'sidebar.panellist.trailing', 'swarm-review')[0];
  assert(trailing, 'the plugin registered no count at the end of the sidebar row');
  const badge = renderInto(createInstance(), trailing.component, {});
  const badgeNode = byClass(badge, 'dsh-swarm-review-count');
  assert(badgeNode, 'the count at the end of the row is not a badge');
  const badgeStyle = styleOf(badgeNode, 'the badge');
  assert(String(badgeStyle.background || '').indexOf('state-business-primary') !== -1,
    'the badge is painted ' + JSON.stringify(badgeStyle.background) + ', expected the accent colour');
  assert(textsOf(badgeNode).includes('1'),
    'the badge counts ' + JSON.stringify(textsOf(badgeNode)) + ', expected the 1 item that is not accepted');
});

await checkAsync('the centred empty state shows when the queue holds nothing', async () => {
  const host = mountWithRemote(definition, fakeRemote({}));
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const node = renderInto(instance, page.component, props);

  const empty = styleOf(byClass(node, 'dsh-swarm-review-empty-detail'), 'the empty state');
  assert(empty.display === 'flex', 'the empty state is ' + JSON.stringify(empty.display) + ', expected flex');
  assert(empty.flexDirection === 'column',
    'the empty state is ' + JSON.stringify(empty.flexDirection) + ', expected column');
  assert(empty.alignItems === 'center',
    'the empty state is ' + JSON.stringify(empty.alignItems) + ', expected center');
  assert(empty.justifyContent === 'center',
    'the empty state is ' + JSON.stringify(empty.justifyContent) + ', expected center');
  assert(empty.padding === '32px 16px',
    'the empty state is padded ' + JSON.stringify(empty.padding) + ', expected "32px 16px"');
  assert(empty.textAlign === 'center',
    'the empty state is aligned ' + JSON.stringify(empty.textAlign) + ', expected center');
  const emptyTitle = styleOf(byClass(node, 'dsh-swarm-review-empty-title'), 'the empty title');
  assert(emptyTitle.fontWeight === 600,
    'the empty title is ' + JSON.stringify(emptyTitle.fontWeight) + ', expected 600');
  assert(emptyTitle.color === 'var(--dsw-alias-label-primary)',
    'the empty title is ' + JSON.stringify(emptyTitle.color) + ', expected the label-primary token');
  const emptyHint = styleOf(byClass(node, 'dsh-swarm-review-empty-hint'), 'the empty hint');
  assert(emptyHint.maxWidth === '420px',
    'the empty hint is ' + JSON.stringify(emptyHint.maxWidth) + ', expected 420px');
  assert(emptyHint.fontSize === '12px',
    'the empty hint is ' + JSON.stringify(emptyHint.fontSize) + ', expected 12px');
  assert(emptyHint.color === 'var(--dsw-alias-label-tertiary)',
    'the empty hint is ' + JSON.stringify(emptyHint.color) + ', expected the label-tertiary token');
  assert(textsOf(node).includes('Select a review item'),
    'the empty state does not name what to do: ' + JSON.stringify(textsOf(node)));
});

// --- the repository facts --------------------------------------------------------

await checkAsync('the row carries the repository facts of its item', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFileWithFacts('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const node = renderInto(instance, page.component, props);

  const facts = byClass(node, 'dsh-swarm-review-item-facts');
  assert(facts, 'the row carries no line for the repository facts');
  assert(textsOf(facts).includes('swarm-lab · feature/x → main'),
    'the row shows the facts ' + JSON.stringify(textsOf(facts))
    + ', expected "swarm-lab · feature/x → main"');
  assert(facts.props.title === 'D:/project/swarm-lab',
    'the facts line names the directory as ' + JSON.stringify(facts.props.title));
});

await checkAsync('the detail carries the repository card', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFileWithFacts('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const node = renderInto(instance, page.component, props);

  const card = byClass(node, 'dsh-swarm-review-repository-card');
  assert(card, 'the detail carries no repository card');
  const head = byClass(node, 'dsh-swarm-review-repository-head');
  assert(textsOf(head).includes('Repository'),
    'the repository card is headed ' + JSON.stringify(textsOf(head)));
  const rendered = textsOf(card).join('\n');
  for (const value of ['D:/project/swarm-lab', 'feature/x', 'main', '127047e', '9f2c1ab']) {
    assert(rendered.includes(value),
      'the repository card does not carry ' + JSON.stringify(value) + ': ' + JSON.stringify(rendered));
  }
  const labels = textsOf(card);
  assert(labels.includes('Feature branch'),
    'the repository card does not name the feature branch: ' + JSON.stringify(labels));
  assert(labels.includes('Upstream branch'),
    'the repository card does not name the upstream branch: ' + JSON.stringify(labels));
});

await checkAsync('an item that records no repository says so', async () => {
  const remote = fakeRemote({
    'alpha.json': bareReviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const node = renderInto(instance, page.component, props);

  const card = byClass(node, 'dsh-swarm-review-repository-card');
  assert(card, 'the detail carries no repository card');
  assert(textsOf(card).includes('This item records no repository.'),
    'the repository card shows ' + JSON.stringify(textsOf(card)));
  assert(byClass(node, 'dsh-swarm-review-item-facts') === null,
    'the row carries a facts line for an item that records no repository');
});

await checkAsync('the search field matches the branch of an item', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFileWithFacts('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'beta.json': bareReviewFile('beta', 'accepted', '2026-12-13T18:00:00+08:00'),
  });
  const host = mountWithRemote(definition, remote);
  const page = entriesOf(host, 'main', 'swarm-review')[0];
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  let node = renderInto(instance, page.component, props);
  assert(allByClass(node, 'dsh-swarm-review-item').length === 2,
    'the list does not hold the 2 items the queue holds');

  // The user searches for the branch, not for a word of the title.
  byClass(node, 'dsh-swarm-review-search-input').props.onChange({ target: { value: 'feature/x' } });
  node = renderInto(instance, page.component, props);
  const rows = allByClass(node, 'dsh-swarm-review-item');
  assert(rows.length === 1,
    'the search for the branch left ' + rows.length + ' items in the list, expected 1');
  assert(rows[0].props['data-swarm-review-id'] === 'alpha',
    'the search for the branch kept ' + JSON.stringify(rows[0].props['data-swarm-review-id'])
    + ', expected alpha');
});

console.log('SUITE CHECKS: ' + checks);
console.log(failures === 0 ? 'ALL CHECKS PASSED' : failures + ' CHECK(S) FAILED');
process.exit(failures === 0 ? 0 : 1);
