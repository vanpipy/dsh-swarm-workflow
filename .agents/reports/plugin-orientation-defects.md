# Plugin orientation defects — `dsh-swarm-workflow`

Lane: reviewer-analyst (read-only). Target tree: `D:\project\dsh-plugins\dsh-swarm-workflow`.
Nothing in the repository was modified by this lane; the only file written is this report.

Every finding below names the file, the lines, the exact command that shows it, and the output that
shows it. Each finding also states **what the tree would look like if the finding were absent**, so
that the check can be shown to discriminate (reviewer craft §5: hunt the check that cannot fail).

---

## Findings table

| id | file:line | what is wrong | reproduction command + output | rank |
|---|---|---|---|---|
| F1 | `README.md:281-292` **and** `README.md:294-304` | The same install-warning block is written twice, and the two copies have already drifted ("Change the checkout, **not** the installed copy." vs "**never** the installed copy."; block 1 tells you to pin the commit yourself, block 2 tells you `pnpm update` moves the pin). Block 2 line 299 is ungrammatical: "The commit that is really runs is pinned in `pnpm-lock.yaml`". | see F1 below | **material** |
| F2 | `.gitignore:1`, `.agents/**` | The bundle's own durable record set (`.agents/` — requirements, decisions, lane reports) is **untracked and not ignored**, while `README.md:203-209` states that this set is where the work is written down. A `git add -A` commits 1.75 MB of working artefacts; a `git clean -fd` deletes the requirement/decision/report set the doctrine names. | see F2 below | **material** |
| F3 | `test/method.test.mjs:936-962` | The guard "the package ships what an install needs" is a **hand-written list of three paths** checked against the allowlist. It never derives the allowlist from what the code opens and never checks the other direction. A check that cannot fail for 12 of the 14 allowlist entries. | see F3 below | **material** (as a check gap) / non-blocking as a shipping defect |
| F4 | `package.json` (`"private": true`, `files`), `README.md:279` | The `files` allowlist is **inert for `npm publish`** because the package is private; it only governs the pack that pnpm builds for a git dependency. `README.md:279` ("publish it and run the install command again") is ambiguous against the git-address install route the same README describes. | see F4 below | non-blocking |
| F5 | `locale/en.json`, `locale/zh.json`, `icon.svg` | All three ship in the package, and **no code path reads them** (`index.js`/`client.js` contain no reference to `locale`; `icon.svg` is exported but never opened). `README.md:362` documents this as "carried for the face that is not wired up yet". | see F5 below | non-blocking |
| F6 | `locale/en.json`, `locale/zh.json`, `icon.svg`, `index.js` | These files are **not byte-pinned** (`attr/` = no attribute) while every composed markdown is `-text`. With `core.autocrlf=true` their working-tree bytes are rewritten to CRLF, so two checkouts of the same commit do not hold the same bytes. Nothing composed into a prompt is affected today. | see F6 below | non-blocking |
| F7 | `docs/host-adaptation.json:314` | The shipped adaptation record has **one bare-LF line terminator among 314 CRLF terminators** (the last line). The file is therefore `w/mixed` in git and ships in that shape. | see F7 below | non-blocking |
| F8 | `locale/zh.json` | **Not a defect — verified sound.** The file is valid UTF-8, has no BOM, parses as JSON, and carries correct Chinese. The mojibake in the coordinator's dump is a PowerShell console artefact. | see F8 below | out of scope (no defect) |
| F9 | `.gitattributes` | **Not a defect — verified complete.** Every markdown the bundle composes into a prompt or registers as a skill is `-text` (13 files; plus `README.md`). | see F9 below | out of scope (no defect) |
| F10 | `README.md` numeric claims | **Not a defect — every cheap claim checked is true.** "11 suites" (verified by an actual green run), "nine craft files", "three shipped policy files", plus the language-file topic count, the shared-file piece counts and the role-file section counts. | see F10 below | out of scope (no defect) |
| F11 | `package.json` `files` vs disk | **Not a defect — the allowlist matches the disk.** Every allowlist entry exists; every runtime file ships; `npm pack --dry-run` yields 168 files / 769.3 kB including `icon.svg`, both locale files, all ten skill files, `tools/` and `test/`. | see F11 below | out of scope (no defect) |

