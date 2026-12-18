// What the client half registers, checked against a fake host.
//
// The client half is a browser module: it registers itself with
// window.__ModuleLoader__.load({ id, factory }) and, inside apply(ctx), with
// ctx.slots.inject / ctx.slots.register. This suite loads the real file in a
// fake host -- a fake window.__ModuleLoader__, a fake React and a fake ctx
// whose slot calls are captured -- and asserts:
//
//   1. a tool view keyed by the plugin's own wire tool name `swarm_task`
//      (the board tool), so a board call renders as a card in the transcript;
//   2. that the key is one of the bundle's own wire tool names;
//   3. a composer-dock entry with a non-empty, human-readable label;
//   4. that the dock cell renders the label and the board card renders the
//      text the tool returned;
//   5. that the board card renders from the owner props the host hands a tool
//      view, with no injected face -- `inject` is optional for this slot
//      (dsh-cordis-client-runner/lib/client.js:6805-6810 lists only `key` as a
//      register option; dsh-client-ui-renderer/lib/client.js:435-437 falls back
//      to empty injected props when an entry has none), so the view must not
//      depend on one.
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

// A React stand-in: the client half needs createElement, and the review-queue
// page needs the two hooks it uses. The shape returned here is enough to walk
// the tree the host would render.
function createElement(type, props, ...children) {
  return { type, props: props || {}, children };
}
const react = { createElement, instance: null, cursor: 0 };

// `useState`: the state lives in the component instance, so a re-render is
// "call the component again with the same instance", the way React
// re-renders it.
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

// `useEffect`: an effect runs after the render that scheduled it, and again
// only when its dependencies changed.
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

// One component instance: the hooks it keeps across renders.
function createInstance() {
  return { hooks: [], effects: [], pending: [] };
}

// Render a component into an instance and run the effects it scheduled.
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

// Load the client half in a fake browser: the module loader captures what the
// file registers with the host.
function loadClientHalf(path) {
  const definitions = [];
  const sandbox = {
    window: { __ModuleLoader__: { load(definition) { definitions.push(definition); } } },
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(path, 'utf8'), sandbox, { filename: path });
  assert(definitions.length === 1,
    'the client half must register exactly one module with the host, saw ' + definitions.length);
  return definitions[0];
}

