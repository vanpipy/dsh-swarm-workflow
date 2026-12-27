// The swarm workflow's client half.
//
// Everything this plugin shows a human goes through the host's slot API:
//   ctx.slots.inject(key, provider)  -> dsh-client-ui-renderer/lib/client.js:1368
//   ctx.slots.register(options, C)    -> dsh-client-ui-renderer/lib/client.js:1813
//
// Six registrations:
//
// 1. A tool view keyed by this plugin's own wire tool name `swarm_task` (the
//    board tool, index.js:1340). The host dispatches that keyed slot by the
//    wire tool name: dsh-client-ui-tool/lib/client.js:1965-1970 renders
//    `renderSlot("tool.call.toolview", owner, { entryKey: toolName, ... })`
//    and the renderer looks the entry up by `options.key`
//    (dsh-client-ui-renderer/lib/client.js:1179-1180). The host's own
//    contract for the slot: dsh-cordis-client-runner/lib/client.js:6801-6810
//    ("Register with `key: '<tool name>'`").
// 2. The composer-dock glyph, with a readable label.
// 3. A tool view keyed by the wire tool name `swarm_review` (the review-queue
//    tool): the queue the tool returned, with its state counts.
// 4. The review-queue panel: a `sidebar.panellist` row that opens the `main`
//    page it addresses, and the count at the end of that row. Both live
//    while the plugin's own setting says the row belongs in the sidebar.
// 5. The switch that shows the review queue in the sidebar: a control drawn
//    on its own row under the Components row of the plugin's own page in the
//    host's Plugins app, right under the switch that enables the plugin.
// 6. The `main` page: the queue beside the detail of the selected item, in
//    the style of the shipped "Code review" page.
//
// The board's live state is not read here. The view renders what the board
// tool call reported -- the call's arguments and the text the tool returned --
// which is the host's own result flattening
// (dsh-client-ui-tool/lib/client.js:193-199).
//
// The review queue IS read live: the page lists `.agents/reviews` and reads
// every item file over the Remote face, so it cannot drift from the files the
// review tool writes. A plugin client half that cannot reach the Remote face
// falls back to the queue the tool last returned, and says that what it
// shows is not live.

