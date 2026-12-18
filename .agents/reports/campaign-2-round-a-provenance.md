# Campaign 2, round A — supply-chain identity of the installed plugin

Requirement: **task-61 / V2-01** (`.agents/requirements/campaign-2.md:30-39`).
Board task: **task-61** — "R8: the drift guard" family, campaign-2 round A.
Lane: Tester (sync-checker). Reference tree: `D:\project\dsh-plugins\dsh-swarm-workflow`.
Subject: `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (read-only).
Canonical: `D:\project\lazible-jcode` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` (read-only, untouched).

---

## 1. Verdict

| # | The check V2-01 names | Verdict | The one command that proves it |
|---|---|---|---|
| 1 | blob-equality sweep of the installed tree against `git ls-tree -r 98b187a` | **MET** | `node %TEMP%\dsh-c2rA\probe.mjs <installed> <ls-tree.txt> <package.json>` → `matched: 168 / mismatched: 0`, `RESULT: IDENTICAL`, exit **0** |
| 2 | report repo-only and installed-only files | **MET** | same run → `repo-only: 2` (`.gitattributes`, `.gitignore` — both expected, see §2.3), `installed-only: 0`, `repo-only unexpected: 0` |
| 3 | the profile `package.json` spec | **MET** (with a note, F-1) | `Get-Content C:\Users\leroy\.dsh\profiles\desktop\package.json -Raw` → `"dsh-swarm-workflow": "github:vanpipy/dsh-swarm-workflow"`, and `dsh.profile.bundles` still lists `dsh-swarm-workflow` |
| 4 | the lockfile pin | **MET** | `Select-String …\pnpm-lock.yaml -Pattern dsh-swarm-workflow` → the tarball URL ends `/tar.gz/98b187a0f3012a2e5bad1558ef3698e00c91f822` in the importers, packages and snapshots sections, with `integrity: sha512-jxFnon…` |
| 5 | the summary digest | **MET** for my own digest (algorithm stated below); the digest published in the brief is **UNVERIFIED** (F-2) | `node %TEMP%\dsh-c2rA\dvariants.mjs …` → 12 serialisations tried, none reproduces `2F9343242E959565178D071DEA0F00C6EDF75CBFEF2B950905D179EBDE719536` |
| 6 | the file set matches what the package's `files` allowlist intends | **MET** | the sweep's allowlist pass → `not intended: 0`; the only two installed paths outside `files` are `package.json` and `README.md`, both always shipped by the packer |
| 7 | negative proof: the sweep fails when one installed byte differs | **MET** | the same probe on a `%TEMP%` copy with one byte changed → `MISMATCH skills/swarm-engineering/shared.md`, `matched: 167`, `RESULT: DIVERGED`, exit **1** (the clean run exits **0**) |
| 8 | the shipped copy is clean (nothing in this round mutated it) | **MET** | the sweep re-run at the end of the round → exit **0**, `168 files / 2,485,085 bytes`, unchanged |

**Conclusion.** The installed package **is** the pushed commit `98b187a`, byte for byte: all 168
shipped files hash to their git blob, no installed file is unaccounted for, no shipped file is
outside the `files` allowlist, and the lockfile pins that exact commit. The only files the
package deliberately does not ship are `.gitattributes` and `.gitignore`, and npm never ships a
dotfile the allowlist does not name. Three findings are open, none of them a divergence
(F-1 Non-blocking, F-2 Non-blocking, F-3 Non-blocking, F-4 Out of scope).

---

## 2. Commands, verbatim, with the output

### 2.1 The measurements (target list 1-5)

```powershell
$installed = 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow'
$files = Get-ChildItem -LiteralPath $installed -Recurse -File -Force
$files.Count
(($files | Measure-Object -Property Length -Sum).Sum)
Get-ChildItem -LiteralPath $installed -Force | ForEach-Object { $_.Name }
Get-Content -LiteralPath 'C:\Users\leroy\.dsh\profiles\desktop\package.json' -Raw
Select-String -LiteralPath 'C:\Users\leroy\.dsh\profiles\desktop\pnpm-lock.yaml' -Pattern 'dsh-swarm-workflow' -Context 2,4
Get-Content -LiteralPath 'D:\project\dsh-plugins\dsh-swarm-workflow\package.json' -Raw
git -C 'D:\project\dsh-plugins\dsh-swarm-workflow' ls-tree -r 98b187a | Set-Content -LiteralPath "$scratch\ls-tree.txt" -Encoding UTF8
git -C 'D:\project\dsh-plugins\dsh-swarm-workflow' rev-parse HEAD
```