---

## F1 — the install warning is written twice, and the copies have drifted

**Where:** `README.md:281-292` and `README.md:294-304`. The whole paragraph block is repeated
verbatim in its first bullet (lines 283-288 vs 296-300) and nearly verbatim in its second
(289-292 vs 301-304). It is the only duplication in the file.

```
> C:\Python312\python.exe -c "import collections;ls=open('README.md',encoding='utf-8').read().split('\n');c=collections.defaultdict(list);[c[l.strip()].append(i+1) for i,l in enumerate(ls) if len(l.strip())>40];print('duplicate long lines:');[print(v,repr(l[:70])) for l,v in sorted(c.items(),key=lambda kv: kv[1][0]) if len(v)>1]"
duplicate long lines:
[281, 294] 'Two things about that install are worth knowing before you touch it:'
[283, 296] '* **The manifest names a branch; the lockfile names a commit.** The pr'
[284, 297] '`package.json` records `github:vanpipy/dsh-swarm-workflow`, and a git'
[289, 301] '* **The installed copy is hard-linked into the package store.** pnpm l'
[290, 302] 'files instead of copying them, so a file edited in place under'
[291, 303] '`node_modules/dsh-swarm-workflow` is edited in the store too, for ever'
```

No heading is duplicated; this is the only duplicated passage in the 461-line file.

**Do the two copies contradict each other?** Not on substance: both say the manifest names a branch
while the lockfile names the commit, and both warn that pnpm hard-links the installed copy into the
package store. But they give **different advice and one is ungrammatical**:

* `README.md:287-288` — "…to know what runs, and **pin the commit yourself** when you install:
  `github:vanpipy/dsh-swarm-workflow#<commit>`."
* `README.md:299-300` — "…to know what is installed. **A `pnpm update` moves the pin.**"
* `README.md:292` — "Change the checkout, **not** the installed copy."
* `README.md:304` — "Change the checkout, **never** the installed copy."
* `README.md:299` — "The commit that is really runs is pinned in `pnpm-lock.yaml`" (broken English).

Both blocks also sit directly after `README.md:277-279`, which already tells the reader how to move
to a newer commit, so the reader meets the same advice three times with two different endings.

**Why material:** the duplicated paragraph is the one place a new user is warned about the two
sharpest edges of the install (a branch-shaped pin and a store-wide hard link). Two copies means one
of them will be edited and the other will not.

**Would the tree look different if this finding were absent?** The paragraph would appear once, with
one ending, and the file would contain no duplicated line pair.

**No test catches it:**

```
> Select-String -Path test\*.mjs -Pattern "duplicat"
test\method.test.mjs:967: ... so a section that was removed, renumbered or
```

The only hit is a comment about the *skill core's* section-duplication guard (F-01/F-02) — there is
no README-duplication guard anywhere in the suite.

---

## F2 — `.agents/` is untracked **and** unignored, while the doctrine says it is the record of record

**State:**

```
> git status --short
?? .agents/

> Get-Content .gitignore
node_modules/
```

The repository's `.gitignore` has exactly one line. `.agents/` is not in it, so git neither tracks nor
ignores it — it is reported as one untracked blob of **91 files / 1,753,407 bytes** at the time of the check
(`.agents/decisions` 9, `.agents/probes` 1, `.agents/reports` 68, `.agents/requirements` 12 — that
breakdown is from a walk taken minutes earlier; the total moves while other lanes are writing their
own reports: the earlier walk counted 90 files / 1,729,857 bytes).

**The conflict with the bundle's own doctrine.** `README.md:203-209`:

> **Where the work is written down.** Everything a work item produces is written into the `.agents`
> directory of the workspace it targets: `.agents/requirements/<work-item>.md` … `.agents/decisions/<date>-<slug>.md`
> … `.agents/reports/<work-item>-<lane>.md`.