window.__ModuleLoader__.load({
  id: 'dsh-swarm-workflow',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const ACCENT = '#247bbf';
    const NODE = '#5aa9e6';
    // The dock cell's label. `label` is a documented register option of this
    // slot (dsh-cordis-client-runner/lib/client.js:2976-2981), but the dock
    // owner projects no label of its own -- the renderer reads only `id` and
    // `order` (dsh-client-ui-renderer/lib/client.js:1205-1211) -- so the text
    // is rendered inside the cell as well.
    const DOCK_LABEL = 'Swarm';

    // The review-queue panel. The sidebar row and the main page address each
    // other by this one id: a sidebar list id and a main slot key are the
    // same string ("Each list id addresses the matching main panel",
    // dsh-cordis-client-runner/src/client/slot-catalog.ts, `sidebar.panellist`).
    const REVIEW_PANEL_ID = 'swarm-review';
    // The queue is a directory of JSON files in the workspace, one per item.
    const REVIEW_DIR = '.agents/reviews';
    // The segments the switcher filters by. `stale` is a state of an item but
    // not a segment: such an item shows under `All` only.
    const REVIEW_SEGMENTS = [
      { id: 'all', label: 'All' },
      { id: 'needs-review', label: 'Needs review' },
      { id: 'in-review', label: 'In review' },
      { id: 'changes-requested', label: 'Changes requested' },
      { id: 'accepted', label: 'Accepted' },
    ];
    // The search field of the list column: what it searches, and what it
    // says when it is empty.
    const REVIEW_SEARCH_LABEL = 'Search the review queue';
    // The plugin's own page inside the Plugins app: the package name and the
    // row id the plugin's patch declares (`cordis.patch.yml`:
    // `id: swarm-workflow`). The host names the row of its Components list by
    // the Loader entry id when it has one and by the row id otherwise
    // (`data-plugin-row`, dsh-client-ui-plugin-manager/src/client/PluginManagerPage.tsx:16135),
    // so both of these name the row of this plugin.
    const PLUGIN_PACKAGE_NAME = 'dsh-swarm-workflow';
    const PLUGIN_ROW_ID = 'swarm-workflow';
    // The attribute the host puts on the row of its Components list, and the
    // attributes the control of this plugin and the row it stands on carry.
    const ROW_LIST_ATTRIBUTE = 'data-plugin-row';
    const ROW_SWITCH_ATTRIBUTE = 'data-swarm-review-row-switch';
    const ROW_PANEL_ATTRIBUTE = 'data-swarm-review-row-panel';
    // The one control the plugin owns: the switch that shows the review queue
    // row in the sidebar.
    const SWITCH_LABEL = 'Show the review queue in the sidebar';
    // What the switch's title says when the host gave this client half no
    // settings service: the switch cannot be used, and the row stays.
    const SWITCH_UNAVAILABLE_TITLE = 'The setting is unavailable: this host exposes no settings service, '
      + 'so the switch cannot be changed here.';
    // The field the host half exports under its own namespace. The client
    // half cannot import the host module -- the client bundle is pure -- so
    // the name is a literal here.
    const SETTINGS_FIELD = 'showReviewQueueInSidebar';
    // The namespaces the Host may serve the plugin's Config entry under: the
    // profile row's id, and the row's name. The Host decides which one it
    // serves, so the client half probes both instead of assuming one.
    const SETTINGS_NAMESPACES = [PLUGIN_ROW_ID, PLUGIN_PACKAGE_NAME];
    // What the section and the page say when the host gave this client half
    // no settings service: the switch cannot be used, and the row stays.
    const SETTINGS_UNAVAILABLE_NOTE = 'The setting is unavailable: this host exposes no settings service, '
      + 'so the switch cannot be changed here. The review queue row stays in the sidebar.';
    // What the page says when it shows the queue the review tool last
    // returned instead of the queue it read.
    const FALLBACK_NOTE = 'Showing the last known queue the review tool returned, not the live one.';
    // What the page says when no session workspace holds the queue.
    const NO_SESSION_NOTE = 'No session workspace holds ' + REVIEW_DIR + ', so the live queue could not be read.';
    // How an item is created: the review tool writes it, the page never does.
    const CREATE_NOTE = 'Use swarm_review_open in the Coordinator preset to create a policy and queue item under ' + REVIEW_DIR + '.';
    // What the page says when this client half cannot reach the Remote face.
    const NO_REMOTE_NOTE = 'The Remote face is not reachable from this client half, so the live queue could not be read.';

    // The client-side store of the queue: what the review tool last returned,
    // what the page last read live, and the read in flight. It lives in the
    // module because the tool view feeds it and the page reads it.
    // The client-side queue: the tool view writes what the review tool
    // returned, the page writes what it read from the workspace. `listeners`
    // carries the sidebar's count: the row is projected once, so the count
    // has to be told when the queue changed.
    const reviewStore = {
      toolQueue: null,
      liveQueue: null,
      read: null,
      // The Remote face, when the host gives this client half one. It may
      // arrive after the page mounted, so it lives here and the page reads
      // the queue again when it changes.
      remote: null,
      remoteEpoch: 0,
      // Why the Remote face is missing, when it is: the page says it, so a
      // broken wiring shows what broke instead of only that it broke.
      remoteProblem: '',
      // The sessions the page may read from, when the host gave this client
      // half the sessions service. It is a function: the session list grows
      // and changes while the page is open.
      sessionIds: null,
      listeners: [],
      // A Remote that arrives later has to reach the page: the epoch counts
      // the arrivals, and the page reads the queue again when it moves.
      setRemote(remote) {
        if (!remote || remote === reviewStore.remote) return;
        reviewStore.remote = remote;
        reviewStore.remoteEpoch += 1;
        reviewStore.notify();
      },
      subscribe(listener) {
        reviewStore.listeners.push(listener);
        return () => {
          reviewStore.listeners = reviewStore.listeners.filter((entry) => entry !== listener);
        };
      },
      notify() {
        for (const listener of reviewStore.listeners.slice()) {
          try {
            listener();
          } catch (error) {
            // A listener that throws must not take the queue with it
          }
        }
      },
    };

    // The settings face this plugin owns: one switch, read from and written
    // to the Host's own configuration form. The form is the only writer --
    // the client half never touches the profile itself.
    //
    // `serviceAvailable` says the host gave this client half the settings
    // service at all; `namespace` says which namespace it serves the
    // plugin's Config entry under. Without both, the switch cannot be used,
    // and the page says so instead of pretending.
    const settingsStore = {
      serviceAvailable: false,
      namespace: '',
      // The form of that namespace: the only writer of the switch.
      form: null,
      // The switch's value. It is on until the Host says otherwise.
      value: true,
      unsubscribe: null,
      watcher: null,
      listeners: [],
      subscribe(listener) {
        settingsStore.listeners.push(listener);
        return () => {
          settingsStore.listeners = settingsStore.listeners.filter((entry) => entry !== listener);
        };
      },
      notify() {
        for (const listener of settingsStore.listeners.slice()) {
          try {
            listener();
          } catch (error) {
            // A listener that throws must not take the switch with it
          }
        }
      },
    };

    // The sidebar row and the count at its end. Both live while the switch
    // is on: the switch takes them back when it goes off and puts them back
    // when it goes on again, without a reload.
    const sidebarState = {
      visible: false,
      rowDisposer: null,
      countDisposer: null,
    };

    // The sidebar row and the count at its end, in the sidebar or not. The
    // switch decides: `ctx.slots.register` returns a disposer that removes
    // the registration again (dsh-client-ui-renderer/lib/client.js: `_register`
    // wraps the core disposer in an idempotent one), so the row leaves the
    // sidebar and comes back without a reload.
    function syncSidebarRow(ctx) {
      const wanted = settingsStore.value !== false;
      if (wanted === sidebarState.visible) return;
      if (!wanted) {
        disposeSidebarRow();
        return;
      }
      sidebarState.visible = true;
      // The row's label is the plain title; the count of the items that are
      // not accepted belongs in the trailing cell the host provides for it.
      sidebarState.rowDisposer = ctx.slots.register({
        name: 'sidebar.panellist', id: REVIEW_PANEL_ID, order: 20,
        label: 'Review queue',
      }, SwarmReviewPanelIcon);
      sidebarState.countDisposer = ctx.slots.register({
        name: 'sidebar.panellist.trailing', id: REVIEW_PANEL_ID,
        label: 'Review queue',
      }, (props) => SwarmReviewPanelCount({ ...props, store: reviewStore }));
    }

    // The row and its count leave the sidebar. A host that hands back
    // something else than a disposer is left alone: there is nothing to call.
    function disposeSidebarRow() {
      const row = sidebarState.rowDisposer;
      const count = sidebarState.countDisposer;
      sidebarState.rowDisposer = null;
      sidebarState.countDisposer = null;
      sidebarState.visible = false;
      if (typeof row === 'function') {
        try {
          row();
        } catch (error) {
          // The host already took the row away.
        }
      }
      if (typeof count === 'function') {
        try {
          count();
        } catch (error) {
          // The host already took the count away.
        }
      }
    }

    // The settings service, when the host gave this client half one. It is
    // asked for dynamically, so a host without it still loads this client
    // half: the row stays in the sidebar and the page says that the setting
    // is unavailable.
    function configFormsFrom(scope) {
      const candidates = [];
      try {
        const found = scope && typeof scope.get === 'function'
          ? scope.get('configForms')
          : undefined;
        if (found) candidates.push(found);
      } catch (error) {
        // A scope without the registry answers nothing.
      }
      try {
        candidates.push(scope['configForms']);
      } catch (error) {
        // A scope that exposes the service only through the carrier.
      }
      try {
        const carrier = scope ? scope.configForms : undefined;
        if (carrier) candidates.push(carrier);
      } catch (error) {
        // A carrier whose services are not injected throws on the access.
      }
      for (const candidate of candidates) {
        if (candidate && typeof candidate.get === 'function') return candidate;
      }
      return null;
    }

    function SwarmGlyph() {
      return h('svg', {
        viewBox: '0 0 64 64', width: 48, height: 48,
        'aria-hidden': true,
        style: { display: 'block', pointerEvents: 'none' },
      },
        h('g', { stroke: ACCENT, strokeWidth: 3, fill: 'none' },
          h('path', { d: 'M32 32 L16 18 M32 32 L48 18 M32 32 L32 48' })),
        h('circle', { cx: 32, cy: 32, r: 8, fill: ACCENT }),
        h('circle', { cx: 16, cy: 18, r: 5, fill: NODE }),
        h('circle', { cx: 48, cy: 18, r: 5, fill: NODE }),
        h('circle', { cx: 32, cy: 48, r: 5, fill: NODE }));
    }

    // The dock cell: the glyph plus the label, because this slot's owner
    // renders no label of its own.
    function SwarmDockEntry() {
      return h('span', {
        className: 'dsh-swarm-dock',
        title: DOCK_LABEL,
        style: { display: 'inline-flex', alignItems: 'center', gap: '4px' },
      },
        h('span', { style: { display: 'inline-flex' } }, SwarmGlyph()),
        h('span', {
          className: 'dsh-swarm-dock-label',
          style: { fontSize: '11px', lineHeight: '1', color: ACCENT },
        }, DOCK_LABEL));
    }

    // The host's own result flattening (dsh-client-ui-tool/lib/client.js:193-199):
    // text blocks verbatim, other blocks as JSON, an error as `name: code`.
    function resultText(node) {
      if (!node || !Array.isArray(node.content)) return '';
      const parts = [];
      for (const block of node.content) {
        if (block && block.type === 'text') parts.push(block.text == null ? '' : String(block.text));
        else parts.push(JSON.stringify(block, null, 2));
      }
      if (parts.length === 0 && node.error !== void 0) {
        parts.push(node.error.name + ': ' + node.error.code);
      }
      return parts.join('\n');
    }

    // The call's own arguments: the settled call head, else the running one
    // (dsh-client-ui-tool/lib/client.js:311).
    function callArguments(block) {
      if (!block) return '';
      if (block.call && typeof block.call.argsRaw === 'string') return block.call.argsRaw;
      if (typeof block.argsRaw === 'string') return block.argsRaw;
      return '';
    }

    // The board card. The owner hands a tool view the call's phase and node
    // (dsh-cordis-client-runner/lib/client.js:6811-6814), so the card shows
    // what the board tool was asked and what it answered.
    function SwarmBoardCard(props) {
      const block = props && props.block ? props.block : null;
      const phase = props && props.phase
        ? props.phase
        : (block && block.kind ? 'result' : 'unknown');
      const argsRaw = callArguments(block);
      const output = resultText(block);
      const toolName = props && props.toolName ? props.toolName : 'swarm_task';
      return h('div', {
        className: 'dsh-swarm-board',
        'data-swarm-board': 'true',
        style: { display: 'flex', flexDirection: 'column', gap: '4px' },
      },
        h('div', {
          className: 'dsh-swarm-board-head',
          style: { display: 'flex', alignItems: 'baseline', gap: '8px' },
        },
          h('span', { style: { fontWeight: 600 } }, 'Swarm board'),
          h('span', { style: { opacity: 0.7 } }, toolName + ' · ' + phase)),
        argsRaw
          ? h('pre', {
            className: 'dsh-swarm-board-args',
            style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0 },
          }, argsRaw)
          : null,
        output
          ? h('pre', {
            className: 'dsh-swarm-board-output',
            style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0 },
          }, output)
          : h('div', { className: 'dsh-swarm-board-empty' },
            phase === 'result' ? '(the board returned nothing)' : '(running)'));
    }

    // The Remote namespace this page reads the queue through. The host
    // registers one service per Remote namespace, named `remote.<namespace>`
    // (dsh-api-gateway/src/client/index.ts: `remoteServiceKey`), so the page
    // asks for the `remote.workspaceFiles` service itself. A carrier hands a
    // namespace only to a client half that injects it
    // (dsh-client-ui-sidebar-files/src/client/index.ts: `export const inject
    // = [..., 'remote', 'remote.workspaceFiles']`), and a carrier read
    // without that inject throws instead of answering.
    function namespaceFrom(scope) {
      const candidates = [];
      try {
        // The registry lookup answers by service name, with no proxy in the
        // way.
        const found = scope && typeof scope.get === 'function'
          ? scope.get('remote.workspaceFiles')
          : undefined;
        if (found) candidates.push(found);
      } catch (error) {
        // A scope without the registry answers nothing.
      }
      try {
        candidates.push(scope['remote.workspaceFiles']);
      } catch (error) {
        // A scope that exposes the namespace only through the carrier.
      }
      try {
        const carrier = scope ? scope.remote : undefined;
        if (carrier) candidates.push(carrier.workspaceFiles);
      } catch (error) {
        // A carrier whose namespaces are not injected throws on the access.
      }
      for (const candidate of candidates) {
        if (candidate && typeof candidate.list === 'function') return candidate;
      }
      return null;
    }

    // The payload of a Remote answer. The face answers `{ ok, value }` or
    // `{ ok: false, error }`; a host that answers with the payload itself is
    // taken at its word.
    function remoteValue(result) {
      if (!result || typeof result !== 'object') return null;
      if (result.ok === true) {
        return result.value && typeof result.value === 'object' ? result.value : null;
      }
      if (result.ok === false) return null;
      return result;
    }

    // The failure of a Remote answer: the face answers `{ ok: false, error }`,
    // and the error carries the host's code (`workspace-file/not-found`).
    function remoteFailure(result) {
      if (!result || typeof result !== 'object') return null;
      if (result.ok !== false) return null;
      return result.error && typeof result.error === 'object' ? result.error : result;
    }

    // Why a Remote call failed, in one line.
    function failureText(failure) {
      if (!failure) return 'unknown error';
      if (typeof failure === 'string') return failure;
      const code = failure.code || failure.name || '';
      const message = failure.message || '';
      if (code && message) return code + ': ' + message;
      return message || code || 'unknown error';
    }

    // A path that is simply not there: the queue of that workspace does not
    // exist. It is not a failure of the read, so it is not reported as one.
    function isMissing(failure) {
      if (!failure) return false;
      const code = typeof failure === 'string'
        ? failure
        : String(failure.code || failure.name || '');
      return code.indexOf('not-found') !== -1 || code.indexOf('no-entry') !== -1;
    }

    // One queue item as the page and the tool view use it: the fields of the
    // item file's contract. A field the file does not carry is left empty
    // rather than guessed.
    function normalizeReviewItem(raw, fallbackId) {
      if (!raw || typeof raw !== 'object') return null;
      const id = typeof raw.id === 'string' && raw.id !== '' ? raw.id : (fallbackId || '');
      const title = typeof raw.title === 'string' && raw.title !== '' ? raw.title : id;
      const subject = raw.subject && typeof raw.subject === 'object' ? raw.subject : {};
      const provenance = raw.provenance && typeof raw.provenance === 'object' ? raw.provenance : {};
      const components = Array.isArray(subject.components) ? subject.components : [];
      const claims = Array.isArray(raw.evidence) ? raw.evidence.map(entry => ({
        id: entry.checkId + ' (' + entry.role + ')', verdict: entry.verdict, evidence: entry.evidence,
      })) : Array.isArray(raw.claims) ? raw.claims : [];
      const findings = Array.isArray(raw.findings) ? raw.findings : [];
      return {
        id,
        title,
        subjectPath: components.length ? 'r' + subject.revision + ' ' + subject.digest : typeof subject.path === 'string' ? subject.path : '',
        repoDir: components.length ? components[0].repo : typeof subject.repo === 'string' ? subject.repo : '',
        repoBranch: typeof subject.branch === 'string' ? subject.branch : '',
        repoUpstream: typeof subject.upstream === 'string' ? subject.upstream : '',
        repoBase: components.length ? components.map(c => c.id + ': ' + c.base).join(', ') : typeof subject.base === 'string' ? subject.base : '',
        repoHead: components.length ? components.map(c => c.id + ': ' + c.head).join(', ') : typeof subject.head === 'string' ? subject.head : '',
        state: typeof raw.state === 'string' ? raw.state : '',
        claims: claims.map((claim) => ({
          id: claim && typeof claim.id === 'string' ? claim.id : '',
          verdict: claim && typeof claim.verdict === 'string' ? claim.verdict : '',
          evidence: claim && typeof claim.evidence === 'string' ? claim.evidence : '',
        })),
        findings: findings.map((finding) => ({
          id: finding && typeof finding.id === 'string' ? finding.id : '',
          severity: finding && typeof finding.severity === 'string' ? finding.severity : '',
          summary: finding && typeof finding.summary === 'string' ? finding.summary : '',
          open: finding ? finding.open !== false : false,
        })),
        updatedAt: typeof provenance.updatedAt === 'string' ? provenance.updatedAt : '',
      };
    }

    // One item file, read as JSON. A file that is not JSON, or not an object,
    // is not an item: it is skipped and the rest of the queue still shows.
    function parseReviewItem(text, fallbackId) {
      if (typeof text !== 'string') return null;
      let raw;
      try {
        raw = JSON.parse(text);
      } catch (error) {
        return null;
      }
      return normalizeReviewItem(raw, fallbackId);
    }

    // The items of a tool result: the queue the `swarm_review` tool returned.
    function reviewItemsOf(payload) {
      if (!payload) return null;
      const raw = Array.isArray(payload.items) ? payload.items
        : Array.isArray(payload.queue) ? payload.queue
        : Array.isArray(payload.results) ? payload.results
        : null;
      if (!raw) return null;
      const items = [];
      for (const entry of raw) {
        const item = normalizeReviewItem(entry, '');
        if (item) items.push(item);
      }
      return items;
    }

    // The claims and findings of a `record` result: the item it wrote, or the
    // claims and findings the call carried.
    function reviewRecordOf(payload) {
      if (!payload) return null;
      const source = payload.item && typeof payload.item === 'object' ? payload.item : payload;
      const claims = Array.isArray(source.claims) ? source.claims : [];
      const findings = Array.isArray(source.findings) ? source.findings : [];
      return {
        id: typeof source.id === 'string' ? source.id : (typeof payload.id === 'string' ? payload.id : ''),
        state: typeof source.state === 'string' ? source.state : '',
        claims: claims.map((claim) => ({
          id: claim && typeof claim.id === 'string' ? claim.id : '',
          verdict: claim && typeof claim.verdict === 'string' ? claim.verdict : '',
          evidence: claim && typeof claim.evidence === 'string' ? claim.evidence : '',
        })),
        findings: findings.map((finding) => ({
          id: finding && typeof finding.id === 'string' ? finding.id : '',
          severity: finding && typeof finding.severity === 'string' ? finding.severity : '',
          summary: finding && typeof finding.summary === 'string' ? finding.summary : '',
          open: finding ? finding.open !== false : false,
        })),
        updatedAt: source.provenance && typeof source.provenance.updatedAt === 'string'
          ? source.provenance.updatedAt : '',
      };
    }

    // The sessions the page may read from. A `main` panel has no session of
    // its own, so the page picks one: the session the user is in first, then
    // the others.
    //
    // The shape of the sessions store is an ASSUMPTION, and the page degrades
    // to 'no-session' when it does not hold: `useSessions` is assumed to
    // answer `{ byId }` -- the sessions keyed by id -- and the session the
    // user is in is assumed to carry `retainedBy.mainView > 0`. The host's
    // own sessions service answers `sessions.list.getSnapshot()
    // .projectionsBySession` (dsh-client-ui-agent-team/src/client/mount.ts:
    // 78), which is a different shape, so that one is accepted as well.
    function sessionIdsOf(useSessions) {
      if (typeof useSessions !== 'function') return [];
      let snapshot;
      try {
        snapshot = useSessions((state) => state);
      } catch (error) {
        return [];
      }
      if (!snapshot || typeof snapshot !== 'object') return [];
      const byId = snapshot.byId && typeof snapshot.byId === 'object' ? snapshot.byId : null;
      if (byId) {
        const ids = Object.keys(byId);
        const current = ids.filter((id) => {
          const session = byId[id];
          return Boolean(session && session.retainedBy && session.retainedBy.mainView > 0);
        });
        return current.concat(ids.filter((id) => current.indexOf(id) === -1));
      }
      const projections = snapshot.projectionsBySession
        && typeof snapshot.projectionsBySession === 'object'
        ? snapshot.projectionsBySession : null;
      if (projections) return Object.keys(projections);
      return [];
    }

    // The sessions of the sessions service, in the order the page tries
    // them: the session the user is looking at first, then the others.
    //
    // The service is the host's own (dsh-api-session-controller): its list
    // snapshot holds the sessions by id, and its retain info names the
    // session the main view holds
    // (dsh-client-ui-agent-preset/src/client/index.ts:
    // `ctx.sessions.retainInfo(id).getSnapshot().retainedBy.mainView`).
    function sessionIdsFromService(sessions) {
      if (!sessions || !sessions.list || typeof sessions.list.getSnapshot !== 'function') return [];
      let snapshot = null;
      try {
        snapshot = sessions.list.getSnapshot();
      } catch (error) {
        return [];
      }
      if (!snapshot || typeof snapshot !== 'object') return [];
      const byId = snapshot.byId && typeof snapshot.byId === 'object' ? snapshot.byId : null;
      const projections = snapshot.projectionsBySession && typeof snapshot.projectionsBySession === 'object'
        ? snapshot.projectionsBySession : null;
      const ids = byId ? Object.keys(byId) : (projections ? Object.keys(projections) : []);
      const current = [];
      const others = [];
      for (const id of ids) {
        let held = false;
        try {
          if (sessions.retainInfo && typeof sessions.retainInfo === 'function') {
            const info = sessions.retainInfo(id);
            const retained = info && typeof info.getSnapshot === 'function' ? info.getSnapshot() : null;
            const counts = retained && retained.retainedBy ? retained.retainedBy : null;
            held = Boolean(counts && (counts.mainView || 0) > 0);
          }
        } catch (error) {
          held = false;
        }
        (held ? current : others).push(id);
      }
      return current.concat(others);
    }

    // The sessions the page reads the queue from: the sessions service when
    // the host gave this client half one, else the hook the page was handed.
    function pageSessionIds(store, useSessions) {
      if (store && typeof store.sessionIds === 'function') {
        const fromService = store.sessionIds();
        if (Array.isArray(fromService) && fromService.length > 0) return fromService;
      }
      return sessionIdsOf(useSessions);
    }

    // Why a read failed, in one line: the page says it when the live queue
    // could not be read.
    function errorText(error) {
      if (!error) return 'unknown error';
      if (typeof error === 'string') return error;
      const message = error.message || error.code || error.name;
      return typeof message === 'string' && message !== '' ? message : 'unknown error';
    }

    // What the page says when the live queue could not be read.
    function reasonNote(result) {
      if (result && result.status === 'no-remote') return NO_REMOTE_NOTE;
      if (result && result.status === 'no-session') return NO_SESSION_NOTE;
      if (result && result.status === 'no-queue') return 'No queue item was found in any session workspace.';
      const warnings = result && Array.isArray(result.warnings) ? result.warnings : [];
      const reason = warnings.length > 0 ? warnings.join('; ') : 'the workspace could not be read';
      return 'The live queue could not be read: ' + reason + '.';
    }

    // What the page says when the queue it read is only partly readable.
    function warningsNote(warnings) {
      if (!Array.isArray(warnings) || warnings.length === 0) return '';
      return 'Some sessions or items could not be read: ' + warnings.join('; ') + '.';
    }

    // Read the queue from the workspace over the Remote face: list the review
    // directory, then read every item file. The item files ARE the queue, so
    // the page never renders a queue it did not read.
    //
    // A call that rejects -- a workspace the host refuses, a transport error,
    // a path the sandbox denies -- is an outcome and not a crash: the read
    // keeps what it could read and says what it could not.
    async function readReviewQueue(remote, sessionIds, signal) {
      if (!remote || typeof remote.list !== 'function') {
        return { status: 'no-remote', items: [], warnings: [] };
      }
      if (!Array.isArray(sessionIds) || sessionIds.length === 0) {
        return { status: 'no-session', items: [], warnings: [] };
      }
      const warnings = [];
      for (const sessionId of sessionIds) {
        let result = null;
        try {
          result = await remote.list(sessionId, REVIEW_DIR, signal);
        } catch (error) {
          if (isMissing(error)) continue;
          warnings.push(sessionId + ': ' + errorText(error));
          continue;
        }
        const failure = remoteFailure(result);
        if (failure) {
          if (isMissing(failure)) continue;
          warnings.push(sessionId + ': ' + failureText(failure));
          continue;
        }
        const listing = remoteValue(result);
        if (!listing) continue;
        const entries = Array.isArray(listing.entries) ? listing.entries : [];
        const files = entries.filter((entry) => entry && typeof entry.name === 'string'
          && entry.name.endsWith('.json') && entry.type !== 'directory');
        if (files.length === 0) continue;
        const items = [];
        for (const entry of files) {
          let read = null;
          try {
            read = remoteValue(await remote.read(
              sessionId, REVIEW_DIR + '/' + entry.name, {}, signal));
          } catch (error) {
            if (isMissing(error)) continue;
            warnings.push(sessionId + '/' + entry.name + ': ' + errorText(error));
            continue;
          }
          if (!read) continue;
          const item = parseReviewItem(read.text, entry.name);
          if (item) items.push(item);
        }
        if (items.length > 0) return { status: 'live', sessionId, items, warnings };
        warnings.push(sessionId + ': no item file could be read');
      }
      if (warnings.length > 0) return { status: 'failed', items: [], warnings };
      return { status: 'no-queue', items: [], warnings };
    }

    // The queue the client knows: what the review tool last returned, and
    // what the page last read live.
    function knownQueue(store) {
      if (!store) return null;
      if (store.toolQueue) return store.toolQueue;
      if (store.liveQueue) return store.liveQueue;
      return null;
    }

    // The count the sidebar row shows: the items that are not accepted yet.
    function openReviewCount(store) {
      const queue = knownQueue(store);
      const items = queue && Array.isArray(queue.items) ? queue.items : [];
      return items.filter((item) => item.state !== 'accepted').length;
    }

    // The count the row's trailing cell shows. The host keeps a count out of
    // the label and gives the row a trailing slot for it
    // (dsh-cordis-client-runner/src/client/slot-catalog.ts,
    // `sidebar.panellist.trailing`), so the row's own label stays the plain
    // title.
    function reviewQueueCountText(store) {
      const open = openReviewCount(store);
      return open > 0 ? String(open) : '';
    }

    // When the queue was captured: the tool's own stamp, else the newest
    // item's.
    function capturedAtOf(payload, items) {
      if (payload && typeof payload.updatedAt === 'string' && payload.updatedAt !== '') return payload.updatedAt;
      let newest = '';
      for (const item of items || []) {
        if (item.updatedAt && item.updatedAt > newest) newest = item.updatedAt;
      }
      return newest;
    }

    // The state counts of a queue, in the order the states first appear.
    function stateCountsLine(items) {
      const counts = new Map();
      for (const item of items) counts.set(item.state, (counts.get(item.state) || 0) + 1);
      const parts = [];
      for (const [state, count] of counts) parts.push(state + ' ' + count);
      return parts.length === 0 ? 'the queue is empty' : parts.join(' · ') + ' · total ' + items.length;
    }

    // One queue row: what the item is, where it came from, and how far the
    // review has got.
    function ReviewQueueRow(item) {
      const met = item.claims.filter((claim) => claim.verdict === 'met').length;
      const open = item.findings.filter((finding) => finding.open);
      const severity = (name) => open.filter((finding) => finding.severity === name).length;
      return h('div', {
        className: 'dsh-swarm-review-row',
        'data-swarm-review-id': item.id,
        style: { display: 'flex', flexDirection: 'column', gap: '2px' },
      },
        h('div', { className: 'dsh-swarm-review-title', style: { fontWeight: 600 } }, item.title),
        h('div', { className: 'dsh-swarm-review-subject', style: { opacity: 0.7 } }, item.subjectPath),
        h('div', { className: 'dsh-swarm-review-state' }, item.state),
        h('div', { className: 'dsh-swarm-review-claims' }, met + ' of ' + item.claims.length + ' claims met'),
        h('div', { className: 'dsh-swarm-review-findings' },
          'open findings: blocking ' + severity('blocking')
          + ', material ' + severity('material')
          + ', non-blocking ' + severity('non-blocking')),
        h('div', { className: 'dsh-swarm-review-updated', style: { opacity: 0.7 } }, item.updatedAt));
    }

    // The page's own status line: where the rows below it come from.
    function reviewStatusLine(view) {
      if (view.status === 'loading') return 'reading ' + REVIEW_DIR;
      if (view.status === 'live') return 'live · ' + view.items.length + ' items · ' + view.sessionId;
      if (view.status === 'fallback') return 'last known queue · ' + view.items.length + ' items';
      if (view.status === 'no-queue') return 'no queue';
      return view.status;
    }

    // The switch's value in the form's snapshot. A field the Host has not
    // published yet, or a namespace that carries no value at all, leaves the
    // switch on: the switch is on by default.
    function readSwitchValue(form) {
      let snapshot = null;
      try {
        snapshot = form && typeof form.getSnapshot === 'function' ? form.getSnapshot() : null;
      } catch (error) {
        return true;
      }
      const value = snapshot && typeof snapshot.value === 'object' ? snapshot.value : null;
      if (!value || typeof value[SETTINGS_FIELD] !== 'boolean') return true;
      return value[SETTINGS_FIELD];
    }

    // The form of the namespace the Host actually serves. The Host serves one
    // of the candidates and answers the other `unavailable`, so the client
    // half asks both and takes the one that answered.
    function probeForm(configForms) {
      if (!configForms || typeof configForms.get !== 'function') return null;
      for (const namespace of SETTINGS_NAMESPACES) {
        let form = null;
        try {
          form = configForms.get(namespace);
        } catch (error) {
          continue;
        }
        if (!form || typeof form.getSnapshot !== 'function') continue;
        let snapshot = null;
        try {
          snapshot = form.getSnapshot();
        } catch (error) {
          continue;
        }
        if (snapshot && snapshot.status === 'unavailable') continue;
        return { namespace, form };
      }
      return null;
    }

    // Bind the switch to the form of the namespace the Host serves. The
    // form's snapshot is the truth: every change of it moves the switch.
    function bindSettings(namespace, form) {
      if (settingsStore.namespace === namespace && settingsStore.form === form) return;
      releaseForm();
      settingsStore.namespace = namespace || '';
      settingsStore.form = form || null;
      settingsStore.value = readSwitchValue(form);
      if (form && typeof form.subscribe === 'function') {
        settingsStore.unsubscribe = form.subscribe(() => {
          settingsStore.value = readSwitchValue(form);
          settingsStore.notify();
        });
      }
      settingsStore.notify();
    }

    // Let go of the form. The switch goes back to its default: the row is in
    // the sidebar again, and the page says the setting is unavailable.
    function releaseForm() {
      const unsubscribe = settingsStore.unsubscribe;
      settingsStore.unsubscribe = null;
      settingsStore.form = null;
      settingsStore.namespace = '';
      settingsStore.value = true;
      if (typeof unsubscribe === 'function') {
        try {
          unsubscribe();
        } catch (error) {
          // The host went away with the form.
        }
      }
    }

    function unbindSettings() {
      releaseForm();
      settingsStore.notify();
    }

    // Write the switch through the form. The form owns the revision fence,
    // the Host's validation and the recovery read; the client half only hands
    // it the field and the value.
    function writeSwitchValue(settings, next) {
      const form = settings ? settings.form : null;
      if (!form || typeof form.set !== 'function') return false;
      try {
        const result = form.set(SETTINGS_FIELD, next);
        if (result && typeof result.then === 'function') {
          // The write settles later: a refusal reloads the Host's own state,
          // and the form's snapshot moves the switch back.
          result.then(() => {}, () => {});
        }
        return true;
      } catch (error) {
        // The host refused the write outright.
        return false;
      }
    }

    // What the page says about the plugin's own switch: that the row is
    // hidden and how to bring it back, or that the host exposes no settings
    // service to change it.
    function settingsNoticeOf(settings) {
      if (!settings.serviceAvailable || !settings.form) {
        return { text: SETTINGS_UNAVAILABLE_NOTE, action: null };
      }
      if (settings.value === false) {
        return {
          text: 'The review queue row is hidden from the sidebar.',
          action: { label: SWITCH_LABEL, onClick: () => writeSwitchValue(settings, true) },
        };
      }
      return null;
    }

    // The host's own switcher. The primitives are a platform module of every
    // dynamic client bundle (`packages/client/web/src/platform.ts`,
    // `PLATFORM_MODULES`), so the client half asks the module table for the
    // control the Plugins app itself draws. A host that does not answer the
    // module still gets a switch: the local one below, drawn from the same
    // tokens (`dsh-client-ui-primitives/src/client/Switch.module.css`).
    const HostSwitch = (() => {
      try {
        const primitives = require('@deepseek-ai/dsh-client-ui-primitives/client');
        return primitives && typeof primitives.Switch === 'function' ? primitives.Switch : null;
      } catch (error) {
        // The module table does not answer the primitives on this host.
        return null;
      }
    })();

    // The switch on its own row under the Components row of the plugin's own
    // page, inside the Plugins app.
    //
    // The host draws that list itself, and a plugin has no slot on the line of
    // a component row. The row behind the row of the plugin is no slot either,
    // so the plugin draws that row itself: a list item right behind the row of
    // the host, carrying the name of the setting and the switch that changes
    // it. The item takes the class of the host's own row, so the padding of the
    // row and the hairline between the rows are the host's.
    //
    // The state of that row: the row of the host it follows, the item itself,
    // the control it holds, the React root that draws the control and the
    // observer that watches the list.
    const rowPanel = {
      panel: null,
      container: null,
      row: null,
      root: null,
      observer: null,
      scheduled: false,
    };

    // The plugin's own row in the Components list of the Plugins app. The
    // host names the row by the Loader entry id when it has one and by the
    // row id otherwise; a row that carries the module name in its own text is
    // the row of this plugin either way.
    function pluginRowOf(doc) {
      const rows = doc.querySelectorAll('[' + ROW_LIST_ATTRIBUTE + ']');
      for (const row of rows) {
        const id = row.getAttribute(ROW_LIST_ATTRIBUTE);
        if (id === PLUGIN_ROW_ID || id === PLUGIN_PACKAGE_NAME) return row;
      }
      for (const row of rows) {
        const text = row.textContent || '';
        if (text.indexOf(PLUGIN_PACKAGE_NAME) !== -1) return row;
      }
      return null;
    }

    // The element children of a node. The host's list holds rows, and the
    // text between two of them is not a row.
    function elementChildrenOf(node) {
      const out = [];
      for (const child of node.childNodes) {
        if (child && child.tagName !== undefined) out.push(child);
      }
      return out;
    }

    // The row of the plugin follows the row of the host directly.
    function followsRow(panel, row) {
      const siblings = elementChildrenOf(panel.parentNode);
      const index = siblings.indexOf(panel);
      return index !== -1 && siblings[index - 1] === row;
    }

    // A list item in a list, a block in anything else.
    function listItemTagOf(parent) {
      const tag = parent && typeof parent.tagName === 'string' ? parent.tagName.toUpperCase() : '';
      return tag === 'UL' || tag === 'OL' ? 'li' : 'div';
    }

    // The class of an element of the host, when it has one.
    function classNameOf(node) {
      return node && typeof node.className === 'string' ? node.className : '';
    }

    // The parts of the row of the host: the line of the row, the icon at its
    // start, the column of its text, and the class of its title. The row of
    // the switch takes these, so its layout is the layout of the host's own
    // rows and stays that way when the host changes them.
    function hostRowParts(row) {
      const line = elementChildrenOf(row)[0] || null;
      if (!line) return null;
      const parts = elementChildrenOf(line);
      const main = parts.find((child) => child.tagName === 'DIV') || null;
      const icon = parts.find((child) => child.tagName === 'SPAN') || null;
      return { line, main, icon, titleClass: titleClassOf(main) };
    }

    // The class of the title of the row of the host. The title is a span, or a
    // button that opens the page of the row and carries the title inside.
    function titleClassOf(main) {
      const first = main ? elementChildrenOf(main)[0] : null;
      if (!first) return '';
      if (first.tagName === 'BUTTON') return classNameOf(elementChildrenOf(first)[0] || null);
      return classNameOf(first);
    }

    // A copy of an element of the host, without its children.
    function copyOf(doc, node) {
      if (!node) return null;
      if (typeof node.cloneNode === 'function') {
        const copy = node.cloneNode(false);
        if (copy && copy.tagName) return copy;
      }
      const copy = doc.createElement(node.tagName.toLowerCase());
      const className = classNameOf(node);
      if (className !== '') copy.className = className;
      return copy;
    }

    // A copy of an element of the host, with its children: the artwork of the
    // icon of the row.
    function copyWithChildren(node) {
      if (!node || typeof node.cloneNode !== 'function') return null;
      const copy = node.cloneNode(true);
      return copy && copy.tagName ? copy : null;
    }

    // The line of the row of the switch: the line of the host, so the parts of
    // the row sit where the host puts them. A host that draws no line of its
    // own gets a plain line.
    function rowLineFor(doc, parts) {
      const line = copyOf(doc, parts ? parts.line : null);
      if (line) return line;
      const plain = doc.createElement('div');
      plain.style.display = 'flex';
      plain.style.alignItems = 'center';
      plain.style.gap = '16px';
      plain.style.minWidth = '0';
      return plain;
    }

    // The column of the text of the row of the switch: the column of the host.
    function rowMainFor(doc, parts) {
      const main = copyOf(doc, parts ? parts.main : null);
      if (main) return main;
      const plain = doc.createElement('div');
      plain.style.display = 'flex';
      plain.style.flex = '1';
      plain.style.flexDirection = 'column';
      plain.style.gap = '2px';
      plain.style.minWidth = '0';
      return plain;
    }

    // The title of the row of the switch: the class of the title of the host,
    // so the text of the row reads like the text of the host's rows.
    function rowTitleFor(doc, parts) {
      const title = doc.createElement('span');
      const className = parts ? parts.titleClass : '';
      if (className !== '') {
        title.className = className;
      } else {
        title.style.fontSize = '13.5px';
        title.style.lineHeight = '20px';
        title.style.fontWeight = '500';
        title.style.color = 'var(--dsw-alias-label-primary)';
      }
      title.textContent = SWITCH_LABEL;
      return title;
    }

    // The control itself: the host's own switcher when the host serves its
    // primitives, the local capsule otherwise.
    function RowSwitchControl(props) {
      const settings = props.settings || settingsStore;
      const [, setTick] = React.useState(0);
      React.useEffect(() => settings.subscribe(() => setTick((tick) => tick + 1)), [settings]);
      const available = settings.serviceAvailable && settings.form !== null;
      const SwitchControl = HostSwitch || LocalSwitch;
      return h(SwitchControl, {
        checked: settings.value !== false,
        label: SWITCH_LABEL,
        disabled: !available,
        title: available ? undefined : SWITCH_UNAVAILABLE_TITLE,
        onChange: (next) => { writeSwitchValue(settings, next); },
      });
    }

    // The React root the control is drawn in. The React DOM root API is a
    // platform module of every dynamic client bundle
    // (`packages/client/web/src/platform.ts`, `PLATFORM_MODULES`), so the
    // client half asks the module table for it.
    function createRowRoot(container) {
      try {
        const reactDom = require('react-dom/client');
        if (!reactDom || typeof reactDom.createRoot !== 'function') return null;
        return reactDom.createRoot(container);
      } catch (error) {
        // The module table does not answer the React DOM root API on this
        // host: the row keeps the switch of the host alone.
        return null;
      }
    }

    // Draw the row with the control behind the row of the plugin.
    function attachRowPanel(settings) {
      const doc = typeof document === 'undefined' ? null : document;
      if (!doc) return false;
      const row = pluginRowOf(doc);
      if (!row || !row.parentNode) return false;
      const parent = row.parentNode;
      // The row is already in place and still holds the control: nothing to do.
      const known = rowPanel.panel;
      if (known && known.isConnected && known.parentNode === parent
        && rowPanel.container && rowPanel.container.parentNode
        && followsRow(known, row)) return true;
      // The host redrew the list: the row goes back in behind the row of the
      // plugin.
      removeRowPanel();
      const panel = doc.createElement(listItemTagOf(parent));
      panel.setAttribute(ROW_PANEL_ATTRIBUTE, 'true');
      // The row of the host: the same padding, the same hairline.
      const rowClass = classNameOf(row);
      if (rowClass !== '') panel.className = rowClass;
      // The line of the row of the host, its icon, its column of text and the
      // class of its title: the row of the switch is built from them, so the
      // two rows read as one list.
      const parts = hostRowParts(row);
      const line = rowLineFor(doc, parts);
      const main = rowMainFor(doc, parts);
      main.appendChild(rowTitleFor(doc, parts));
      const container = doc.createElement('span');
      container.setAttribute(ROW_SWITCH_ATTRIBUTE, 'true');
      container.style.display = 'inline-flex';
      container.style.alignItems = 'center';
      const icon = parts ? copyWithChildren(parts.icon) : null;
      if (icon) line.appendChild(icon);
      line.appendChild(main);
      line.appendChild(container);
      panel.appendChild(line);
      parent.insertBefore(panel, row.nextSibling);
      const root = createRowRoot(container);
      if (!root) {
        parent.removeChild(panel);
        return false;
      }
      rowPanel.panel = panel;
      rowPanel.container = container;
      rowPanel.row = row;
      rowPanel.root = root;
      root.render(h(RowSwitchControl, { settings }));
      return true;
    }

    // The row leaves the list: the root goes with it.
    function removeRowPanel() {
      const root = rowPanel.root;
      const panel = rowPanel.panel;
      rowPanel.root = null;
      rowPanel.panel = null;
      rowPanel.container = null;
      rowPanel.row = null;
      if (root) {
        try {
          root.unmount();
        } catch (error) {
          // The root is already gone.
        }
      }
      if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    }

    // Keep the row in the list while the host redraws it: the Plugins app
    // redraws the Components section whenever its state changes, and a redraw
    // takes the row with it.
    function watchPluginPanel(settings) {
      attachRowPanel(settings);
      if (rowPanel.observer || typeof MutationObserver === 'undefined'
        || typeof document === 'undefined' || !document.body) return;
      const observer = new MutationObserver(() => { scheduleRowPanel(settings); });
      observer.observe(document.body, { childList: true, subtree: true });
      rowPanel.observer = observer;
    }

    // One check at a time: the observer fires on every change of the page, and
    // the page changes on every token of a running conversation.
    function scheduleRowPanel(settings) {
      if (rowPanel.scheduled) return;
      rowPanel.scheduled = true;
      const check = () => {
        rowPanel.scheduled = false;
        attachRowPanel(settings);
      };
      if (typeof setTimeout === 'function') setTimeout(check, 200);
      else check();
    }

    // The row leaves the list with the client half.
    function disposeRowPanel() {
      if (rowPanel.observer) {
        try {
          rowPanel.observer.disconnect();
        } catch (error) {
          // The observer is already gone.
        }
        rowPanel.observer = null;
      }
      removeRowPanel();
    }

    // The switch a host without the host's primitives gets: the same capsule,
    // from the same tokens, drawn here.
    function LocalSwitch(props) {
      const checked = Boolean(props.checked);
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': checked,
        'aria-label': props.label,
        disabled: Boolean(props.disabled),
        title: props.title,
        onClick: () => { props.onChange(!checked); },
        style: {
          boxSizing: 'border-box',
          flex: '0 0 auto',
          width: '36px',
          height: '20px',
          padding: '2px',
          border: 0,
          borderRadius: '999px',
          background: checked
            ? 'var(--dsw-alias-brand-primary)'
            : 'var(--dsw-alias-border-l3)',
          cursor: props.disabled ? 'default' : 'pointer',
          opacity: props.disabled ? '0.5' : '1',
        },
      }, h('span', {
        style: {
          display: 'block',
          width: '16px',
          height: '16px',
          borderRadius: '50%',
          background: checked
            ? 'var(--dsw-alias-label-primary-foreground)'
            : 'var(--dsw-alias-switch-thumb)',
          transform: checked ? 'translateX(16px)' : 'none',
          transition: 'transform 120ms ease',
        },
      }));
    }

    // The page's own stylesheet. The page is drawn with inline styles, and an
    // inline style cannot express a pseudo-class: the row's hover, the
    // selected segment and the focus ring need this one scoped stylesheet
    // (the reference: ReviewPage.module.css `.tab[aria-selected='true']`,
    // `.item:hover`).
    const REVIEW_PAGE_CSS = [
      '.dsh-swarm-review-segment[aria-selected=\'true\'] {',
      '  border-bottom-color: var(--dsw-alias-label-primary);',
      '  color: var(--dsw-alias-label-primary);',
      '  font-weight: 600;',
      '}',
      '.dsh-swarm-review-item:hover {',
      '  background: var(--dsw-alias-interactive-bg-hover);',
      '}',
      '.dsh-swarm-review-item[aria-current=\'true\'] {',
      '  background: var(--dsw-alias-interactive-bg-active);',
      '}',
      '.dsh-swarm-review-item:focus-visible {',
      '  outline: 2px solid var(--dsw-alias-state-business-primary);',
      '  outline-offset: 1px;',
      '}',
      '.dsh-swarm-review-icon:hover {',
      '  background: var(--dsw-alias-interactive-bg-hover);',
      '  color: var(--dsw-alias-label-primary);',
      '}',
      '.dsh-swarm-review-icon:focus-visible {',
      '  outline: 2px solid var(--dsw-alias-state-business-primary);',
      '  outline-offset: 1px;',
      '}',
      '.dsh-swarm-review-refresh:hover {',
      '  background: var(--dsw-alias-interactive-bg-hover);',
      '  color: var(--dsw-alias-label-primary);',
      '}',
      '.dsh-swarm-review-refresh:focus-visible {',
      '  outline: 2px solid var(--dsw-alias-state-business-primary);',
      '  outline-offset: 1px;',
      '}',
    ].join('\n');

    // The page's frame: the list column beside the detail of the selected
    // item. The measured values are the ones of the shipped "Code review"
    // page (dsh-experimental-client-ui-forge/src/client/review-page/
    // ReviewPage.module.css).
    const REVIEW_PAGE_STYLE = {
      display: 'grid',
      gridTemplateColumns: 'minmax(260px, 320px) minmax(0, 1fr)',
      height: '100%',
      minHeight: '0',
      color: 'var(--dsw-alias-label-primary)',
      fontSize: 'var(--dsh-content-font-size-secondary, 13px)',
      lineHeight: '20px',
    };
    const REVIEW_LIST_STYLE = {
      display: 'flex',
      flexDirection: 'column',
      minWidth: '0',
      minHeight: '0',
      borderRight: '0.5px solid var(--dsw-alias-border-l3)',
    };
    const REVIEW_LIST_HEADER_STYLE = {
      display: 'flex',
      alignItems: 'flex-start',
      gap: '8px',
      padding: '14px 12px 8px 16px',
    };
    // The title and the state of the read, stacked in the left of the
    // header row.
    const REVIEW_LIST_TITLE_BLOCK_STYLE = {
      display: 'flex',
      flexDirection: 'column',
      gap: '2px',
      flex: '1',
      minWidth: '0',
    };
    const REVIEW_LIST_TITLE_STYLE = {
      margin: '0',
      fontSize: '15px',
      fontWeight: 600,
      lineHeight: '22px',
    };
    const REVIEW_STATUS_STYLE = {
      color: 'var(--dsw-alias-label-tertiary)',
      fontSize: '12px',
      fontVariantNumeric: 'tabular-nums',
    };
    // The search field of the reference list column
    // (dsh-experimental-client-ui-forge/src/client/review-page/
    // ReviewList.module.css `.search`): a rounded field with a magnifier in
    // it, under the header row.
    const REVIEW_SEARCH_STYLE = {
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
      boxSizing: 'border-box',
      height: '32px',
      margin: '0 12px 8px',
      padding: '0 10px',
      border: '0.5px solid var(--dsw-alias-border-l2)',
      borderRadius: 'var(--dsw-radius-sm)',
      color: 'var(--dsw-alias-label-tertiary)',
    };
    const REVIEW_SEARCH_INPUT_STYLE = {
      flex: '1',
      minWidth: '0',
      padding: '0',
      border: '0',
      outline: 'none',
      background: 'transparent',
      color: 'var(--dsw-alias-label-primary)',
      font: 'inherit',
      fontSize: '13px',
    };
    // The tab row of the reference detail header (ReviewPage.module.css
    // `.tabRow`, `.tabs` and `.tab`): underline tabs. The list column is
    // narrow, so the row wraps instead of scrolling: every switch stays in
    // sight.
    const REVIEW_SEGMENTS_STYLE = {
      display: 'flex',
      gap: '4px',
      marginTop: '8px',
      padding: '0 12px',
      minWidth: '0',
      flexWrap: 'wrap',
    };
    const REVIEW_SEGMENT_STYLE = {
      display: 'inline-flex',
      gap: '6px',
      alignItems: 'center',
      flex: 'none',
      padding: '8px 10px',
      border: '0',
      borderBottom: '2px solid transparent',
      background: 'transparent',
      color: 'var(--dsw-alias-label-secondary)',
      font: 'inherit',
      whiteSpace: 'nowrap',
      cursor: 'pointer',
    };
    // The count on a tab: how many items that tab holds.
    const REVIEW_TAB_COUNT_STYLE = {
      minWidth: '16px',
      padding: '0 5px',
      borderRadius: '999px',
      background: 'var(--dsw-alias-card-fill)',
      color: 'var(--dsw-alias-label-tertiary)',
      fontSize: '11px',
      lineHeight: '16px',
      textAlign: 'center',
      fontVariantNumeric: 'tabular-nums',
    };
    const REVIEW_LIST_BODY_STYLE = {
      flex: '1',
      minHeight: '0',
      padding: '0 8px 12px',
      overflowY: 'auto',
    };
    // One row of the list: the reference row (ReviewList.module.css
    // `.item`) -- the glyph, the title, and the facts beside it.
    const REVIEW_ITEM_STYLE = {
      display: 'flex',
      alignItems: 'flex-start',
      gap: '8px',
      width: '100%',
      padding: '8px',
      border: '0',
      borderRadius: 'var(--dsw-radius-sm)',
      background: 'transparent',
      color: 'inherit',
      font: 'inherit',
      lineHeight: '20px',
      textAlign: 'left',
      cursor: 'pointer',
    };
    // The dot in the state colour: the mark of the row.
    const REVIEW_ITEM_GLYPH_STYLE = {
      flex: 'none',
      width: '8px',
      height: '8px',
      marginTop: '6px',
      borderRadius: '50%',
      background: 'var(--dsw-alias-label-tertiary)',
    };
    const REVIEW_ITEM_TEXT_STYLE = {
      display: 'flex',
      flexDirection: 'column',
      gap: '2px',
      flex: '1',
      minWidth: '0',
    };
    const REVIEW_ITEM_TITLE_STYLE = {
      fontWeight: 600,
      overflowWrap: 'anywhere',
      display: '-webkit-box',
      WebkitLineClamp: '2',
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden',
    };
    const REVIEW_ITEM_META_STYLE = {
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '8px',
      minWidth: '0',
      color: 'var(--dsw-alias-label-tertiary)',
      fontSize: '12px',
    };
    // The repository facts under the title of a row: the repository, the
    // branch, and the branch it is based on.
    const REVIEW_ITEM_FACTS_STYLE = {
      minWidth: '0',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      color: 'var(--dsw-alias-label-secondary)',
      fontSize: '12px',
      lineHeight: '18px',
    };
    const REVIEW_DETAIL_STYLE = {
      display: 'flex',
      flexDirection: 'column',
      minWidth: '0',
      minHeight: '0',
    };
    const REVIEW_DETAIL_INNER_STYLE = {
      display: 'flex',
      flexDirection: 'column',
      flex: '1',
      minHeight: '0',
    };
    const REVIEW_DETAIL_HEADER_STYLE = {
      padding: '12px 20px 0',
      borderBottom: '0.5px solid var(--dsw-alias-border-l3)',
    };
    const REVIEW_DETAIL_BAR_STYLE = {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: '8px',
      minWidth: '0',
      minHeight: '32px',
    };
    const REVIEW_DETAIL_TITLE_STYLE = {
      margin: '8px 0 4px',
      fontSize: '20px',
      fontWeight: 600,
      lineHeight: '28px',
      overflowWrap: 'anywhere',
    };
    const REVIEW_DETAIL_META_STYLE = {
      display: 'flex',
      flexWrap: 'wrap',
      gap: '0 6px',
      color: 'var(--dsw-alias-label-tertiary)',
      fontSize: '12px',
    };
    const REVIEW_DETAIL_BODY_STYLE = {
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1fr) minmax(280px, 340px)',
      gap: '24px',
      alignItems: 'start',
      padding: '16px 20px 24px',
    };
    // The column beside the claims: the status card, and the repository card
    // under it.
    const REVIEW_DETAIL_SIDE_STYLE = {
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
      minWidth: '0',
    };
    const REVIEW_CHIP_STYLE = {
      display: 'inline-flex',
      flex: 'none',
      alignItems: 'center',
      gap: '4px',
      padding: '2px 10px 2px 8px',
      borderRadius: '999px',
      background: 'var(--dsw-alias-card-fill)',
      color: 'var(--dsw-alias-label-secondary)',
      fontSize: '12px',
    };
    const REVIEW_PILL_STYLE = {
      flex: 'none',
      padding: '0 8px',
      border: '0.5px solid var(--dsw-alias-border-l2)',
      borderRadius: '999px',
      color: 'var(--dsw-alias-label-secondary)',
      fontSize: '12px',
      lineHeight: '18px',
      whiteSpace: 'nowrap',
    };
    const REVIEW_SUBJECT_STYLE = {
      minWidth: '0',
      color: 'var(--dsw-alias-label-secondary)',
      fontSize: '12px',
      overflowWrap: 'anywhere',
    };
    const REVIEW_ICON_BUTTON_STYLE = {
      display: 'inline-flex',
      flex: 'none',
      alignItems: 'center',
      justifyContent: 'center',
      width: '28px',
      height: '28px',
      padding: '0',
      border: '0',
      borderRadius: 'var(--dsw-radius-sm)',
      background: 'transparent',
      color: 'var(--dsw-alias-label-secondary)',
      cursor: 'pointer',
      marginLeft: 'auto',
    };
    // The icon buttons of the list header: the reference header carries two
    // of them (ReviewList.module.css `.iconButton`), and they sit at the end
    // of the row instead of being pushed away by an auto margin.
    const REVIEW_HEADER_ICON_STYLE = Object.assign({}, REVIEW_ICON_BUTTON_STYLE, { marginLeft: '0' });
    // The count at the end of the sidebar row: a badge, so the row that
    // carries work stands out in the sidebar.
    const REVIEW_COUNT_BADGE_STYLE = {
      minWidth: '18px',
      padding: '0 6px',
      borderRadius: '999px',
      background: 'var(--dsw-alias-state-business-primary)',
      color: 'var(--dsw-alias-bg-base)',
      fontSize: '11px',
      lineHeight: '18px',
      textAlign: 'center',
      fontVariantNumeric: 'tabular-nums',
    };
    const REVIEW_CLAIMS_STYLE = {
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      minWidth: '0',
    };
    const REVIEW_CLAIM_STYLE = {
      display: 'flex',
      flexDirection: 'column',
      gap: '4px',
      padding: '5px 8px',
      borderRadius: 'var(--dsw-radius-sm)',
      lineHeight: '20px',
    };
    const REVIEW_STATUS_CARD_STYLE = {
      border: '0.5px solid var(--dsw-alias-border-l3)',
      borderRadius: 'var(--dsw-radius-md, 8px)',
    };
    const REVIEW_STATUS_HEAD_STYLE = {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      minHeight: '34px',
      margin: '0',
      padding: '0 12px',
      color: 'var(--dsw-alias-label-secondary)',
      fontSize: '12px',
      fontWeight: '400',
    };
    const REVIEW_STATUS_ROW_STYLE = {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      boxSizing: 'border-box',
      width: '100%',
      minHeight: '30px',
      padding: '0 8px',
      border: '0',
      borderRadius: 'var(--dsw-radius-sm)',
      background: 'transparent',
      color: 'inherit',
      font: 'inherit',
      textAlign: 'left',
    };
    const REVIEW_EMPTY_STYLE = {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '4px',
      padding: '32px 16px',
      color: 'var(--dsw-alias-label-secondary)',
      textAlign: 'center',
    };
    const REVIEW_EMPTY_DETAIL_STYLE = {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '4px',
      height: '100%',
      boxSizing: 'border-box',
      padding: '32px 16px',
      color: 'var(--dsw-alias-label-secondary)',
      textAlign: 'center',
    };
    const REVIEW_EMPTY_TITLE_STYLE = {
      margin: '0',
      color: 'var(--dsw-alias-label-primary)',
      fontWeight: 600,
    };
    const REVIEW_EMPTY_HINT_STYLE = {
      maxWidth: '420px',
      margin: '0',
      color: 'var(--dsw-alias-label-tertiary)',
      fontSize: '12px',
    };
    const REVIEW_NOTE_STYLE = {
      margin: '0 0 8px',
      color: 'var(--dsw-alias-label-secondary)',
      fontSize: '12px',
      lineHeight: '18px',
    };
    const REVIEW_ACTION_STYLE = {
      marginTop: '6px',
      padding: '4px 10px',
      border: '0.5px solid var(--dsw-alias-border-l2)',
      borderRadius: 'var(--dsw-radius-sm)',
      background: 'transparent',
      color: 'var(--dsw-alias-label-secondary)',
      font: 'inherit',
      fontSize: '12px',
      cursor: 'pointer',
    };

    // The state of an item, in the state colour of the reference page.
    function stateTone(state) {
      if (state === 'accepted') return 'done';
      if (state === 'changes-requested') return 'error';
      if (state === 'in-review') return 'business';
      if (state === 'needs-review') return 'success';
      return '';
    }

    // The verdict of a claim, in the verdict colour.
    function verdictTone(verdict) {
      if (verdict === 'met') return 'success';
      if (verdict === 'not-met') return 'error';
      return '';
    }

    // The tone of the open findings of an item: blocking first, then
    // material.
    function openTone(item) {
      const open = (item.findings || []).filter((finding) => finding.open);
      if (open.some((finding) => finding.severity === 'blocking')) return 'error';
      if (open.some((finding) => finding.severity === 'material')) return 'business';
      return '';
    }

    // The colour of a tone.
    function toneColor(tone) {
      return tone
        ? 'var(--dsw-alias-state-' + tone + '-primary)'
        : 'var(--dsw-alias-label-tertiary)';
    }

    // The time of a row: the day and the hour, not the whole stamp.
    function reviewTimeLabel(value) {
      const text = String(value || '');
      if (text.length < 16) return text;
      return text.slice(0, 16).replace('T', ' ');
    }

    // The repository facts of an item: the repository's name, the branch the
    // work is on, and the branch it is based on. An item that carries no
    // facts shows nothing, rather than a guess.
    function repoFactsOf(item) {
      const dir = String((item && item.repoDir) || '');
      const name = dir.split(/[\\/]/).filter((part) => part !== '').pop() || '';
      const branch = String((item && item.repoBranch) || '');
      const upstream = String((item && item.repoUpstream) || '');
      const line = branch === ''
        ? upstream
        : upstream === '' || upstream === branch ? branch : branch + ' → ' + upstream;
      const text = name !== '' && line !== ''
        ? name + ' · ' + line
        : (name !== '' ? name : line);
      return { name, branch, upstream, text };
    }

    // The chip that carries a state or a verdict.
    function ReviewChip(text, tone, className) {
      const style = Object.assign({}, REVIEW_CHIP_STYLE);
      if (tone) {
        style.background = 'color-mix(in srgb, var(--dsw-alias-state-' + tone + '-primary) 12%, transparent)';
        style.color = 'var(--dsw-alias-state-' + tone + '-primary)';
      }
      return h('span', { className, 'data-tone': tone || '', style }, text);
    }

    // One queue row in the list: the reference row (ReviewList.module.css
    // `.item`) -- the mark in the state colour, the title, and the facts
    // under it. The row is a button: it selects the item the detail shows.
    function ReviewQueueListItem(item, selected, onSelect) {
      const met = item.claims.filter((claim) => claim.verdict === 'met').length;
      const open = item.findings.filter((finding) => finding.open).length;
      const tone = stateTone(item.state);
      const attention = openTone(item);
      const facts = repoFactsOf(item);
      const style = Object.assign({}, REVIEW_ITEM_STYLE);
      if (attention) {
        // The mark of an item that still carries open findings: a bar in the
        // severity colour down its left edge.
        style.boxShadow = 'inset 2px 0 0 ' + toneColor(attention);
      }
      const glyph = Object.assign({}, REVIEW_ITEM_GLYPH_STYLE);
      glyph.background = toneColor(tone);
      return h('button', {
        type: 'button',
        className: 'dsh-swarm-review-item',
        'data-swarm-review-id': item.id,
        'aria-current': selected ? 'true' : 'false',
        onClick: onSelect,
        style,
      },
        h('span', { className: 'dsh-swarm-review-item-glyph', style: glyph, 'aria-hidden': true }),
        h('span', { className: 'dsh-swarm-review-item-text', style: REVIEW_ITEM_TEXT_STYLE },
          h('span', { className: 'dsh-swarm-review-item-title', style: REVIEW_ITEM_TITLE_STYLE }, item.title),
          facts.text
            ? h('span', {
              className: 'dsh-swarm-review-item-facts',
              title: item.repoDir,
              style: REVIEW_ITEM_FACTS_STYLE,
            }, facts.text)
            : null,
          h('span', { className: 'dsh-swarm-review-item-meta', style: REVIEW_ITEM_META_STYLE },
            h('span', {
              className: 'dsh-swarm-review-item-state',
              style: { color: toneColor(tone), whiteSpace: 'nowrap' },
            }, item.state || 'unknown'),
            h('span', { className: 'dsh-swarm-review-item-count' }, met + '/' + item.claims.length + ' claims'),
            h('span', {
              className: 'dsh-swarm-review-item-count',
              style: { color: attention ? toneColor(attention) : 'var(--dsw-alias-label-tertiary)' },
            }, open + ' open'),
            h('span', {
              className: 'dsh-swarm-review-item-time',
              style: { marginLeft: 'auto', whiteSpace: 'nowrap' },
            }, reviewTimeLabel(item.updatedAt)))));
    }

    // One claim of the selected item: its id, the verdict, and the evidence.
    function ReviewClaim(claim) {
      return h('div', { className: 'dsh-swarm-review-claim', style: REVIEW_CLAIM_STYLE },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
          h('span', { style: { fontWeight: 600 } }, claim.id || '(no id)'),
          ReviewChip(claim.verdict || 'unknown', verdictTone(claim.verdict), 'dsh-swarm-review-verdict')),
        h('div', {
          style: { color: 'var(--dsw-alias-label-secondary)', fontSize: '12px' },
        }, claim.evidence || 'no evidence recorded'));
    }

    // One row of the status card.
    function ReviewStatusRow(label, value) {
      return h('div', { className: 'dsh-swarm-review-status-row', style: REVIEW_STATUS_ROW_STYLE },
        h('span', { style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: '12px' } }, label),
        h('span', { style: { marginLeft: 'auto', textAlign: 'right', overflowWrap: 'anywhere' } }, value));
    }

    // The status card: the state of the item, what was found, and where it
    // came from.
    function ReviewStatusCard(item) {
      const met = item.claims.filter((claim) => claim.verdict === 'met').length;
      const open = item.findings.filter((finding) => finding.open);
      const severity = (name) => open.filter((finding) => finding.severity === name).length;
      return h('div', { className: 'dsh-swarm-review-status-card', style: REVIEW_STATUS_CARD_STYLE },
        h('div', { className: 'dsh-swarm-review-status-head', style: REVIEW_STATUS_HEAD_STYLE }, 'Status'),
        ReviewStatusRow('State', item.state || 'unknown'),
        ReviewStatusRow('Claims', met + ' of ' + item.claims.length + ' met'),
        ReviewStatusRow('Open findings', 'blocking ' + severity('blocking')
          + ' · material ' + severity('material')
          + ' · non-blocking ' + severity('non-blocking')),
        ReviewStatusRow('Updated', item.updatedAt || 'unknown'),
        ReviewStatusRow('Provenance', item.subjectPath || item.id || 'unknown'));
    }

    // The repository card: where the work lives, the branch it is on, and
    // the branch it is based on. An item that records no repository says so.
    function ReviewRepositoryCard(item) {
      const rows = [];
      if (item.repoDir) rows.push(['Directory', item.repoDir]);
      if (item.repoBranch) rows.push(['Feature branch', item.repoBranch]);
      if (item.repoUpstream) rows.push(['Upstream branch', item.repoUpstream]);
      if (item.repoBase) rows.push(['Base revision', item.repoBase]);
      if (item.repoHead) rows.push(['Revision', item.repoHead]);
      return h('div', { className: 'dsh-swarm-review-repository-card', style: REVIEW_STATUS_CARD_STYLE },
        h('div', { className: 'dsh-swarm-review-repository-head', style: REVIEW_STATUS_HEAD_STYLE }, 'Repository'),
        rows.length === 0
          ? h('div', {
            className: 'dsh-swarm-review-repository-empty',
            style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: '12px' },
          }, 'This item records no repository.')
          : rows.map((row) => ReviewStatusRow(row[0], row[1])));
    }

    // The detail of the selected item: the bar, the title, the line under it,
    // and the two columns below.
    function ReviewDetail(item, view, onRefresh) {
      const met = item.claims.filter((claim) => claim.verdict === 'met').length;
      const open = item.findings.filter((finding) => finding.open).length;
      const facts = repoFactsOf(item);
      return h('div', { className: 'dsh-swarm-review-detail-inner', style: REVIEW_DETAIL_INNER_STYLE },
        h('div', { className: 'dsh-swarm-review-detail-header', style: REVIEW_DETAIL_HEADER_STYLE },
          h('div', { className: 'dsh-swarm-review-detail-bar', style: REVIEW_DETAIL_BAR_STYLE },
            ReviewChip(item.state || 'unknown', stateTone(item.state), 'dsh-swarm-review-state-chip'),
            item.subjectPath
              ? h('span', { className: 'dsh-swarm-review-subject', style: REVIEW_SUBJECT_STYLE }, item.subjectPath)
              : null,
            facts.text
              ? h('span', { className: 'dsh-swarm-review-pill', style: REVIEW_PILL_STYLE },
                facts.text)
              : null,
            h('span', { className: 'dsh-swarm-review-pill', style: REVIEW_PILL_STYLE },
              met + '/' + item.claims.length + ' claims'),
            h('span', { className: 'dsh-swarm-review-pill', style: REVIEW_PILL_STYLE },
              open + ' open'),
            h('button', {
              type: 'button',
              className: 'dsh-swarm-review-icon',
              title: 'Read the queue again from ' + REVIEW_DIR,
              'aria-label': 'Read the queue again',
              onClick: onRefresh,
              style: REVIEW_ICON_BUTTON_STYLE,
            }, '↻')),
          h('div', { className: 'dsh-swarm-review-detail-title', style: REVIEW_DETAIL_TITLE_STYLE }, item.title),
          h('div', { className: 'dsh-swarm-review-detail-meta', style: REVIEW_DETAIL_META_STYLE },
            h('span', null, reviewStatusLine(view)),
            h('span', null, item.updatedAt ? 'updated ' + item.updatedAt : 'no update time'),
            h('span', null, item.id))),
        h('div', { className: 'dsh-swarm-review-detail-body', style: REVIEW_DETAIL_BODY_STYLE },
          h('div', { className: 'dsh-swarm-review-claims', style: REVIEW_CLAIMS_STYLE },
            item.claims.length === 0
              ? h('div', {
                style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: '12px' },
              }, 'This item carries no claim.')
              : item.claims.map((claim) => ReviewClaim(claim))),
          h('div', { className: 'dsh-swarm-review-detail-side', style: REVIEW_DETAIL_SIDE_STYLE },
            ReviewStatusCard(item),
            ReviewRepositoryCard(item))));
    }

    // The detail of nothing: the centred empty state of the reference page.
    function ReviewEmptyDetail() {
      return h('div', { className: 'dsh-swarm-review-empty-detail', style: REVIEW_EMPTY_DETAIL_STYLE },
        h('div', { className: 'dsh-swarm-review-empty-title', style: REVIEW_EMPTY_TITLE_STYLE },
          'Select a review item'),
        h('div', { className: 'dsh-swarm-review-empty-hint', style: REVIEW_EMPTY_HINT_STYLE },
          'The claims of the selected item, its state and what is still open show here.'));
    }

    // The notice the page carries about the plugin's own switch.
    function ReviewSettingsNotice(notice) {
      return h('div', { className: 'dsh-swarm-review-settings-notice', style: REVIEW_NOTE_STYLE },
        h('div', null, notice.text),
        notice.action
          ? h('button', {
            type: 'button',
            className: 'dsh-swarm-review-settings-action',
            onClick: notice.action.onClick,
            style: REVIEW_ACTION_STYLE,
          }, notice.action.label)
          : null);
    }

    // The review-queue page. It reads the queue from the workspace over the
    // Remote face; when that is out of reach it shows the queue the review
    // tool last returned and says that it is not live. It never writes. It is
    // drawn like the shipped "Code review" page: the list beside the detail
    // of the selected item.
    function ReviewQueuePage(props) {
      const injected = props || {};
      const store = injected.store || reviewStore;
      const settings = injected.settings || settingsStore;
      const useSessions = typeof injected.useSessions === 'function' ? injected.useSessions : null;
      // The sessions are picked during the render: `useSessions` is a hook,
      // and a hook may not be called from an effect.
      const sessionIds = pageSessionIds(store, useSessions);

      const [view, setView] = React.useState(() => ({
        status: 'loading',
        segment: 'all',
        items: [],
        note: '',
        sessionId: '',
        capturedAt: '',
        selected: '',
        query: '',
      }));
      // The Remote face can arrive after this page mounted: the host injects
      // it (see `apply`). The store counts the arrivals, and the read below
      // runs again when the count moves.
      const [remoteEpoch, setRemoteEpoch] = React.useState(store.remoteEpoch || 0);
      React.useEffect(() => store.subscribe(() => setRemoteEpoch(store.remoteEpoch || 0)), [store]);
      // The plugin's own switch: the page follows it, so it can say that the
      // row is hidden and offer it back.
      const [, setSettingsTick] = React.useState(0);
      React.useEffect(() => settings.subscribe(() => setSettingsTick((tick) => tick + 1)), [settings]);
      // A read the user asked for: the refresh action of the detail header.
      const [refreshToken, setRefreshToken] = React.useState(0);

      React.useEffect(() => {
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const signal = controller ? controller.signal : undefined;
        let cancelled = false;
        const remote = store.remote || null;
        // What the page shows for one outcome of the read: the live queue, or
        // the queue the client knows and the reason the live one is out of
        // reach.
        const settle = (result) => {
          if (cancelled) return;
          if (result.status === 'live') {
            store.liveQueue = { items: result.items, capturedAt: capturedAtOf(null, result.items) };
            if (store.notify) store.notify();
            setView((previous) => ({
              ...previous,
              status: 'live',
              items: result.items,
              sessionId: result.sessionId || '',
              note: warningsNote(result.warnings),
              capturedAt: '',
            }));
            return;
          }
          // The live queue is out of reach. The last queue the review tool
          // returned is shown instead, and the page says that it is not live.
          const queue = knownQueue(store);
          const items = queue && Array.isArray(queue.items) ? queue.items : [];
          let reason = reasonNote(result);
          if (result && result.status === 'no-remote' && store.remoteProblem) {
            reason = reason + ' (' + store.remoteProblem + ')';
          }
          const note = queue
            ? FALLBACK_NOTE + (queue.capturedAt ? ' Captured ' + queue.capturedAt + '.' : '') + ' ' + reason
            : reason + ' ' + CREATE_NOTE;
          setView((previous) => ({
            ...previous,
            status: queue ? 'fallback' : 'no-queue',
            items,
            capturedAt: queue ? queue.capturedAt : '',
            note,
          }));
        };
        // The read never rejects: a failure is an outcome the page renders.
        const read = Promise.resolve()
          .then(() => (remote
            ? readReviewQueue(remote, sessionIds, signal)
            : { status: 'no-remote', items: [], warnings: [] }))
          .then(settle)
          .catch((error) => {
            if (!cancelled) settle({ status: 'failed', items: [], warnings: [errorText(error)] });
          });
        // The store holds the read in flight, so a caller can wait for the
        // queue the page is about to show.
        store.read = read;
        return () => {
          cancelled = true;
          if (controller) controller.abort();
        };
      }, [remoteEpoch, refreshToken]);

      // The items the list shows: the segment, then the search field.
      const query = String(view.query || '').trim().toLowerCase();
      const matches = (item) => {
        if (!query) return true;
        return [item.title, item.subjectPath, item.id, item.state, item.repoDir, item.repoBranch, item.repoUpstream]
          .some((value) => String(value || '').toLowerCase().includes(query));
      };
      const searched = view.items.filter(matches);
      const visible = view.segment === 'all'
        ? searched
        : searched.filter((item) => item.state === view.segment);
      // The count on each tab: the items that tab would show.
      const counts = {};
      for (const segment of REVIEW_SEGMENTS) {
        counts[segment.id] = segment.id === 'all'
          ? searched.length
          : searched.filter((item) => item.state === segment.id).length;
      }
      // The item the detail shows: the one the user picked, as long as the
      // list still holds it; otherwise the first item of the list, so the
      // page never opens on an empty detail while the queue holds work.
      const selected = visible.find((item) => item.id === view.selected) || visible[0] || null;
      const notice = settingsNoticeOf(settings);

      return h('div', {
        className: 'dsh-swarm-review',
        'data-swarm-review': 'true',
        style: REVIEW_PAGE_STYLE,
      },
        h('style', { className: 'dsh-swarm-review-style' }, REVIEW_PAGE_CSS),
        h('div', {
          className: 'dsh-swarm-review-list',
          style: REVIEW_LIST_STYLE,
        },
          h('div', {
            className: 'dsh-swarm-review-head',
            style: REVIEW_LIST_HEADER_STYLE,
          },
            h('div', {
              className: 'dsh-swarm-review-title-block',
              style: REVIEW_LIST_TITLE_BLOCK_STYLE,
            },
              h('span', { className: 'dsh-swarm-review-title', style: REVIEW_LIST_TITLE_STYLE }, 'Review queue'),
              h('span', { className: 'dsh-swarm-review-status', style: REVIEW_STATUS_STYLE },
                reviewStatusLine(view))),
            h('button', {
              type: 'button',
              className: 'dsh-swarm-review-refresh',
              title: 'Read the queue again from ' + REVIEW_DIR,
              'aria-label': 'Read the queue again',
              onClick: () => setRefreshToken((token) => token + 1),
              style: REVIEW_HEADER_ICON_STYLE,
            }, '↻')),
          h('div', { className: 'dsh-swarm-review-search', style: REVIEW_SEARCH_STYLE },
            h('svg', {
              viewBox: '0 0 16 16', width: '14', height: '14',
              'aria-hidden': true,
              style: { flex: 'none', color: 'var(--dsw-alias-label-tertiary)' },
            },
              h('g', {
                stroke: 'currentColor', strokeWidth: 1.5, fill: 'none', strokeLinecap: 'round',
              },
                h('circle', { cx: '7', cy: '7', r: '4.5' }),
                h('path', { d: 'M10.5 10.5 L14 14' }))),
            h('input', {
              type: 'search',
              className: 'dsh-swarm-review-search-input',
              'aria-label': REVIEW_SEARCH_LABEL,
              placeholder: REVIEW_SEARCH_LABEL,
              value: view.query || '',
              onChange: (event) => setView((previous) => ({
                ...previous,
                query: event && event.target ? String(event.target.value || '') : '',
              })),
              style: REVIEW_SEARCH_INPUT_STYLE,
            })),
          h('div', {
            className: 'dsh-swarm-review-segments',
            role: 'tablist',
            style: REVIEW_SEGMENTS_STYLE,
          }, REVIEW_SEGMENTS.map((segment) => h('button', {
            key: segment.id,
            type: 'button',
            role: 'tab',
            'aria-selected': view.segment === segment.id ? 'true' : 'false',
            'data-segment': segment.id,
            className: 'dsh-swarm-review-segment',
            onClick: () => setView((previous) => ({ ...previous, segment: segment.id })),
            style: REVIEW_SEGMENT_STYLE,
          },
            h('span', { className: 'dsh-swarm-review-segment-label' }, segment.label),
            h('span', {
              className: 'dsh-swarm-review-segment-count',
              style: REVIEW_TAB_COUNT_STYLE,
            }, String(counts[segment.id] || 0))))),
          h('div', { className: 'dsh-swarm-review-body', style: REVIEW_LIST_BODY_STYLE },
            notice ? ReviewSettingsNotice(notice) : null,
            view.note
              ? h('div', { className: 'dsh-swarm-review-note', style: REVIEW_NOTE_STYLE }, view.note)
              : null,
            visible.length === 0
              ? h('div', { className: 'dsh-swarm-review-empty', style: REVIEW_EMPTY_STYLE },
                view.status === 'loading' ? 'Reading ' + REVIEW_DIR + '…'
                  : view.items.length === 0 ? 'No queue item yet.'
                    : query ? 'Nothing matches the search.'
                      : 'No item in this state.')
              : visible.map((item) => ReviewQueueListItem(
                item,
                selected ? item.id === selected.id : false,
                () => setView((previous) => ({ ...previous, selected: item.id })))))),
        h('div', {
          className: 'dsh-swarm-review-detail',
          style: REVIEW_DETAIL_STYLE,
        },
          selected
            ? ReviewDetail(selected, view, () => setRefreshToken((token) => token + 1))
            : ReviewEmptyDetail()));
    }

    // The sidebar row's icon. The owner draws the button and the label, and
    // hands the entry its size and whether this panel is the active one.
    function SwarmReviewPanelIcon(props) {
      const size = props && typeof props.size === 'number' ? props.size : 16;
      const active = Boolean(props && props.active);
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size,
        'aria-hidden': true,
        style: { display: 'block', pointerEvents: 'none' },
      },
        h('g', {
          stroke: active ? ACCENT : 'currentColor',
          strokeWidth: 2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round',
        },
          h('rect', { x: 4, y: 4, width: 16, height: 17, rx: 2 }),
          h('path', { d: 'M8 10 L10 12 L14 8' }),
          h('path', { d: 'M8 15 H13' })));
    }

    // The count at the end of the sidebar row: the items that are not
    // accepted yet. The host owns the row and renders this cell inside the
    // row's button, so the cell carries text and nothing else
    // (dsh-cordis-client-runner/src/client/slot-catalog.ts,
    // `sidebar.panellist.trailing`).
    function SwarmReviewPanelCount(props) {
      const store = props && props.store ? props.store : reviewStore;
      const [, setTick] = React.useState(0);
      React.useEffect(() => store.subscribe(() => setTick((tick) => tick + 1)), [store]);
      const count = reviewQueueCountText(store);
      if (!count) return null;
      // The badge: the row that carries work stands out in the sidebar.
      return h('span', {
        className: 'dsh-swarm-review-count',
        'aria-hidden': true,
        style: REVIEW_COUNT_BADGE_STYLE,
      }, count);
    }

    // The tool result as JSON, or null when the result is not JSON.
    function parseJsonPayload(text) {
      if (typeof text !== 'string' || text.trim() === '') return null;
      try {
        const value = JSON.parse(text);
        return value && typeof value === 'object' ? value : null;
      } catch (error) {
        return null;
      }
    }

    // The operation the call asked for, from the call's own arguments.
    function opOfArguments(argsRaw) {
      const payload = parseJsonPayload(argsRaw);
      if (!payload) return '';
      if (typeof payload.op === 'string') return payload.op;
      if (typeof payload.action === 'string') return payload.action;
      return '';
    }

    // What the call did. The result's own shape decides when the call did
    // not name an operation, so the view does not depend on one spelling.
    function reviewOpOf(payload, argsRaw) {
      if (payload && (Array.isArray(payload.items) || Array.isArray(payload.queue))) return 'list';
      if (payload && (Array.isArray(payload.claims) || Array.isArray(payload.findings))) return 'record';
      const op = opOfArguments(argsRaw) || (payload && typeof payload.op === 'string' ? payload.op : '');
      if (op === 'list' || op === 'queue') return 'list';
      if (op === 'record') return 'record';
      return op;
    }

    // The review tool's view in the transcript: the queue it returned, with
    // its state counts, or the claims and findings it wrote. It also feeds
    // the client-side store, which is the page's fallback when the Remote
    // face is out of reach.
    function SwarmReviewToolView(props) {
      const injected = props || {};
      const store = injected.store || null;
      const block = injected.block ? injected.block : null;
      const phase = injected.phase ? injected.phase : (block && block.kind ? 'result' : 'unknown');
      const output = resultText(block);
      const payload = parseJsonPayload(output);
      const op = reviewOpOf(payload, callArguments(block));
      const items = reviewItemsOf(payload);

      if (store && op === 'list' && items) {
        store.toolQueue = { items, capturedAt: capturedAtOf(payload, items) };
        if (store.notify) store.notify();
      }
      if (store && op === 'record') {
        const record = reviewRecordOf(payload);
        if (record && record.id && store.toolQueue) {
          const merged = store.toolQueue.items.map((known) => (known.id === record.id ? record : known));
          store.toolQueue = { items: merged, capturedAt: record.updatedAt || store.toolQueue.capturedAt };
          if (store.notify) store.notify();
        }
      }

      if (op === 'list' && items) {
        return h('div', {
          className: 'dsh-swarm-review-call',
          'data-swarm-review-call': 'list',
          style: { display: 'flex', flexDirection: 'column', gap: '4px' },
        },
          h('div', { style: { fontWeight: 600 } }, 'Review queue'),
          h('div', { style: { opacity: 0.7 } }, stateCountsLine(items)),
          items.map((item) => ReviewQueueRow(item)));
      }

      if (op === 'record') {
        const record = reviewRecordOf(payload);
        return h('div', {
          className: 'dsh-swarm-review-call',
          'data-swarm-review-call': 'record',
          style: { display: 'flex', flexDirection: 'column', gap: '2px' },
        },
          h('div', { style: { fontWeight: 600 } }, 'Recorded ' + (record ? record.id : '')),
          h('div', { style: { opacity: 0.7 } }, 'state: ' + (record ? record.state : '')),
          (record ? record.claims : []).map((claim) => h('div', { className: 'dsh-swarm-review-claim' },
            claim.id + ' · ' + claim.verdict + (claim.evidence ? ' · ' + claim.evidence : ''))),
          (record ? record.findings : []).map((finding) => h('div', { className: 'dsh-swarm-review-finding' },
            finding.id + ' · ' + finding.severity + (finding.open ? ' · open' : ' · closed')
            + (finding.summary ? ' · ' + finding.summary : ''))));
      }

      return h('div', {
        className: 'dsh-swarm-review-call',
        style: { display: 'flex', flexDirection: 'column', gap: '4px' },
      },
        output
          ? h('pre', {
            style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0 },
          }, output)
          : h('div', { className: 'dsh-swarm-review-empty' },
            phase === 'result' ? '(the review tool returned nothing)' : '(running)'));
    }

    return {
      // The `remote` service is the host's client carrier; the client half
      // that reads the workspace declares it, the way the host's own client
      // halves do (dsh-client-ui-sidebar-files/src/client/index.ts:
      // `export const inject = ['slots', 'locale', ..., 'remote', ...]`).
      // The `remote.workspaceFiles` namespace service is not declared here:
      // it is asked for inside the injected scope, so a host without it
      // still loads this client half and the page still renders.
      inject: ['slots', 'remote'],
      apply(ctx) {
        // The Remote namespace, when this client half has one. It may arrive
        // after the page mounted: the host injects the service
        // (dsh-client-ui-agent-team/src/client/mount.ts:40), and the page is
        // told about it, so it reads the queue again.
        const namespace = namespaceFrom(ctx);
        if (namespace) reviewStore.setRemote(namespace);
        if (typeof ctx.inject === 'function') {
          try {
            // The namespace service, when the host mounts it. The client
            // half that reads the workspace takes it the same way
            // (dsh-client-ui-sidebar-files/src/client/index.ts:78).
            ctx.inject(['remote.workspaceFiles'], (scope) => {
              const injected = namespaceFrom(scope);
              if (injected) reviewStore.setRemote(injected);
              else reviewStore.remoteProblem = 'the remote.workspaceFiles namespace carries no list() method';
            });
            ctx.inject(['remote'], (scope) => {
              const injected = namespaceFrom(scope);
              if (injected) reviewStore.setRemote(injected);
              else if (!reviewStore.remoteProblem) {
                reviewStore.remoteProblem = 'the remote service carries no workspaceFiles namespace';
              }
            });
            // The sessions the page may read the queue from. The host's own
            // client halves take the sessions service the same way
            // (dsh-client-ui-agent-team/src/client/mount.ts:
            // `ctx.inject(['sessions', 'sessionPanelActivities'], ...)`).
            ctx.inject(['sessions'], (scope) => {
              reviewStore.sessionIds = () => sessionIdsFromService(scope.sessions);
              if (reviewStore.notify) reviewStore.notify();
            });
          } catch (error) {
            // A host without the service: the page falls back to the queue the
            // review tool last returned.
            reviewStore.remoteProblem = reviewStore.remoteProblem
              || 'the remote service could not be injected: ' + errorText(error);
          }
        } else {
          reviewStore.remoteProblem = reviewStore.remoteProblem
            || 'this client half cannot inject services';
        }
        // `key` is the only register option this slot requires
        // (dsh-cordis-client-runner/lib/client.js:6805-6810). `inject` is
        // optional and deliberately absent: the renderer falls back to empty
        // injected props when an entry has none
        // (dsh-client-ui-renderer/lib/client.js:435-437), and the card needs
        // nothing beyond the owner props the host already hands a tool view
        // (dsh-cordis-client-runner/lib/client.js:6811-6814).
        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
          name: 'tool.call.toolview', key: 'swarm_task',
        }, SwarmBoardCard));
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock', id: 'swarm-workflow', order: 5,
          label: DOCK_LABEL,
        }, SwarmDockEntry));

        // The review tool's view in the transcript. It writes what the tool
        // returned into the client-side store, which is the page's fallback
        // when the Remote face is out of reach.
        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
          name: 'tool.call.toolview', key: 'swarm_review',
        }, (props) => SwarmReviewToolView({ ...props, store: reviewStore })));

        // The settings service, when the host gives this client half one. It
        // is asked for dynamically, so a host without it still loads this
        // client half: the row stays in the sidebar and the page says that
        // the setting is unavailable.
        if (typeof ctx.inject === 'function') {
          try {
            ctx.inject(['configForms'], (scope) => {
              const configForms = configFormsFrom(scope);
              if (!configForms) return;
              settingsStore.serviceAvailable = true;
              // The namespace the host actually serves: the plugin's own
              // patch row id, or the plugin name. Both are probed, because
              // the row id is an inference from the patch.
              const bind = () => {
                const found = probeForm(configForms);
                if (found) bindSettings(found.namespace, found.form);
                else unbindSettings();
              };
              bind();
              // The host tells the client when the served namespaces change,
              // so the switch follows a namespace that comes and goes.
              if (typeof configForms.whileServed === 'function') {
                settingsStore.watcher = configForms.whileServed(SETTINGS_NAMESPACES, () => {
                  bind();
                  return () => {
                    unbindSettings();
                  };
                });
              }
              settingsStore.notify();
            });
          } catch (error) {
            // A host without the settings service: the row stays and the
            // page says the setting is unavailable.
            settingsStore.serviceAvailable = false;
          }
        }

        // The switch on its own row under the Components row of the plugin's
        // own page, inside the Plugins app: the host draws that list itself
        // and offers no slot on the line of a component row, so the plugin
        // draws the row itself and keeps it there while the host redraws the
        // list. The plugin owns no settings section and no row configuration
        // page.
        watchPluginPanel(settingsStore);

        // The sidebar row and the count at its end. They are registered
        // directly, not through `ctx.slots.inject`, because the switch has
        // to take them out of the sidebar and put them back while the host
        // runs: the registration's disposer does that.
        syncSidebarRow(ctx);
        settingsStore.subscribe(() => syncSidebarRow(ctx));
        // The row belongs to this plugin's life: when the client half goes,
        // the row goes with it.
        if (typeof ctx.effect === 'function') {
          ctx.effect(() => () => disposeSidebarRow(), 'swarm-workflow: sidebar row');
          ctx.effect(() => () => disposeRowPanel(), 'swarm-workflow: the switch under the Components row');
        }

        // The page the row opens. It gets the standard props the host hands
        // a root-scope panel (`useSessions` among them) and, on top of them,
        // the client-side store, which holds the Remote face and the queue,
        // and the settings store, which holds the switch.
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: REVIEW_PANEL_ID,
        }, (props) => ReviewQueuePage({
          ...props,
          store: reviewStore,
          settings: settingsStore,
        })));
      },
    };
  },
});