```
installed_files=168
installed_bytes_total=2485085
docs, locale, skills, test, tools, client.js, cordis.patch.yml, icon.svg, index.js, package.json, prompt-overlay.md, README.md, runtime-note.md, swarm-prompt.md
```

Profile manifest `C:\Users\leroy\.dsh\profiles\desktop\package.json`:

```json
{
  "name": "dsh-profile-desktop",
  "private": true,
  "dependencies": {
    "billion-context": "^0.1.216",
    "dsh-swarm-workflow": "github:vanpipy/dsh-swarm-workflow",
    "graph-memory": "github:adoresever/graph-memory#v1.6.0-beta.17"
  },
  "dsh": {
    "profile": {
      "bundles": [
        "@deepseek-ai/dsh-base",
        "@deepseek-ai/dsh-web-app",
        "billion-context",
        "dsh-swarm-workflow",
        "graph-memory",
        "@deepseek-ai/dsh-experimental-agent-team-profile"
      ]
    }
  }
}
```

Lockfile `C:\Users\leroy\.dsh\profiles\desktop\pnpm-lock.yaml` (the three places that carry the pin):

```
      dsh-swarm-workflow:
        specifier: github:vanpipy/dsh-swarm-workflow
        version: https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/98b187a0f3012a2e5bad1558ef3698e00c91f822
...
  dsh-swarm-workflow@https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/98b187a0f3012a2e5bad1558ef3698e00c91f822:
    resolution: {gitHosted: true, integrity: sha512-jxFnonKMkntqC2oTAYtnTwEk46Sp1vzN3WICa0Qzw10MIiVCI1JEWtJBW5hdQHZWbGX7ckPJoXqGAkhXCUZadw==, tarball: https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/98b187a0f3012a2e5bad1558ef3698e00c91f822}
    version: 2.0.0
...
  dsh-swarm-workflow@https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/98b187a0f3012a2e5bad1558ef3698e00c91f822: {}
```

Reference `package.json` — the `files` allowlist that decides what ships:

```json
"files": ["index.js", "client.js", "cordis.patch.yml", "locale/*.json", "icon.svg", "prompt-overlay.md", "runtime-note.md", "swarm-prompt.md", "skills/", "test/", "docs/", "tools/"]
```

```
ls_tree_lines=170
ref_HEAD=98b187a0f3012a2e5bad1558ef3698e00c91f822
cat_file_98b187a=98b187a0f3012a2e5bad1558ef3698e00c91f822
```

### 2.2 The sweep (the check itself)

```powershell
$node = 'D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
& $node "$scratch\probe.mjs" 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow' "$scratch\ls-tree.txt" 'D:\project\dsh-plugins\dsh-swarm-workflow\package.json'
```

```
  note  package.json (always shipped by the packer)
  note  README.md (always shipped by the packer)
installed dir   : C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow
commit          : C:\Users\leroy\AppData\Local\Temp\dsh-c2rA\ls-tree.txt
installed files : 168
commit blobs    : 170
matched         : 168
mismatched      : 0
installed-only  : 0
not intended    : 0
repo-only       : 2
  REPO-ONLY .gitattributes (npm never ships it - expected)
  REPO-ONLY .gitignore (npm never ships it - expected)
repo-only unexpected : 0
digest(commit)   : B443361901CF396DD41AABD69F4608331140AC31D4716F92E95738517A4BBEFC
digest(installed): DE28B1F9B4E719338467C320D6B12861AC193A23926EE683D88FC5907EF03683
RESULT: IDENTICAL - the installed tree is the commit, file for file
PROBE_EXIT_INSTALLED=0
```

How it compares: for every file in the installed tree it computes the **git blob id**
(`sha1("blob <byte-length>\0" + content)`) and compares it with the blob id `git ls-tree -r
98b187a` reports for the same path. That is a byte-for-byte comparison — a git blob id is the
hash of the file's bytes — and it needs no checkout and no working tree. The same run also
classifies every path against the `files` allowlist (an exact entry, a `*` glob, a `directory/`
prefix, or one of the files the packer always ships: `package.json`, `README.md`, `LICENSE`,
`NOTICE`, `CHANGELOG`).