So the README tells every lane to put its requirement, decision and report evidence in `.agents/` of
the workspace — and the bundle's own workspace is exactly such a `.agents/`. The repository then keeps
that same class of record tracked (`docs/validation/**` — 100+ tracked files of audit rounds and
verification reports), which is the practice the untracked `.agents/` contradicts.

**Concrete risk (both directions):**

* `git add -A` in this bundle commits 1.75 MB of lane working artefacts that are not product.
* `git clean -fd` (or a fresh clone of the repo) **deletes the requirement set, the decision log and
  every lane report** — the evidence the doctrine names as durable.

**Minimal fix (deliberately NOT applied):** either add `.agents/` to `.gitignore`, or track it
deliberately. The package side is already correct: `package.json`'s `files` allowlist does not name
`.agents/`, so the record set never ships to an install (confirmed by the pack listing in F11).

---

## F3 — the "package ships what an install needs" guard is a hand-written list of three paths

`test/method.test.mjs:925-962`:

```js
const packagedFiles = Array.isArray(packageJson.files) ? packageJson.files : []
const PACKAGED_PATHS = [
  'docs/host-adaptation.md',
  'docs/host-adaptation.json',
  'tools/check-policy-sync.ps1',
]
const ships = (files, path) =>
  files.some((entry) => entry === path || (entry.endsWith('/') && path.startsWith(entry)))

check('inventory: the package ships the record and the guard', () => { … })
check('inventory: the paths the package names exist on disk', () => { … })
```

**The smell (reviewer craft §4): duplicated logic that will drift.** The allowlist is read from
`package.json` (`:932-935`), but the *set of paths that matter* is a second, hand-maintained copy at
`:936-940`. The two are checked against each other for three paths only.

**The check that cannot fail.** The two checks answer exactly:

1. do these three paths appear in `package.json`'s `files`? and
2. do these three paths exist on disk?

Nothing answers the questions a reader of that section title would expect:

* Is every **runtime** file in the allowlist? (i.e. disk → allowlist, the direction that loses
  files). The allowlist has 14 entries; the guard looks at 3.
* Does the allowlist still name what the code opens? (`prompt-overlay.md`, `swarm-prompt.md`,
  `skills/`, `locale/*.json`, `icon.svg` are never considered.)
* Does an allowlist entry that names a **directory** actually contain the file the code needs?

**Would the tree look different if this finding were absent?** If `package.json`'s `files` lost
`"skills/"`, `"locale/*.json"` or `"prompt-overlay.md"`, the suite would still print
`PASS inventory: the package ships the record and the guard` and
`PASS inventory: the paths the package names exist on disk`, and `node test/run.mjs` would still exit
0 — while an install would arrive without the skill files or without the composed policy.

---

## F4 — the `files` allowlist does not govern `npm publish` (the package is private)

`package.json` carries `"private": true`, so `npm publish` is refused outright; the `files` array
governs only the pack that pnpm builds when it installs the git dependency. `README.md:279` says "To
move to a newer commit, **publish it** and run the install command again", which is ambiguous: the
install route the same README describes (`README.md:277-278`, `README.md:284`) is a git dependency
(`github:vanpipy/dsh-swarm-workflow`), which moves by pushing a commit, not by publishing a package.

Not a shipping defect (the git-dependency pack does honour `files`, see F11) — a wording defect that
tells the reader to take an action the private package cannot take.

---

## F5 — `locale/*.json` and `icon.svg` ship, but no code path reads them

```
> Select-String -Path index.js,client.js -Pattern "locale" -SimpleMatch
(no output)
```

`README.md:362` states the situation openly: "the card renders the English literals today, so the
locale files are carried for the face that is not wired up yet and **no code path reads them**".
`test/client-registration.test.mjs:138-141` even pins the absence (`toolview.options.locale === undefined`).

So the two locale files (530 B) and `icon.svg` (413 B) are carried on every install for a face that
does not exist yet. The risk is not size but drift: `locale/zh.json` is a second, hand-maintained
copy of the plugin's Chinese strings, with nothing comparing it to the strings the card actually
renders — the classic "the file that is not read" smell (reviewer craft §4). It is currently
consistent; nothing keeps it consistent.

