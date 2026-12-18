# Campaign 2 — the newly installed swarm plugin (98b187a)

Subject under test: the installed copy at
`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
— the GitHub tarball of commit `98b187a0f3012a2e5bad1558ef3698e00c91f822`.
Reference tree (where any fix lands): `D:\project\dsh-plugins\dsh-swarm-workflow`.
Canonical repo (READ-ONLY, never written): `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.

Every requirement below names the defect its check must catch and the behaviour
observed with that defect present. A check that passes whatever happens is not
verification. SKIPPED is never PASSED. No round may mutate the subject tree or
the reference tree: injections happen only in throwaway copies under `%TEMP%`.

Shared constraints (apply to every round):

- the installed tree and the reference tree are read-only to a round; the only
  files a round may write are its own report under `.agents/reports/` and probe
  scripts under `%TEMP%`;
- the canonical repository is read-only; no round writes to it;
- no commit, no push, no dependency install, no network access beyond what the
  already-installed host needs; the Lead owns the commit and the push;
- Node is not on PATH: `D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe`;
  the shell is Windows PowerShell 5.1 (`powershell.exe` is not on PATH — use
  `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`);
- a round reports findings as Blocking / Material / Non-blocking / Out of scope,
  each with the evidence (file:line or command output) behind it;
- a round that cannot falsify its own check says so in its report instead of
  claiming a pass.

## V2-01 Supply-chain identity (round A)

requirement: The installed package is exactly the pushed commit `98b187a` — every
shipped file equals its git blob, the file set matches what the package's `files`
allowlist intends, and the profile manifest and lockfile pin that commit.
check: blob-equality sweep of the installed tree against `git ls-tree -r 98b187a`
(report repo-only and installed-only files), the profile `package.json` spec, the
lockfile pin, and the summary digest; a negative proof that the sweep fails when
one installed byte differs.
source: `.agents/reports/campaign-2-round-a-provenance.md`

## V2-02 The shipped note against the real host (round B)

requirement: `runtime-note.md` says what the host really offers — every
model-facing host tool is named or excepted with a reason, the skill count is
the real one, the review/authorization wording matches the host's actual
mechanism, the plugin's own three tools are labelled as the plugin's, the host's
own `create_worktree` is named, and the note's internal claims do not contradict
each other.
check: enumerate the host's model-facing tools from the installed host package
(`app.asar` → `dsh-tools`), assert the note names each of them or carries an
exception with a reason, assert the skill count and the review wording, and
prove the check fails on a copy of the note with one tool name deleted.
source: `.agents/reports/campaign-2-round-b-note-vs-host.md`

## V2-03 The capability block against the live registry (round C)

requirement: The live capability block reports the surfaces it claims — every
probed surface exists in the host's tool registry, every surface the note
declares is probed, and the block's own text is consistent with what it probed.
check: drive `capabilityBlock` from the installed `index.js` against the real
registry names, assert no false claim and no missing probe, and prove the check
fails when one probe group is removed from a throwaway copy of `index.js`.
source: `.agents/reports/campaign-2-round-c-capability-probe.md`

## V2-04 The client registration against the host's client API (round D)

requirement: The client's board card is registered the way the host actually
routes it — the wire tool name is one the host knows, the card is keyed so the
host matches it, the label is present, and the registration does not break the
host's own registration contract.
check: read the host's client API (`dsh-client-ui-tool`) for the real wire key
and registration shape, assert the installed `client.js` matches it, assert the
tool the card is keyed to is one the plugin really registers, and prove the check
fails on a copy whose key is misspelled.
source: `.agents/reports/campaign-2-round-d-client-registration.md`

## V2-05 Composition in a real host container (round E)

requirement: The plugin composes against the real host — a container built from
the host's own cordis packages accepts the plugin's registration and the
registered surfaces appear in the host's registries.
check: extract the host's cordis runtime from the installed `app.asar`, load the
installed plugin in a container, and assert the system-prompt section, the ten
skills, the three tools, the `/swarm` command, the client slot and the manifest
bundles entry are all present; report exactly which registrations the host
accepts and which it refuses.
source: `.agents/reports/campaign-2-round-e-host-composition.md`

## V2-06 Core behaviour regression (round F)

requirement: The behaviours the plugin ships still hold after the fix round —
the worker overlay cut, the skill sections, the refused-registration report, the
gating scenarios, the prompt rendering, the verbatim policy text, the skill
stamps and the encoding guarantee.
check: run the installed package's own shipped suite and its new tests, plus
independent probes for the worker-cut boundary and the refusal report; every
probe names the defect it catches and shows the failure with the defect present.
source: `.agents/reports/campaign-2-round-f-core-behavior.md`

## V2-07 The guard and the documents (round G)

requirement: The divergence guard and the documents still agree with the code —
the record is clean against the canonical repository, the self-check is clean, a
refresh is idempotent, the shipped README's claims about the suite hold, and no
file carries mojibake.
check: run `check-policy` in Check and Self mode against the installed copy and
the canonical repository, prove a Refresh is idempotent, check the README's
suite-count claim against the real run, and scan every shipped file for
mis-decoded bytes; each check names the defect it catches.
source: `.agents/reports/campaign-2-round-g-guard-and-docs.md`

## V2-08 The install path and the rollback (round H)

requirement: The install path is reproducible and reversible — the profile
manifest, the lockfile pin and the bundle list are consistent, the headless
profile is untouched, the patch line is unchanged, and the documented way back
to the development link works and can be undone.
check: read the profile manifest, the lockfile and `cordis.patch.yml`; run the
documented switch-back command in a throwaway copy of the profile directory and
prove it lands a link; verify the headless profile does not carry the plugin;
name what the running application still needs (a restart for the plugin's code,
a page refresh for the client half).
source: `.agents/reports/campaign-2-round-h-install-path.md`

## V2-09 Closing audit (round I)

requirement: The campaign's own evidence is sound — no round's check passes
whatever happens, no round reports a pass it did not observe, SKIPPED is never
counted as PASSED, and the findings are classified consistently.
check: re-derive the material claims from the round reports and the trees, look
for checks that cannot fail, and list the defects the campaign did not cover.
source: `.agents/reports/campaign-2-audit.md`

## Acceptance criteria for the campaign

- AC-1: every round report names, for each check, the defect it catches and the
  observed behaviour with that defect present;
- AC-2: every round that claims a pass observed it with a command and its
  output, not by inference;
- AC-3: the subject tree and the reference tree are unchanged by the campaign
  except for the reports and the fix the Lead commits;
- AC-4: the canonical repository has zero changed lines;
- AC-5: every finding is classified Blocking / Material / Non-blocking /
  Out of scope with its evidence;
- AC-6: every Blocking and Material finding is fixed in the reference tree, or
  explicitly reported as accepted with its reason;
- AC-7: the fix round ships with the checks that hold the fixes, and the
  installed copy is reinstalled from the pushed fix;
- AC-8: a summary report names what was tested, what was found, what was fixed,
  what was not covered.