### 2.3 Which files the package deliberately does not ship, and why

The commit holds 170 blobs; the installed tree holds 168 files. The two that are not shipped are
**`.gitattributes`** and **`.gitignore`**. The reason is npm/pnpm's own rule, not a decision this
package took: a dotfile at the package root is **always excluded from the tarball unless the
`files` allowlist names it explicitly**, and the allowlist
(`index.js, client.js, cordis.patch.yml, locale/*.json, icon.svg, prompt-overlay.md,
runtime-note.md, swarm-prompt.md, skills/, test/, docs/, tools/`) names neither. The sweep reports
them as `repo-only … (npm never ships it - expected)` and counts them as `repo-only unexpected: 0`.

Two files in the installed tree are **not** in the allowlist either, and they are still shipped:
`package.json` and `README.md` — the packer always includes them regardless of `files` ✓ (the
sweep prints them as `note … always shipped by the packer`).

Nothing else is missing and nothing extra is present: `installed-only: 0`, `not intended: 0`,
`repo-only unexpected: 0`. The installed set is exactly the commit's file set minus the two
dotfiles.

### 2.4 The summary digest

The digest I record, with its algorithm stated so it can be recomputed:

> `sha256` over the lines `"<path> <git-blob-sha1>\n"`, one line per file, sorted by path
> (UTF-8, LF line endings, trailing newline after every line).

```
digest(commit)   : B443361901CF396DD41AABD69F4608331140AC31D4716F92E95738517A4BBEFC
digest(installed): DE28B1F9B4E719338467C320D6B12861AC193A23926EE683D88FC5907EF03683
```

The two differ because the commit's set contains the two dotfiles and the installed set does not;
the 168 shared lines are identical, which is the same fact the sweep reports as `matched: 168`.

The digest published in the task brief — `2F9343242E959565178D071DEA0F00C6EDF75CBFEF2B950905D179EBDE719536`
— **is not reproduced** by any of the twelve serialisations I tried (see F-2):

```
      installed "path sha\n": DE28B1F9B4E719338467C320D6B12861AC193A23926EE683D88FC5907EF03683
      installed "path sha" (no trailing nl): 58A99510A0CC35DA7C866485737F4712F0A2CC02076E58E84D0B744F847554EC
      installed "path:sha\n": 16443EB44C68810AA9F7DBE72358493CBF6321D2E25D2C01945DC0594E98FEE3
      installed "sha  path\n": ECE7F03270CCA10BDC9FDCC04CA1BCE98F619EF14D122189A4E8F3FFAF1D4616
      installed "path\0sha\0": B9EC9981AFDC8933A30A6648F0B1FD0B0D1881C1C36339CBC2F14EF05F9FD2E3
      installed "path sha\r\n": 9C5A236E3572791F1BFD64ED05C0A0460FAB3A58AA3A5EA5EC0118A4F08E2993
      commit   "path sha\n": B443361901CF396DD41AABD69F4608331140AC31D4716F92E95738517A4BBEFC
      commit   "path sha" (no trailing nl): 4FEE18D6E1199C376A0B666760C674ACCC8A5B35D0A2D07206D1DDE2FB01B356
      commit   "path:sha\n": 192CB7C286E3011E4D405D99A5ACE8309F0378E403DD87C3743037827F7727B6
      commit   "sha  path\n": E62F99ED42B67AD356EA80A21A2606957A17B0360D81935C0D1DEA8B2F0D5D29
      installed contents concatenated (sorted): E60DFFF5A5131D3033123C6597B16152A99397CFDEC4916A538D17772D4715CC
      installed contents concatenated (utf8 string): E60DFFF5A5131D3033123C6597B16152A99397CFDEC4916A538D17772D4715CC
published digest reproduced: false
```

### 2.5 The profile manifest and the lockfile pin

* `C:\Users\leroy\.dsh\profiles\desktop\package.json` — the plugin is declared as
  `"dsh-swarm-workflow": "github:vanpipy/dsh-swarm-workflow"` (a **branch** spec — see F-1) and it
  is still listed in `dsh.profile.bundles` ✓, so the profile still loads it.
* `C:\Users\leroy\.dsh\profiles\desktop\pnpm-lock.yaml` — the commit is pinned in three places
  (importers, packages, snapshots) as the codeload tarball URL
  `…/tar.gz/98b187a0f3012a2e5bad1558ef3698e00c91f822`, with `integrity: sha512-jxFnon…` and
  `version: 2.0.0`.