---

## F6 — the locale files and `icon.svg` are not byte-pinned, unlike every composed markdown

```
> git ls-files --eol -- README.md prompt-overlay.md runtime-note.md swarm-prompt.md index.js icon.svg locale/en.json locale/zh.json …
i/lf    w/lf    attr/-text            	README.md
i/lf    w/crlf  attr/                 	icon.svg
i/lf    w/crlf  attr/                 	index.js
i/lf    w/crlf  attr/                 	locale/en.json
i/lf    w/crlf  attr/                 	locale/zh.json
i/lf    w/lf    attr/-text            	prompt-overlay.md
i/lf    w/lf    attr/-text            	runtime-note.md
i/lf    w/lf    attr/-text            	skills/swarm-engineering/languages/python.md
i/lf    w/lf    attr/-text            	skills/swarm-engineering/shared.md
i/lf    w/lf    attr/-text            	skills/swarm-engineering/swarm-engineering.md
i/lf    w/lf    attr/-text            	swarm-prompt.md

> git config --get core.autocrlf
true
```

`.gitattributes` pins the bytes of everything that is composed into a prompt; `locale/*.json`,
`icon.svg` and `index.js` are not pinned, so a Windows checkout rewrites their line endings
(`w/crlf`) and two checkouts of the same commit do not hold the same bytes. Today nothing composed
into a prompt is affected — that is why this is non-blocking — but the bundle's own `.gitattributes`
comment states the principle it applies to the policy files ("a fresh clone of this bundle on a
Windows host turns them into CRLF and the bundle no longer carries the user's text verbatim"), and
the locale files are user-facing text that would deserve the same treatment the moment they are
rendered.

---

## F7 — the shipped adaptation record has one bare-LF terminator

```
> C:\Python312\python.exe -c "b=open(r'docs/host-adaptation.json','rb').read();…"
size 24153
CRLF 313 lone LF 1 lone CR 0
first CRLF offsets [1, 44, 97, 130, 199, 234, 254, 278, 334, 399, 513, 624]
utf8 True bom False
json parse OK
```

The lone bare LF is on **line 314**, the last line of the file, which is why git reports the working
tree as `w/mixed` (`git ls-files --eol -- docs/host-adaptation.json` → `i/lf  w/mixed  attr/`).
The file still parses as JSON and the drift guard is not affected — `tools/check-policy-sync.ps1`
normalises CRLF before splitting (`:206`, `:231`, `:243`, all `-replace "\`r\`n", "\`n"`), and a bare
LF is already the normalised form. Cosmetically it is a stray byte in a shipped file.

---

## F8 — `locale/zh.json` is **sound**; the mojibake was a console artefact (R9a answered)

```
> C:\Python312\python.exe -c "import json;b=open(r'locale/zh.json','rb').read();print('zh size',len(b),'bom',b[:3]==b'\xef\xbb\xbf');t=b.decode('utf-8');print('zh utf8 decode OK');print('zh U+FFFD present',('\ufffd' in t));d=json.loads(t);print('zh json parse OK keys',list(d.keys()));print('zh title',d['meta']['title'].encode('unicode_escape').decode());print('zh desc',d['meta']['description'].encode('unicode_escape').decode()[:120])"
zh size 261 bom False
zh utf8 decode OK
zh U+FFFD present False
zh json parse OK keys ['meta']
zh title Swarm \u5de5\u4f5c\u6d41
zh desc \u63d0\u4f9b\u96c6\u7fa4\u7f16\u6392\u7b56\u7565\uff1a\u628a\u4f1a\u8bdd\u7684\u4e3b\u667a\u80fd\u4f53\u63d0\u793a\u4e3a
```

The title decodes to `Swarm 工作流` and the description to
`提供集群编排策略：把会话的主智能体提示为 Coordinator，…` — correct Chinese. No BOM, no U+FFFD, no
invalid byte, and the JSON parses to one key (`meta`).

The mojibake is reproduced and explained by the console, not by the file:

```
> (Get-Content -Raw locale/zh.json) -match '宸ヤ綔'
True
> (Get-Content -Raw -Encoding UTF8 locale/zh.json) -match '工作流'
True
> (Get-Content -Raw locale/zh.json).Contains([char]0xFFFD)
False
```

PowerShell 5.1's default ANSI code page (CP936) reads the UTF-8 bytes of `工作流` as `宸ヤ綔`; the
trailing `?` in the coordinator's dump is the console substituting the third byte of `流` (`E6 B5 81`),
which is unpaired under CP936. Neither reading produces a U+FFFD, so nothing was ever corrupted on
disk.

`locale/en.json` is equally sound: 269 B, no BOM, pure ASCII, parses.

---

## F9 — `.gitattributes` covers everything the bundle composes (R9e answered: no gap)

```
> git check-attr text -- prompt-overlay.md swarm-prompt.md runtime-note.md README.md skills/swarm-engineering/{swarm-engineering,shared,developer,tester,reviewer}.md skills/swarm-engineering/languages/{python,java,go,typescript,rust}.md docs/host-adaptation.md docs/host-adaptation.json test/method.test.mjs
prompt-overlay.md: text: unset
swarm-prompt.md: text: unset
runtime-note.md: text: unset
README.md: text: unset
skills/swarm-engineering/swarm-engineering.md: text: unset
skills/swarm-engineering/shared.md: text: unset
skills/swarm-engineering/developer.md: text: unset
skills/swarm-engineering/tester.md: text: unset
skills/swarm-engineering/reviewer.md: text: unset
skills/swarm-engineering/languages/python.md: text: unset
skills/swarm-engineering/languages/java.md: text: unset
skills/swarm-engineering/languages/go.md: text: unset
skills/swarm-engineering/languages/typescript.md: text: unset
skills/swarm-engineering/languages/rust.md: text: unset
docs/host-adaptation.md: text: unspecified
docs/host-adaptation.json: text: unspecified
test/method.test.mjs: text: unspecified
```

`text: unset` is the `-text` attribute in effect (git reports `-text` as `unset`). The set of files
the bundle composes into a prompt or registers as a skill is exactly: the three user-owned policy
files, `runtime-note.md`, the skill file `skills/swarm-engineering/swarm-engineering.md` and the nine
craft files — **all 14 are `-text`**, and `git ls-files --eol` confirms `attr/-text` with `w/lf` for
each. `README.md` is pinned as well (not composed, but it is user-facing text and the attribute file
says so).

`docs/host-adaptation.md` and `docs/host-adaptation.json` are **not** pinned, but neither is composed
into a prompt nor registered as a skill, so they fall outside the stated criterion. Their mixed
line endings (F7) do not reach the drift guard, which normalises CRLF before comparing.

---

## F10 — every cheap README numeric claim is true (R9f answered: no mismatch)

| claim | where | reality | how it was checked |
|---|---|---|---|
| "11 suites" | `README.md:380` | 10 test suites + the policy self-check as step 11 = 11 | `node test/run.mjs` printed `ALL SUITES PASSED (11 suites, 749 checks)`, exit 0; `test/run.mjs` computes `suites.length + 1` |
| "The eleventh step is the policy self-check" | `README.md:399` | true | the run prints `10 test suites, 749 checks executed (the policy self-check is step 11 of 11 …)` and then `ALL SUITES PASSED (11 suites, 749 checks)` |
| "nine craft files" | `README.md:401`, `README.md:432` | `skills/swarm-engineering/` holds 10 `.md` files: 9 craft + the skill file | directory listing; the suite's own `craft count` check also passes |
| "the three shipped policy files" | `README.md:21-23`, `.gitattributes` header | `prompt-overlay.md`, `swarm-prompt.md`, `skills/swarm-engineering/swarm-engineering.md` | `git check-attr` (F9); `tools/check-policy.mjs:9,31` points at `tools/check-policy-sync.ps1`, and `package.json`'s `check:policy` script invokes that wrapper |
| "section 0 … and then the same nineteen topics" per language file | `README.md:151-152` | each of the five language files has 20 `##` headings numbered 0…19 | heading-structure scan (titles only) |
| "the three checks and the twelve shared pieces" | `README.md:401-402` | `shared.md` §2 has 3 `###`, §3 has 12 `###` | heading-structure scan |
| Developer 6 / Tester 6 / Reviewer 7 sections | `README.md:139-141` | 6 / 6 / 7 `##` headings | heading-structure scan |
| "three test beds" | `README.md` (develop section) | `docs/validation/{swarm-lab,craft-lab,mixed-lab}` exist and the suite's own check on that number passes | suite green |

The suite is green as of this lane: `node test/run.mjs` → `ALL SUITES PASSED (11 suites, 749 checks)`,
exit 0, with the policy self-check reporting `RESULT: CLEAN - every comparison the self-check made
agreed`.

---

## F11 — the `files` allowlist matches the disk; nothing runtime is missing

```
> npm pack --dry-run
npm notice package: dsh-swarm-workflow@2.0.0
npm notice filename: dsh-swarm-workflow-2.0.0.tgz
npm notice package size: 769.3 kB
npm notice unpacked size: 2.5 MB
npm notice total files: 168
```

Present in the pack: `index.js`, `client.js`, `cordis.patch.yml`, `icon.svg` (413 B),
`locale/en.json` (269 B), `locale/zh.json` (261 B), `prompt-overlay.md` (34.3 kB),
`runtime-note.md` (24.0 kB), `swarm-prompt.md` (8.5 kB), all ten `skills/**/*.md`, every `test/**`
file, `tools/check-policy-sync.ps1` (58.5 kB) + `tools/check-policy.mjs` (3.8 kB), and `docs/**`.
Absent, correctly: `.agents/` (the working record set must not ship).

Every entry of the allowlist exists on disk, and every file the runtime opens is in the allowlist.
The only files on disk that are not in the allowlist are `.gitattributes`, `.gitignore` and
`README.md` — and `README.md` ships anyway (npm always includes it; the pack listing shows
`26.9kB README.md`).

---

## Not covered

* **No prose read of the shipped markdown**, by instruction: `prompt-overlay.md`, `swarm-prompt.md`,
  `runtime-note.md`, `skills/**` and `docs/validation/**` were not opened. Where this report
  mentions them, it uses only heading titles and byte-level attributes.
* **No canonical-repository comparison.** The guard's canonical half is skipped on this host
  (`canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)`), so
  "does the bundle still agree with the canonical policy" was not checked — only that the
  bundle-local self-check is clean.
* **`cordis.patch.yml` semantics were not traced** into the host's plugin loader; only its content
  (71 B, one `insert` row for `swarm-workflow` / `dsh-swarm-workflow`) and its presence in the pack
  were checked.
* **The `client.js` card's runtime behaviour** (what it renders in the Web GUI) was not exercised;
  the locale claim rests on the absence of the string `locale` in `index.js` and `client.js` and on
  `test/client-registration.test.mjs:138-141`.
* **The `docs/host-adaptation.json` record's semantic content** was not reviewed (only its encoding,
  line endings and JSON validity).
* **Target-set changes** (outside the frozen list, disclosed): `test/run.mjs` (named by R9f),
  `test/method.test.mjs` lines 915-984 only, `test/encoding.test.mjs`, `tools/check-policy.mjs`
  (grep + head), `tools/check-policy-sync.ps1` (grep for CRLF handling), `cordis.patch.yml`,
  `npm pack --dry-run`, and a heading-title-only structural scan of `skills/**/*.md`. No prose of
  the shipped markdown was read.
* **The `docs/validation/**` trees** were not inspected (100+ tracked files); the pack listing shows
  them shipping, which raises the question of whether a 2.5 MB package of historical audit reports
  belongs in a plugin install — **not assessed**, because that directory is out of scope.
* Evidence budget: 24 tool calls allowed; **13 investigation calls used** (plus 3 context-management
  calls and the report write).