// Materialize the module the way the host does (factory(require) -> exports),
// then let apply(ctx) run against a ctx whose slot calls are captured.
function captureRegistrations(definition, ctxExtras = {}) {
  const module = definition.factory((name) => {
    if (name === 'react') return react;
    throw new Error('the client half asked for an unexpected module: ' + name);
  });
  const injected = [];
  const registered = [];
  const ctx = {
    ...ctxExtras,
    slots: {
      inject(key, provider) { injected.push({ key, provider }); },
      register(options, component) {
        registered.push({ options, component });
        return { options, component };
      },
    },
  };
  module.apply(ctx);
  for (const entry of injected) entry.provider();
  return { injected, registered };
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

// A Remote face over a directory of item files. It records what the client
// half asked for, so a test can show that the queue was READ, not handed over.
function fakeRemote(files) {
  const names = Object.keys(files);
  return {
    workspaceFiles: {
      calls: [],
      list(sessionId, path, signal) {
        this.calls.push(['list', sessionId, path]);
        return Promise.resolve({
          ok: true,
          value: { path, entries: names.map((name) => ({ name, type: 'file' })) },
        });
      },
      read(sessionId, path, range, signal) {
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

// The sessions store the host hands a root-scope panel.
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

// Let the pending promises settle.
function tick() {
  return new Promise((resolve) => { setTimeout(resolve, 0); });
}

// A check that has to wait for the page's read.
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

const definition = loadClientHalf(clientPath);
const { injected, registered } = captureRegistrations(definition);

const toolview = registered.find((entry) => entry.options.name === 'tool.call.toolview');
const dock = registered.find((entry) =>
  entry.options.name === 'conversation.composer.dock' && entry.options.id === 'swarm-workflow');
const dockLabel = dock && (typeof dock.options.label === 'function'
  ? dock.options.label()
  : dock.options.label);

console.log('client half under test: ' + clientPath);

check('the client half registers itself with the host module loader', () => {
  assert(definition.id === 'dsh-swarm-workflow',
    'the module id is ' + JSON.stringify(definition.id));
});

check('the client half registers a tool view keyed by the wire tool name swarm_task', () => {
  assert(toolview, 'no registration into "tool.call.toolview"');
  assert(toolview.options.key === 'swarm_task',
    'the tool view is keyed ' + JSON.stringify(toolview.options.key) + ', expected "swarm_task"');
});

check('the tool view is a component', () => {
  assert(toolview, 'no registration into "tool.call.toolview"');
  assert(typeof toolview.component === 'function',
    'the tool view is ' + typeof toolview.component + ', expected a component');
});

check('the tool view declares no locale namespace', () => {
  assert(toolview, 'no registration into "tool.call.toolview"');
  assert(toolview.options.locale === undefined,
    'the plugin ships no locale face, so a locale namespace would make the renderer throw '
    + '(dsh-client-ui-renderer/lib/client.js:744)');
});

check('the tool view key is one of the bundle\'s own wire tool names', () => {
  const index = readFileSync(resolve(bundle, 'index.js'), 'utf8');
  const names = index.match(/SWARM_TOOL_NAMES\s*=\s*\[([^\]]*)\]/);
  assert(names, 'index.js does not export SWARM_TOOL_NAMES');
  const wire = Array.from(names[1].matchAll(/['"]([^'"]+)['"]/g), (match) => match[1]);
  assert(wire.length > 0, 'the wire tool names are [' + names[1].trim() + ']');
  assert(toolview, 'no registration into "tool.call.toolview"');
  assert(wire.includes(toolview.options.key),
    'the tool view is keyed ' + JSON.stringify(toolview.options.key)
    + ', which is not one of the bundle\'s own wire tool names [' + wire.join(', ') + ']');
});

check('the composer dock entry carries a non-empty label', () => {
  assert(dock, 'no registration into "conversation.composer.dock" for id "swarm-workflow"');
  assert(typeof dockLabel === 'string' && dockLabel.trim() !== '',
    'the dock label is ' + JSON.stringify(dock.options.label) + ', expected a non-empty string');
});

check('the composer dock cell renders its label', () => {
  assert(dock, 'no registration into "conversation.composer.dock" for id "swarm-workflow"');
  const rendered = textsOf(dock.component({}));
  assert(rendered.includes(dockLabel),
    'the dock cell rendered ' + JSON.stringify(rendered) + ', expected the label ' + JSON.stringify(dockLabel));
});

check('the board card renders the text the tool returned', () => {
  assert(toolview, 'no registration into "tool.call.toolview"');
  const rendered = textsOf(toolview.component({
    callId: 'call-1',
    toolName: 'swarm_task',
    phase: 'result',
    block: {
      kind: 'tool_result',
      content: [{ type: 'text', text: 'task-60 claimed by client-lane' }],
    },
  }));
  assert(rendered.includes('task-60 claimed by client-lane'),
    'the card rendered ' + JSON.stringify(rendered) + ', expected the tool output');
});

check('the board card renders the call arguments and the tool name', () => {
  assert(toolview, 'no registration into "tool.call.toolview"');
  const rendered = textsOf(toolview.component({
    callId: 'call-2',
    toolName: 'swarm_task',
    phase: 'start',
    block: { argsRaw: '{"action":"list"}' },
  }));
  assert(rendered.includes('{"action":"list"}'),
    'the card rendered ' + JSON.stringify(rendered) + ', expected the call arguments');
  assert(rendered.some((text) => text.includes('swarm_task')),
    'the card rendered ' + JSON.stringify(rendered) + ', expected the wire tool name');
});

check('the board card renders from the owner props alone (no injected face needed)', () => {
  assert(toolview, 'no registration into "tool.call.toolview"');
  // Exactly the owner props the host hands a tool view
  // (dsh-cordis-client-runner/lib/client.js:6811-6814) and nothing else: no
  // injected props, because this slot's `inject` is optional.
  const rendered = textsOf(toolview.component({
    callId: 'call-3',
    toolName: 'swarm_task',
    cwd: 'D:\\project',
    home: 'C:\\Users\\leroy',
    openFile: () => {},
    loadImage: () => {},
    inspect: () => {},
    useDisclosure: () => {},
    phase: 'result',
    block: {
      kind: 'tool_result',
      content: [{ type: 'text', text: 'task-60 completed' }],
    },
  }));
  assert(rendered.includes('task-60 completed'),
    'the card rendered ' + JSON.stringify(rendered) + ', expected the tool output');
  assert(rendered.some((text) => text.includes('swarm_task')),
    'the card rendered ' + JSON.stringify(rendered) + ', expected the wire tool name');
});

check('the client half registers a sidebar row with the id swarm-review', () => {
  const row = registered.find((entry) =>
    entry.options.name === 'sidebar.panellist' && entry.options.id === 'swarm-review');
  assert(row, 'no registration into "sidebar.panellist" for id "swarm-review"');
  assert(typeof row.component === 'function', 'the sidebar row is ' + typeof row.component);
  assert(row.options.order === 20,
    'the sidebar row sits at order ' + JSON.stringify(row.options.order) + ', expected 20');
  assert(row.options.label === 'Review queue',
    'the sidebar row is labelled ' + JSON.stringify(row.options.label) + ', expected "Review queue"');
});

check('the sidebar row shows the count of items that are not accepted', () => {
  const trailing = registered.find((entry) =>
    entry.options.name === 'sidebar.panellist.trailing' && entry.options.id === 'swarm-review');
  assert(trailing, 'no registration into "sidebar.panellist.trailing" for id "swarm-review"');
  assert(typeof trailing.component === 'function', 'the trailing cell is ' + typeof trailing.component);

  // The count is the queue the tool view wrote: two items, one of them
  // accepted, so one is still to review.
  const reviewToolview = registered.find((entry) =>
    entry.options.name === 'tool.call.toolview' && entry.options.key === 'swarm_review');
  assert(reviewToolview, 'no tool view keyed "swarm_review"');
  reviewToolview.component({
    callId: 'call-count',
    toolName: 'swarm_review',
    phase: 'result',
    block: {
      kind: 'tool_result',
      content: [{
        type: 'text',
        text: JSON.stringify({
          items: [
            JSON.parse(reviewFile('open-item', 'needs-review', '2026-12-13T18:00:00+08:00')),
            JSON.parse(reviewFile('done-item', 'accepted', '2026-12-13T18:00:00+08:00')),
          ],
        }),
      }],
    },
  });
  const instance = createInstance();
  const rendered = textsOf(renderInto(instance, trailing.component, {}));
  console.log('      rendered (row count): ' + JSON.stringify(rendered));
  assert(rendered.includes('1'),
    'the row count rendered ' + JSON.stringify(rendered)
    + ', expected the one item that is not accepted');
});

check('the client half registers a main page with the key swarm-review', () => {
  const page = registered.find((entry) =>
    entry.options.name === 'main' && entry.options.key === 'swarm-review');
  assert(page, 'no registration into "main" for key "swarm-review"');
  assert(typeof page.component === 'function', 'the main page is ' + typeof page.component);
});

await checkAsync('the review-queue page renders one segment per state and filters the rows by the chosen segment', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'beta.json': reviewFile('beta', 'accepted', '2026-12-13T18:00:00+08:00'),
  });
  const { registered: live } = captureRegistrations(definition, { remote });
  const page = live.find((entry) =>
    entry.options.name === 'main' && entry.options.key === 'swarm-review');
  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  let node = renderInto(instance, page.component, props);
  const rendered = textsOf(node);
  console.log('      rendered (All): ' + JSON.stringify(rendered));
  for (const label of ['All', 'Needs review', 'In review', 'Changes requested', 'Accepted']) {
    assert(rendered.includes(label),
      'the page rendered ' + JSON.stringify(rendered) + ', expected the segment ' + label);
  }
  assert(rendered.includes('alpha title'),
    'the page rendered ' + JSON.stringify(rendered) + ', expected the item alpha');
  assert(rendered.includes('beta title'),
    'the page rendered ' + JSON.stringify(rendered) + ', expected the item beta');

  // The Accepted segment: the item that is not accepted is gone.
  const accepted = findAll(node, (entry) => entry.props && entry.props['data-segment'] === 'accepted');
  assert(accepted.length === 1, 'the page rendered ' + accepted.length + ' Accepted segments, expected 1');
  accepted[0].props.onClick();
  node = renderInto(instance, page.component, props);
  const acceptedRendered = textsOf(node);
  console.log('      rendered (Accepted): ' + JSON.stringify(acceptedRendered));
  assert(acceptedRendered.includes('beta title'),
    'the Accepted segment rendered ' + JSON.stringify(acceptedRendered) + ', expected the item beta');
  assert(!acceptedRendered.includes('alpha title'),
    'the Accepted segment still shows the needs-review item: ' + JSON.stringify(acceptedRendered));

  // And the other way: the Needs review segment.
  const needs = findAll(node, (entry) => entry.props && entry.props['data-segment'] === 'needs-review');
  assert(needs.length === 1, 'the page rendered ' + needs.length + ' Needs review segments, expected 1');
  needs[0].props.onClick();
  node = renderInto(instance, page.component, props);
  const needsRendered = textsOf(node);
  console.log('      rendered (Needs review): ' + JSON.stringify(needsRendered));
  assert(needsRendered.includes('alpha title'),
    'the Needs review segment rendered ' + JSON.stringify(needsRendered) + ', expected the item alpha');
  assert(!needsRendered.includes('beta title'),
    'the Needs review segment still shows the accepted item: ' + JSON.stringify(needsRendered));
});

await checkAsync('the review-queue page reads .agents/reviews over the Remote face, and shows only what it read', async () => {
  const remote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
    'beta.json': reviewFile('beta', 'in-review', '2026-12-13T18:00:00+08:00'),
  });
  const { registered: live } = captureRegistrations(definition, { remote });
  const page = live.find((entry) =>
    entry.options.name === 'main' && entry.options.key === 'swarm-review');
  const props = { useSessions: fakeUseSessions('session-1') };
  const instance = createInstance();
  renderInto(instance, page.component, props);
  await tick();
  const rendered = textsOf(renderInto(instance, page.component, props));
  console.log('      rendered (live): ' + JSON.stringify(rendered));
  assert(rendered.includes('alpha title'),
    'the page rendered ' + JSON.stringify(rendered) + ', expected the item alpha');
  assert(rendered.includes('beta title'),
    'the page rendered ' + JSON.stringify(rendered) + ', expected the item beta');

  // The queue came from the workspace files: the directory was listed and
  // every item file was read.
  const calls = remote.workspaceFiles.calls;
  console.log('      remote calls: ' + JSON.stringify(calls));
  assert(calls.some((call) => call[0] === 'list' && call[2] === '.agents/reviews'),
    'the page did not list .agents/reviews: ' + JSON.stringify(calls));
  const reads = calls.filter((call) => call[0] === 'read');
  assert(reads.length === 2,
    'the page read ' + reads.length + ' item files, expected 2: ' + JSON.stringify(calls));
  assert(reads.some((call) => call[2] === '.agents/reviews/alpha.json')
    && reads.some((call) => call[2] === '.agents/reviews/beta.json'),
    'the page did not read the item files: ' + JSON.stringify(calls));

  // A workspace with one item file shows that one item, and no other.
  const oneRemote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
  });
  const { registered: single } = captureRegistrations(definition, { remote: oneRemote });
  const singlePage = single.find((entry) =>
    entry.options.name === 'main' && entry.options.key === 'swarm-review');
  const singleInstance = createInstance();
  renderInto(singleInstance, singlePage.component, props);
  await tick();
  const singleRendered = textsOf(renderInto(singleInstance, singlePage.component, props));
  console.log('      rendered (one item file): ' + JSON.stringify(singleRendered));
  assert(singleRendered.includes('alpha title'),
    'the page rendered ' + JSON.stringify(singleRendered) + ', expected the item alpha');
  assert(!singleRendered.includes('beta title'),
    'the page shows an item that is not in the queue: ' + JSON.stringify(singleRendered));
});