* The installed `package.json` reports `version: 2.0.0` — and because the sweep proved that file
  byte-identical to the commit's blob, the installed manifest and the lockfile's `version:` agree
  by construction ✓.

### 2.6 Hygiene

```
--- canonical (read-only) ---
canonical_status_lines=0
canonical_HEAD=f301fe05eecf69b41913efe00b6f3a33b1c2af1b
--- reference tree ---
reference_status_lines=1
  ?? .agents/
--- installed tree: unchanged? (the sweep is the proof) ---
installed_files_now=168 bytes_now=2485085
```

* the canonical repository: **0 status lines**, HEAD unchanged ✓ (this round never wrote to it);
* the reference tree: **1 status line**, `?? .agents/` — the campaign's own untracked directory,
  which holds this report; **no tracked file was modified** ✓;
* the installed tree: still 168 files / 2,485,085 bytes, and the final sweep (§1 row 8) still
  reports `RESULT: IDENTICAL`, exit 0 ✓ — this round only read it;
* the probe scripts and the throwaway copy lived in `%TEMP%\dsh-c2rA` and were deleted
  (`scratch_exists_after=False`) ✓.

A note for whoever writes to the installed tree next: it is **hardlinked into pnpm's store**, so
a write there would corrupt the store, not just the profile:

```
fsutil hardlink list …\node_modules\dsh-swarm-workflow\index.js
  \Users\leroy\AppData\Local\pnpm\store\v11\files\46\57e592422eab43ce20f1e9b5cf1b5fc9c3bac785e1fa510f14aee640f517ae7a69f100ba35fe8c4193833ccccbd81af522bfd1d1a9c2526b94e61faeee8c27
  \Users\leroy\AppData\Local\pnpm\store\v11\tmp\_tmp_ZWhQFW\index.js
  \Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\index.js
```

---

## 3. Failure proofs

### 3.1 The sweep fails when one installed byte differs (the negative proof V2-01 asks for)

The defect: one byte in one file of a throwaway copy of the installed tree.

```powershell
$copy = "$scratch\copy"
robocopy 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow' $copy /E /NFL /NDL /NJH /NJS /NP
$victim = Join-Path $copy 'skills\swarm-engineering\shared.md'
$bytes = [System.IO.File]::ReadAllBytes($victim)
$bytes[0] = 88                      # one byte: 45 ('-') -> 88 ('X')
[System.IO.File]::WriteAllBytes($victim, $bytes)
& $node "$scratch\probe.mjs" $copy "$scratch\ls-tree.txt" 'D:\project\dsh-plugins\dsh-swarm-workflow\package.json'
```

```
victim_bytes_before=15042 first_byte=45
victim_bytes_after=15042 first_byte=88
  MISMATCH skills/swarm-engineering/shared.md
    commit   53ff9be1df4eda7a77282c9044824466ec54cbfc
    installed f613372d6677c7dd8dda6c50f9160470f73a8db4
matched         : 167
mismatched      : 1
RESULT: DIVERGED - see the lists above
PROBE_EXIT_MUTATED=1
```

The clean run on the untouched installed tree exits **0** with `RESULT: IDENTICAL`; the same
probe on the copy with one changed byte exits **1** and **names the file and both blob ids**.
The check therefore discriminates on a one-byte change — it is not a check that passes whatever
happens.

*(A first attempt at the mutation failed with `The operation '[System.Char] * [System.Int32]' is
not defined.` — the byte was never written, the copy was unchanged, and the probe correctly
reported no mismatch. The mutation was redone with a plain byte assignment; only the second
attempt is the proof above. Recorded because the failed attempt is exactly the shape of a
"negative test that proves nothing".)*

### 3.2 What each check catches

| Check | The defect it catches |
|---|---|
| blob-equality sweep | any shipped byte that differs from the commit — a patched file in the tarball, a file rewritten after install, a wrong commit |
| `installed-only` | a file that the commit does not contain: a leftover in the install directory, a file added by a postinstall step, a stray build artefact |
| `repo-only unexpected` | a file the commit contains and the allowlist intends, but the package failed to ship — an incomplete tarball |
| allowlist pass (`not intended`) | a file the package ships that its own `files` allowlist does not intend — an accidental leak (a key, a private file) |
| profile manifest | the plugin dropped from `dsh.profile.bundles`, or its spec changed — the package would stop loading, or would load from somewhere else |
| lockfile pin | the install resolving to another commit — the "reinstall pinned 98b187a" claim silently false |
| summary digest | a change in the file set or in any file's content that the eyeball missed — one number to compare between two machines |