await checkAsync('the review-queue page falls back to the queue the review tool returned, and says it is not live', async () => {
  // No Remote face on this context at all.
  const { registered: offline } = captureRegistrations(definition);
  const toolview = offline.find((entry) =>
    entry.options.name === 'tool.call.toolview' && entry.options.key === 'swarm_review');
  const page = offline.find((entry) =>
    entry.options.name === 'main' && entry.options.key === 'swarm-review');
  assert(toolview, 'no tool view keyed "swarm_review"');
  assert(page, 'no main page keyed "swarm-review"');

  // The tool's result is what the fallback shows.
  const toolRendered = textsOf(toolview.component({
    callId: 'call-review',
    toolName: 'swarm_review',
    phase: 'result',
    block: {
      kind: 'tool_result',
      content: [{
        type: 'text',
        text: JSON.stringify({ items: [JSON.parse(reviewFile('gamma', 'needs-review', '2026-12-13T18:00:00+08:00'))] }),
      }],
    },
  }));
  console.log('      rendered (tool view): ' + JSON.stringify(toolRendered));

  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const rendered = textsOf(renderInto(instance, page.component, props));
  console.log('      rendered (fallback): ' + JSON.stringify(rendered));
  assert(rendered.includes('gamma title'),
    'the page rendered ' + JSON.stringify(rendered) + ', expected the queue the tool returned');
  assert(rendered.some((text) => text.includes('last known queue')),
    'the page does not name the fallback: ' + JSON.stringify(rendered));
  assert(rendered.some((text) => text.includes('not the live one')),
    'the page does not say that what it shows is not live: ' + JSON.stringify(rendered));
  assert(rendered.some((text) => text.includes('Captured') && text.includes('2026-12-13T18:00:00+08:00')),
    'the page does not say how fresh the queue it shows is: ' + JSON.stringify(rendered));
});

await checkAsync('the review-queue page recovers when the Remote face rejects, and says the live queue could not be read', async () => {
  // A workspace the host refuses: the list call rejects.
  const failing = {
    workspaceFiles: {
      calls: [],
      list(sessionId, path) {
        this.calls.push(['list', sessionId, path]);
        return Promise.reject(new Error('workspace access denied'));
      },
      read(sessionId, path) {
        this.calls.push(['read', sessionId, path]);
        return Promise.resolve({ ok: false, error: { code: 'workspace-file/not-found' } });
      },
    },
  };
  const { registered: broken } = captureRegistrations(definition, { remote: failing });
  const toolview = broken.find((entry) =>
    entry.options.name === 'tool.call.toolview' && entry.options.key === 'swarm_review');
  const page = broken.find((entry) =>
    entry.options.name === 'main' && entry.options.key === 'swarm-review');
  assert(toolview, 'no tool view keyed "swarm_review"');
  assert(page, 'no main page keyed "swarm-review"');

  // The queue the tool returned is what the page falls back to.
  toolview.component({
    callId: 'call-fail',
    toolName: 'swarm_review',
    phase: 'result',
    block: {
      kind: 'tool_result',
      content: [{
        type: 'text',
        text: JSON.stringify({ items: [JSON.parse(reviewFile('delta', 'needs-review', '2026-12-13T18:00:00+08:00'))] }),
      }],
    },
  });

  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  await tick();
  const rendered = textsOf(renderInto(instance, page.component, props));
  console.log('      rendered (rejected read): ' + JSON.stringify(rendered));
  assert(!rendered.some((text) => text.includes('reading .agents/reviews')),
    'the page is still loading after the read failed: ' + JSON.stringify(rendered));
  assert(rendered.some((text) => text.includes('The live queue could not be read:')),
    'the page does not say that the live queue could not be read: ' + JSON.stringify(rendered));
  assert(rendered.includes('delta title'),
    'the page did not fall back to the queue the tool returned: ' + JSON.stringify(rendered));
  assert(rendered.some((text) => text.includes('not the live one')),
    'the page does not say that what it shows is not live: ' + JSON.stringify(rendered));
});