---

## 4. Findings

**F-1 — Non-blocking — the profile manifest pins a branch, not the commit; the lockfile is the
only commit pin.**
`C:\Users\leroy\.dsh\profiles\desktop\package.json` line 7:
`"dsh-swarm-workflow": "github:vanpipy/dsh-swarm-workflow"`. The commit
`98b187a0f3012a2e5bad1558ef3698e00c91f822` appears only in
`C:\Users\leroy\.dsh\profiles\desktop\pnpm-lock.yaml` (the tarball URL in the importers, packages
and snapshots sections). Why it matters: the manifest alone does not make the install
reproducible — a `pnpm update` in the profile re-resolves the branch and can move the plugin to a
newer commit without any change to the manifest. What catches it: this round's sweep (a moved
commit would show up as mismatched blobs) and the lockfile's `integrity:` value. Not fixed here —
the profile belongs to the Lead and the round is read-only.

**F-2 — Non-blocking — the summary digest published in the brief is not reproducible; the
algorithm behind it is not specified anywhere I can reach.**
The brief gives `2F9343242E959565178D071DEA0F00C6EDF75CBFEF2B950905D179EBDE719536` as "the
summary digest (path + blob-sha1 list, sha256)". Twelve serialisations of that description
(§2.4) reproduce nothing of the sort; the closest thing I can state is my own digest with its
algorithm written down (`digest(installed) = DE28B1F9…`). V2-01 does not fix a digest algorithm,
so this is not a divergence from the commit — it is a value that cannot be checked against the
one number the campaign will quote. **UNVERIFIED**: which algorithm produced the published
number.

**F-3 — Non-blocking — the lockfile's `integrity:` hash is over the tarball, and the tarball is
not kept, so the chain from the lockfile to the installed files is closed by this round's sweep
rather than by the hash.**
`pnpm-lock.yaml` carries `integrity: sha512-jxFnonKMkntqC2oTAYtnTwEk46Sp1vzN3WICa0Qzw10MIiVCI1JEWtJBW5hdQHZWbGX7ckPJoXqGAkhXCUZadw==`,
which is the hash of the **tarball**, not of the unpacked files. pnpm's store keeps the unpacked
files (hardlinked into the profile, §2.6) and does not retain the tarball, so that hash cannot be
re-verified from what is on this machine. The link is instead closed by proof: the installed bytes
equal the commit's blobs, and the commit's blobs are what the published tarball was built from.
**UNVERIFIED**: the tarball's own sha512 against the lockfile (no network access is allowed by
the shared constraints, and the tarball is not on disk).

**F-4 — Out of scope — the installed tree is hardlinked into pnpm's store.**
Evidence in §2.6 (`fsutil hardlink list`). This is not a defect in the package; it is the reason
the shared constraint "the installed tree is read-only" is real: a write to the installed copy
would also change pnpm's store copy for every other project that uses this version. Reported so
the Lead knows the constraint is not theoretical.

No **Blocking** and no **Material** finding.

---

## 5. Not covered

* **The tarball's `integrity:` sha512** (F-3) — the tarball is not on disk and no network access
  is allowed; unverifiable in this round.
* **The digest published in the brief** (F-2) — the algorithm behind it is unknown; 12
  serialisations were tried and none matched. What *is* covered: my own digest, stated with its
  algorithm, and the equality it encodes.
* **The tarball as published by GitHub** — no network access; the comparison is between the
  installed tree and the local commit `98b187a`, whose sha1 the lockfile's tarball URL carries.
* **The other profiles** — only the `desktop` profile was read; whether the `headless` profile
  carries the plugin is round H's question (V2-08), not this round's.
* **The reference tree's uncommitted state** — the tree carries `?? .agents/` and whatever the
  other lanes have in flight; this round did not attribute any of it and changed none of it.
* **A version tag** — `git tag --points-at 98b187a` returns 0 and the repository has no tags at
  all, so "the pushed commit" is identified by sha, not by a release tag. Nothing to check.
* **The installed package's runtime behaviour** — this round is provenance only; whether the
  installed bytes still do the right thing is rounds C-G.