await checkAsync('the review-queue page reads the queue when the Remote face arrives after it mounted', async () => {
  // The host injects the service; the client half asks for it.
  const services = [];
  const { registered: late } = captureRegistrations(definition, {
    inject: (names, callback) => { services.push({ names, callback }); },
  });
  const page = late.find((entry) =>
    entry.options.name === 'main' && entry.options.key === 'swarm-review');
  assert(page, 'no main page keyed "swarm-review"');
  // The services the client half needs: the Remote carrier, the namespace the
  // queue is read through, and the sessions service.
  const requested = services.flatMap((service) => service.names);
  for (const name of ['remote', 'remote.workspaceFiles', 'sessions']) {
    assert(requested.includes(name),
      'the client half asked for ' + JSON.stringify(requested) + ', expected ' + JSON.stringify(name));
  }
  const namespaceService = services.find((service) => service.names.includes('remote.workspaceFiles'));
  const carrierService = services.find((service) => service.names.includes('remote'));
  assert(namespaceService, 'the client half asked for no "remote.workspaceFiles" service');
  assert(carrierService, 'the client half asked for no "remote" service');

  const instance = createInstance();
  const props = { useSessions: fakeUseSessions('session-1') };
  renderInto(instance, page.component, props);
  await tick();
  const before = textsOf(renderInto(instance, page.component, props));
  console.log('      rendered (before the Remote arrives): ' + JSON.stringify(before));
  assert(before.some((text) => text.includes('not reachable')),
    'the page does not say that the Remote face is out of reach: ' + JSON.stringify(before));
  assert(!before.includes('alpha title'),
    'the page shows a live item before it could read one: ' + JSON.stringify(before));

  // The host hands the client half its Remote face, after the page mounted.
  // The host mounts the namespace as a service of its own name; the carrier
  // carries it as a property. Both are shapes the host uses.
  const namespaceRemote = fakeRemote({
    'alpha.json': reviewFile('alpha', 'needs-review', '2026-12-13T18:00:00+08:00'),
  });
  namespaceService.callback({ 'remote.workspaceFiles': namespaceRemote.workspaceFiles });

  renderInto(instance, page.component, props);
  await tick();
  await tick();
  const after = textsOf(renderInto(instance, page.component, props));
  console.log('      rendered (after the namespace arrives): ' + JSON.stringify(after));
  assert(after.includes('alpha title'),
    'the page did not read the queue after the namespace arrived: ' + JSON.stringify(after));
  assert(after.some((text) => text.startsWith('live · ')),
    'the page does not say that the queue it shows is live: ' + JSON.stringify(after));
  assert(namespaceRemote.workspaceFiles.calls.length > 0,
    'the page did not read through the namespace: ' + JSON.stringify(namespaceRemote.workspaceFiles.calls));

  // And the carrier shape: the namespace carried by the Remote carrier.
  const carriedRemote = fakeRemote({
    'beta.json': reviewFile('beta', 'in-review', '2026-12-13T18:00:00+08:00'),
  });
  carrierService.callback({ remote: carriedRemote });
  renderInto(instance, page.component, props);
  await tick();
  await tick();
  const carried = textsOf(renderInto(instance, page.component, props));
  console.log('      rendered (after the carrier arrives): ' + JSON.stringify(carried));
  assert(carried.includes('beta title'),
    'the page did not read the queue through the carried namespace: ' + JSON.stringify(carried));
});

console.log('SUITE CHECKS: ' + checks);
console.log(failures === 0 ? 'ALL CHECKS PASSED' : failures + ' CHECK(S) FAILED');
process.exit(failures === 0 ? 0 : 1);