---

## 6. Requirement id and board task id

* Requirement: **task-61 / V2-01** — "The installed package is exactly the pushed commit
  `98b187a` — every shipped file equals its git blob, the file set matches what the package's
  `files` allowlist intends, and the profile manifest and lockfile pin that commit."
  (`.agents/requirements/campaign-2.md:30-39`).
* Board task: **task-61** (claimed at revision 2; completed at revision 3).
* Lane: Tester (`sync-checker`). Report written by the lane; the reference tree, the installed
  tree and the canonical were not modified.

### Appendix — the probe (so the check can be re-run)

`%TEMP%\dsh-c2rA\probe.mjs` (deleted with the scratch; reproduced here):

```js
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const [installedDir, lsTreeFile, packageJsonFile] = process.argv.slice(2);
const blobSha1 = (buf) => createHash('sha1')
  .update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`, 'ascii'), buf])).digest('hex');

const commit = new Map();
for (const line of readFileSync(lsTreeFile, 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue;
  const tab = line.indexOf('\t');
  if (tab < 0) continue;
  commit.set(line.slice(tab + 1).trim(), line.slice(0, tab).split(/\s+/)[2]);
}
const installed = new Map();
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    const rel = relative(installedDir, full).split(sep).join('/');
    if (e.isDirectory()) walk(full);
    else if (e.isFile()) installed.set(rel, blobSha1(readFileSync(full)));
  }
};
walk(installedDir);

const pkg = JSON.parse(readFileSync(packageJsonFile, 'utf8'));
const allowlist = Array.isArray(pkg.files) ? pkg.files : [];
const ALWAYS = ['package.json','readme','readme.md','license','licence','notice','changelog'];
const intendedBy = (path) => {
  const lower = path.toLowerCase();
  if (ALWAYS.includes(lower)) return 'always shipped by the packer';
  for (const entry of allowlist) {
    if (entry.endsWith('/')) { if (path.startsWith(entry)) return `files: ${entry}`; continue; }
    if (entry.includes('*')) {
      const rx = new RegExp('^' + entry.split('*').map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
      if (rx.test(path)) return `files: ${entry}`;
      continue;
    }
    if (path === entry) return `files: ${entry}`;
  }
  return null;
};

const mismatched = [], installedOnly = [], notIntended = [];
for (const [path, sha] of installed) {
  if (!commit.has(path)) installedOnly.push(path);
  else if (commit.get(path) !== sha) mismatched.push({ path, expected: commit.get(path), actual: sha });
  if (!intendedBy(path)) notIntended.push(path);
}
const repoOnly = [...commit.keys()].filter((p) => !installed.has(p));
const repoOnlyUnexpected = repoOnly.filter((p) => intendedBy(p) !== null);

const digestOf = (map) => {
  const h = createHash('sha256');
  for (const path of [...map.keys()].sort()) h.update(`${path} ${map.get(path)}\n`, 'utf8');
  return h.digest('hex').toUpperCase();
};

console.log(`installed files : ${installed.size}`);
console.log(`commit blobs    : ${commit.size}`);
console.log(`matched         : ${[...installed.keys()].filter((p) => commit.has(p) && commit.get(p) === installed.get(p)).length}`);
console.log(`mismatched      : ${mismatched.length}`);
for (const m of mismatched) console.log(`  MISMATCH ${m.path}\n    commit   ${m.expected}\n    installed ${m.actual}`);
console.log(`installed-only  : ${installedOnly.length}`);
console.log(`not intended    : ${notIntended.length}`);
console.log(`repo-only       : ${repoOnly.length}`);
for (const p of repoOnly) console.log(`  REPO-ONLY ${p} (${intendedBy(p) ? 'the allowlist intends it - UNEXPECTED' : 'npm never ships it - expected'})`);
console.log(`repo-only unexpected : ${repoOnlyUnexpected.length}`);
console.log(`digest(commit)   : ${digestOf(commit)}`);
console.log(`digest(installed): ${digestOf(installed)}`);
const clean = mismatched.length === 0 && installedOnly.length === 0 && notIntended.length === 0 && repoOnlyUnexpected.length === 0;
console.log(clean ? 'RESULT: IDENTICAL - the installed tree is the commit, file for file'
                   : 'RESULT: DIVERGED - see the lists above');
process.exit(clean ? 0 : 1);
```
