# Craft gap: `skills/swarm-engineering/languages/python.md`

Read-only audit. Subject: `D:\project\dsh-plugins\dsh-swarm-workflow\skills\swarm-engineering\languages\python.md`
(220 lines, 89 bullets, 20 `##` headings). Companion read: `skills/swarm-engineering/shared.md` §3–§4
(lines 92–295) for the overlap check; one grep of `test/method.test.mjs` for what the suite pins.
Nothing in the repository was modified. This file is the only artefact written.

**How to read this report.** Section map = what the file currently says. Gap table = topics a competent
Python engineer expects and does not find, each with a search anchor over the file (term → hit count).
Weak rules = existing bullets that are inaccurate, incomplete, or would lead a lane to write bad code.
Overlap = bullets that restate `shared.md` without adding Python, and the reverse duplication.

---

## 1. Section map

Line numbers are `python.md`. Bullet counts are the `* ` lines per section (continuation lines excluded).
"floors" = the version markers that section carries (`3.x`, `PEP n`, `from __future__`).

| § | title (verbatim) | lines | bullets | floors | what it actually covers |
|---|---|---|---|---|---|
| 0 | How to use this file | 8–18 | 0 (prose) | — | who owns what; "a brief names the piece"; "everything here is checkable" |
| 1 | The surface: layout, packaging, the version floor | 20–30 | 4 | 3.9, 3.10, `from __future__` | `src/` layout, `pyproject.toml`, the `X \| Y` runtime floor, `python -m`, `__main__` guard, `console_scripts` |
| 2 | Typing | 32–42 | 5 | 3.10 | built-in generics, `X \| None`, `Any`, `Protocol`/`TypedDict`/dataclass, `cast` |
| 3 | Data modelling | 44–52 | 5 | 3.11 | frozen slotted dataclass, `NamedTuple`, `Enum`/`StrEnum`, mutable default, validate at construction |
| 4 | Collections and the standard library | 54–64 | 5 | — | `Counter`/`defaultdict`/`deque`/`namedtuple`, `itertools`/`functools`, `heapq`/`bisect`/`lru_cache`, `pathlib`/`datetime`, `OrderedDict` |
| 5 | Iteration and laziness | 66–74 | 4 | 3.10 | comprehension vs generator, `zip(strict=True)`, `enumerate`, `groupby` sorting trap |
| 6 | Errors | 76–87 | 5 | — | narrow `except`, `raise … from`, custom exception context, `assert` vs `-O`, try-over-check |
| 7 | Resources | 89–96 | 3 | — | `with` everywhere, `contextmanager`/`ExitStack`, `TemporaryDirectory` |
| 8 | Files and paths | 98–106 | 4 | — | `Path`, `read_text(encoding=…)`, atomic write via `os.replace`, `newline=""`, `write_text` trailing newline |
| 9 | The shell and the outside world | 108–115 | 3 | — | `subprocess.run([...], check=True, capture_output=True, text=True)`, `check=True`, `env=` |
| 10 | Time and clocks | 117–121 | 3 | — | `datetime.now(timezone.utc)`, `monotonic` vs `time`, "now" as an argument |
| 11 | Concurrency | 123–132 | 5 | — | `threading` vs `multiprocessing`/GIL, `asyncio`, `concurrent.futures`, no shared list, blocking call in a coroutine |
| 12 | Testing | 134–145 | 6 | — | `unittest`/`pytest`, `tmp_path`, `unittest.mock`, `parametrize`/`subTest`, determinism, assert on behaviour |
| 13 | The command line | 147–153 | 4 | — | `argparse`, one verb per subcommand, exit 0 / documented non-zero, usage line, `--json` |
| 14 | Performance | 155–161 | 4 | 3.10 | `cProfile`/`timeit`, `__slots__`/`dataclass(slots=True)`, string `+=`, algorithmic wins |
| 15 | Style, naming and docstrings | 163–172 | 4 | PEP 8 | naming conventions, underscore/name-mangling, docstring contract, keep the docstring true |
| 16 | Dependencies and environments | 174–179 | 3 | — | declare in `pyproject.toml`, lock file, one environment per project, unexplained dependencies |
| 17 | Logging and diagnostics | 181–188 | 4 | — | `logging.getLogger(__name__)`, configure once, `logger.exception`, no `print`, `warnings.warn` |
| 18 | Security | 190–201 | 5 | — | `secrets`, `hmac`/`hashlib`, `ast.literal_eval` vs `eval`, `json` vs `pickle`, `tempfile`, path containment |
| 19 | The common traps | 203–220 | 13 | — | checklist of shipped bugs: mutable default, late binding, `is`/`==`, shadowed builtin, bare `except`, `== None`, mutate-while-iterating, eager `dict.get` default, naive `datetime.now`, `float` money, `OSError` mislabelled, module-level mutable state, `== True` |

**Totals.** 20 headings (1 usage + 19 numbered). 89 bullets. Only **five** sections carry a version
floor (1, 2, 3, 5, 14). The **newest** floor anywhere in the file is **3.11** (`StrEnum`, line 49);
"3.12" → 0 hits, "3.13" → 0 hits, "PEP 695" → 0 hits. Fourteen sections carry no floor at all.

**Shape consequence.** `test/method.test.mjs` pins the python file's §0 + nineteen numbered sections by
title and order (`method.test.mjs:343-346`, `:444`), requires every section to carry at least one rule
(`:449`), and requires the README index to name every section title (`:746-756`). The section *titles*
are not pinned as a fixed list beyond that, but adding a §20 would break `:444` and the README index.
⇒ **Every gap below is placed inside an existing section.** No shape change is proposed; none is needed.

---

## 2. Gap table

Absence evidence is a case-sensitive search over the whole of `python.md` (220 lines). "term → hits".
Where a partial match exists it is named in the evidence cell — nothing is asserted absent that has a hit.
Priority: **high** = it changes the code a lane writes or lets a shipped bug through; **medium** = it
regularly surprises; **low** = taste. Kind: *trap* (has shipped) / *idiom* / *floor* (version floor).

⭐ = recommended first batch (top 5).

| # | topic | bug class it prevents | absence evidence (term → hits) | priority | kind | target § | +bullets |
|---|---|---|---|---|---|---|---|
| G-01 ⭐ | The tools of record: a formatter/linter/type-checker run from `pyproject.toml` | A lane hands back code no checker ever looked at; annotation and style debt ships | `ruff`→0, `mypy`→0, `pyright`→0, `black`→0. `shared.md:258` (TS: "a formatter and a linter are the record") and `shared.md:269` (Rust: "`clippy` and `rustfmt` are the check of record") name theirs; the python file names none | high — it changes what every lane runs before reporting; the python file is the only language file with no named tool | idiom | §16 (cross-ref §15) | 2–3 |
| G-02 ⭐ | `asyncio.TaskGroup` (3.11+), `ExceptionGroup` / `except*` | One failing child in a fan-out silently cancels the others, and the partial failures are lost | `TaskGroup`→0, `ExceptionGroup`→0, `except*`→0; `asyncio`→1 hit (line 127, one bullet, no fan-out semantics) | high — §11 is the concurrency section and has no rule about task orchestration at all | floor + idiom | §11 | 3 |
| G-03 | `asyncio.timeout()` / `wait_for` cancellation; `asyncio.to_thread` for blocking calls | A hung await hangs the whole service; a blocking call stalls the loop that was supposed to multiplex | `asyncio.timeout`→0, `wait_for`→0, `to_thread`→0, `run_in_executor`→0. Partial: line 131-132 says "Push it to an executor" without naming one | high | idiom + floor | §11 | 2–3 |
| G-04 ⭐ | `multiprocessing` start method: the spawn method re-imports the module, so the `__main__` guard is load-bearing | The child re-runs the program; the process tree forks forever | `spawn`→0; `multiprocessing`→1 hit (line 125). Partial: the guard **is** stated at line 27-28 ("guard the entry point with `if __name__ == \"__main__\":`") but §11 never connects it to `multiprocessing` | high — a shipped-bug class, and the file already owns half the rule in another section | trap | §11 (cross-ref §1) | 2 |
| G-05 ⭐ | `isinstance(x, T)` vs `type(x) == T` | A subclass instance is rejected because the check compared the exact type | `isinstance`→0 hits over the file; "type" occurs only in generic prose (e.g. line 37 "type the boundary", line 39 "describes behaviour") | high — canonical shipped trap, and §19 is explicitly the list of shipped bugs | trap | §19 (cross-ref §6) | 1 |
| G-06 ⭐ | `list.sort()` sorts in place and returns `None`; `sorted()` returns a new list | `result = items.sort()` assigns `None` and the code continues on a silently empty value | `sort(`→0, `sorted(`→0 hits | high — invisible until the value is used | trap | §19 (cross-ref §4) | 1 |
| G-07 | `bool` is a subclass of `int` (`True == 1`, `isinstance(True, int)` is true) | A flag compared with `== 1` matches a count; a list of flags sums to a number | `bool`→0 hits | medium | trap | §19 | 1 |
| G-08 | Shallow vs deep copy: `list.copy`/`dict.copy`/`copy.copy`/`copy.deepcopy` | A caller mutates a nested structure that the producer still owns (aliasing) | `deepcopy`→0, `copy.copy`→0. The only copy-shaped words are line 41 ("Without a comment naming the invariant") and §3 has no copy rule at all — `shared.md:157` ("Copy at the boundary") has no python reading | high | trap | §3 | 2 |
| G-09 | `__eq__` without `__hash__` makes the class unhashable; `__repr__` for a value object | A value object that worked in a `dict` raises `TypeError: unhashable type` after an `__eq__` is added | `__hash__`→0, `__eq__`→0, `__repr__`→0 | medium | trap | §3 | 2 |
| G-10 | `dataclasses.field(default_factory=…)`, `kw_only=True` (3.10+) | The dataclass cousin of the §19 mutable-default trap: one shared list across every instance | `field(`→0, `kw_only`→0; `dataclass`→3 hits (lines 46, 159, and the §2 mention) | medium | idiom + floor | §3 | 2 |
| G-11 | `collections.abc` protocol types for parameters (`Sequence`, `Mapping`, `Iterable`) | The API demands a `list` where any sequence works, so callers pass a tuple and it breaks | `Sequence`→0, `Mapping`→0, `collections.abc`→0 | high — it changes the shape of every public signature | idiom | §2 (cross-ref §4) | 2 |
| G-12 | `Literal`, `Final`, `Annotated`, `TypeVar`, `runtime_checkable`, `overload` | A status field typed as `str` accepts any string; a constant is reassigned; a protocol is checked without `@runtime_checkable` | `Literal`→0, `Final`→0, `Annotated`→0, `TypeVar`→0, `runtime_checkable`→0, `overload`→0 | medium | idiom | §2 | 3 |
| G-13 | PEP 695 type-parameter syntax / 3.12+ typing | A lane writes 3.12-only syntax into a project whose declared floor is 3.9 | `PEP 695`→0, `3.12`→0, `3.13`→0; the newest floor in the file is 3.11 (line 49) | medium | floor | §2 (cross-ref §1) | 1–2 |
| G-14 | `from __future__ import annotations` defers evaluation, it does not remove the floor | The module imports cleanly on 3.9 and fails at first runtime resolution of the annotation | `from __future__`→1 hit (line 26) — the only mention; `get_type_hints`→0 (not searched, but the word does not appear) | medium | floor | §1 (cross-ref §2) | 1 |
| G-15 ⭐ | `subprocess` hardening: `timeout=`, no `shell=True`, `stdin=DEVNULL`, and the failure payload lives in `CalledProcessError.stderr` | A hung child hangs the lane forever; a shell string lets an argument inject a command; with `capture_output=True` + `check=True` the output is lost before you can read it | `timeout=`→0, `shell=True`→0, `CalledProcessError`→0; `shell`→2 hits (line 108 title, line 111 rule), `subprocess`→1 (line 110) | high — §9 is three bullets and covers none of these | trap | §9 | 3 |
| G-16 | `argparse` mechanics: `add_subparsers(required=True)`, usage error ⇒ exit code 2, `parser.error`, `--version` | The CLI exits 0 on a usage error, or the subcommand is optional and the tool silently does nothing | `add_subparsers`→0, `required=`→0, `parser.error`→0, `SystemExit`→0, `sys.exit`→0; `argparse`→1 (line 149) | medium | idiom | §13 | 3 |
| G-17 | CLI lifetime: `KeyboardInterrupt` / `SIGTERM` handling, and what the exit code is on interrupt | Ctrl-C leaves a half-written file or an orphaned child process | `KeyboardInterrupt`→0, `SIGTERM`→0, `signal`→0, `interrupt`→0; `exit`→1 hit (line 112, inside the `check=True` bullet) | medium | trap | §13 (cross-ref §9) | 2 |
| G-18 | Untrusted input beyond `pickle`: `yaml.safe_load`, `zipfile` extraction (archive member path traversal), `sqlite3` parameter binding | Code execution, or a write outside the target directory, from a file the outside world supplied | `yaml`→0, `zipfile`→0, `sqlite`→0; partial: lines 196-197 cover only `eval`/`ast.literal_eval` and `pickle`/`json` | high — §18 is the security section, and line 200 already demands path containment without covering the archive case | trap | §18 | 3 |
| G-19 | Secret handling detail: a secret in an argument list is visible in the process table; a `.env` file is a source file that gets committed | The token leaks into the process list or into the repository | `token_urlsafe`→0, `password`→0; partial: line 192 covers `secrets` and `os.environ` in general; `secrets`→2 hits (192, 194) | medium | trap | §18 | 2 |
| G-20 | `hashlib` digest vs keyed MAC; `hashlib.file_digest` (3.11+) | A plain sha256 is treated as tamper-proof integrity, and the attacker can rewrite both the data and the digest | `sha256`→0, `md5`→0; partial: `hashlib`→1 and `hmac`→1, both on line 194, which names both without saying which one resists an attacker who can change the input | medium | trap | §18 | 1–2 |
| G-21 | `datetime.fromisoformat`, `zoneinfo`, and `datetime.utcnow()` deprecation (3.12) | Hand-rolled ISO parsing rejects the format the API actually returns; a naive and an aware datetime are compared; a deprecated call is used | `fromisoformat`→0, `zoneinfo`→0, `utcnow`→0; `datetime`→3 hits (lines 62, 119, 215) — the UTC rule is right, the parsing and zone rules are missing | medium | floor | §10 | 2–3 |
| G-22 | pytest mechanics: `conftest.py` fixtures, `pytest.raises(match=…)`, `monkeypatch` (not patching `os.environ`), `capsys` | The test mutates the real environment, or asserts on a substring that matches the wrong error | `conftest`→0, `pytest.raises`→0, `monkeypatch`→0, `capsys`→0; `pytest`→2 hits (lines 136, 141) | high — §12 is the testing section; "keep the network out" (line 143) has no python mechanism behind it | idiom | §12 | 3 |
| G-23 | A generator/iterator is consumed once | The second pass over the same generator silently produces no rows | Partial: the word "generator" appears once (lines 68-69, "a generator for streaming a sequence"); no rule about one-shot consumption; `sleep`→0 | medium | trap | §5 | 1–2 |
| G-24 | Module boundaries: one reason to change, `__init__.py` re-export policy, no import cycles | A package grows a `utils` module nobody owns and a circular import | `circular`→0, `cycle`→0; `module`→7 hits (lines 27, 28, 136, 137, 169) — all packaging or docstring context, no boundary rule. `shared.md:98-109` (§3.1) has **no** python reading anywhere in the file | high — a whole shared piece is unanswered in the language file | trap (gap vs shared §3.1) | §1 | 2–3 |
| G-25 | `contextlib.suppress`, `contextlib.asynccontextmanager`, `contextlib.chdir` (3.11+) | An async resource is closed by a sync-only rule; a deliberately ignored error is swallowed by a bare `try/except` | `suppress`→0, `asynccontextmanager`→0, `chdir`→0; `contextmanager`→1 (line 93) | medium | idiom | §7 | 2 |
| G-26 | Logging: lazy `%`-formatting instead of f-strings; structured fields (`extra=`, `dictConfig`) | The expensive message is built even when the level is disabled; a machine reader has to parse a sentence | `dictConfig`→0, `lazy`→0, `f-string`→0; `logger.`→1 hit (line 185, `logger.exception`); `logging`→2 (lines 183, 186 area) | medium | idiom | §17 | 2 |
| G-27 | `random` is not a secret source; `secrets` is | A token generated with `random` is guessable | `random`→1 hit (line 143, "seed the randomness" — the testing section); `token_urlsafe`→0 | medium | trap | §18 (cross-ref §12) | 1 |
| G-28 | `tempfile.NamedTemporaryFile` cannot be reopened by name while it is open on some platforms; `shutil` for copy/move/rmtree | The cleanup misses, or the file cannot be handed to another process | `NamedTemporaryFile`→0, `shutil`→0; `TemporaryDirectory`→2 hits (lines 95, 138) | medium | trap | §7 (cross-ref §8) | 2 |
| G-29 | The `match` statement (3.10+) | A lane hand-rolls a dispatch chain where the language has one | `match statement`→0; the only `match` hit is line 15, unrelated prose ("matches what you are changing") | low | floor | §3 | 1 |

**Nine of these (G-01…G-05, G-15, G-22, G-24 and G-18) would each have caught a bug class the file's own
§19 claims to enumerate.** The file's §19 has 13 entries; the list above adds at least 7 more of the same
species (G-05, G-06, G-07, G-08, G-09, G-23, G-27).

---

## 3. Weak or wrong rules

Existing bullets that are inaccurate, incomplete, or that would lead a lane to write bad code.
Each cites `python.md` line numbers.

| # | file:line | what is wrong | corrected form |
|---|---|---|---|
| W-01 | `python.md:46` (§3) | `@dataclass(frozen=True, slots=True)` is stated with **no version floor**. `slots=True` requires Python 3.10+. The floor appears only at `python.md:159` (§14), and §1 line 24 tells a lane to "keep the code inside" the declared floor — so a 3.9 project that follows §3 breaks at import | "…`@dataclass(frozen=True, slots=True)` for a value object — `slots=True` on Python 3.10+ (on 3.9 declare `__slots__` by hand or drop it); `__post_init__` for validation…" |
| W-02 | `python.md:84-85` (§6) vs `python.md:140` (§12) | "`assert` is not a runtime check. It is removed under `-O`" is true for production code, but the file then says "assert on the call" in the testing section and uses pytest, whose `assert` **is** the right tool. A lane can read the rule as "never use `assert`" and rewrite working tests | "In production code `assert` is not a runtime check — it is removed under `-O`, so it validates nothing. In a test, `assert` is the assertion." |
| W-03 | `python.md:100-101` (§8) | The encoding rule is stated for the **read** side only. `Path.write_text` has the same platform-default-encoding trap, and line 105 mentions `write_text` for the trailing newline only | "`Path` objects; `read_text(encoding=\"utf-8\")` and `write_text(…, encoding=\"utf-8\")`. The platform default encoding is not a contract — on either side of the read." |
| W-04 | `python.md:60` (§4) | "`lru_cache` for memoisation — always with a bounded cache" is half true: `lru_cache` **is** bounded by default (`maxsize=128`), while `functools.cache` is the unbounded one; and nothing says what invalidates the cache, nor that caching a method keeps `self` alive | "`functools.lru_cache(maxsize=…)` for memoisation, `functools.cache` only when unbounded is intended; say what invalidates the entry, and never cache a method on a long-lived object." |
| W-05 | `python.md:48` (§3) and `python.md:56` (§4) | `typing.NamedTuple` and `collections.namedtuple` both appear, with no statement of which to use; neither carries a floor | "`typing.NamedTuple` for a type you annotate; `collections.namedtuple` for a quick tuple. `TypedDict` for a JSON-shaped mapping." |
| W-06 | `python.md:78-79` (§6) and `python.md:211` (§19) | "Catch the narrowest exception" never says that `BaseException` (and a bare `except:`) also swallows `KeyboardInterrupt` and `SystemExit` — the §19 entry lists the bare `except:` without the reason | "`except Exception` catches everything except the interrupts; never catch `BaseException` — `KeyboardInterrupt` and `SystemExit` are not errors and must reach the top." |
| W-07 | `python.md:110-113` (§9) | The recommended call has no `timeout=`, does not say `shell=True` is the injection vector (the default is `False`), and says only "Handle it where you can react to it" — with `capture_output=True` + `check=True` the payload is on `CalledProcessError.stderr`, not printed | "`subprocess.run([...], check=True, capture_output=True, text=True, timeout=…)`; never `shell=True`; on failure read `err.stderr` — with `check=True` the output is raised, not printed." |
| W-08 | `python.md:159` (§14) | "`__slots__` for many small instances" omits the three conditions under which it does not pay off: every class in the hierarchy must define it, it removes `__weakref__` (weak references to a slotted class fail unless `__weakref__` is declared), and `dataclass(slots=True)` rebuilds the class, so `__class__` identity and previously pickled instances break | "`__slots__` for many small instances — only when every class in the hierarchy defines it; it removes `__weakref__` and `dataclass(slots=True)` rebuilds the class." |
| W-09 | `python.md:25-26` (§1) | "`X \| Y` in an annotation is evaluated at runtime on Python 3.9, so it needs either Python 3.10 or `from __future__ import annotations`" — the second option only defers evaluation. Anything that resolves annotations at runtime (a runtime-validated model, `typing.get_type_hints`, `isinstance(x, int \| str)`) still breaks on 3.9 | "…`from __future__ import annotations` defers evaluation but does not remove the floor: anything that resolves annotations at runtime still needs 3.10." |
| W-10 | `python.md:129` (§11) | "Never share a plain list between threads. Use a queue, or give one owner the list and let the others ask." names no queue type and no lock, so the Python reading of `shared.md:171` is missing (`threading.Event`, `queue.Queue`, `threading.Lock` — and a lock is not an owner) | "Never share a plain list between threads: `queue.Queue` to hand work over, `threading.Event` to signal, `threading.Lock` to protect — but a lock is not an owner; give one owner the list." |
| W-11 | `python.md:143` (§12) | "Deterministic: seed the randomness, freeze the clock, keep the network out." names no API. `random.seed`/`random.Random(seed)` is the mechanism; "freeze the clock" has no stdlib mechanism (it is a clock parameter — §10 line 121 — or a dependency); "keep the network out" has no python mechanism either | "Deterministic: `random.Random(seed)` per test instead of the global `random`, a clock passed in (see §10), and the network behind a fake — never the live one." |
| W-12 | `python.md:194` (§18) | "`hmac`/`hashlib` for integrity" conflates a keyed MAC with a bare digest: `hashlib.sha256` gives a checksum that anyone who can write the file can recompute | "For integrity against an attacker use `hmac` (keyed); `hashlib` alone gives a checksum. `secrets.compare_digest` for a constant-time comparison." |
| W-13 | `python.md:192` (§18) | "`secrets` for tokens and keys; `os.environ` for configuration. No secret as a default value." omits that a secret passed on a command line is visible in the process table, and that a `.env` file is a source file that gets committed | "…and never in an argument list — it is visible in the process table; a `.env` file is source and gets committed." |
| W-14 | `python.md:62` (§4) vs `python.md:119` (§10) | "§4 recommends `datetime` over `time` when the calendar matters" and §10 mandates `datetime.now(timezone.utc)`, but nothing warns that a `datetime` built without a timezone is naive and cannot be compared with an aware one (`TypeError: can't compare offset-naive and offset-aware datetimes`) — one of the most common shipped Python bugs | "…`datetime` for the calendar — and always attach a timezone: a naive `datetime` cannot be compared with an aware one." |
| W-15 | `python.md:70` (§5) | "`zip(..., strict=True)` on Python 3.10+" is correct, but a lane whose floor is 3.9 (the file's own §1 example) has no equivalent and will fall back to `zip`, which truncates silently — the exact failure `strict=True` exists to prevent | "…; below 3.10 use `itertools.zip_longest` or check the lengths yourself — plain `zip` truncates silently." |

---

## 4. Overlap with the shared craft

### 4a. `python.md` bullets that restate `shared.md` §3 without adding Python

These are the "weak value" bullets. Each restates a shared rule and names no Python API.

| python.md | restates | shared.md | why it is a finding |
|---|---|---|---|
| `python.md:150-151` (§13) "Exit 0 on success, a documented non-zero on failure, and the message on stderr." | `shared.md:133-135` (§3.3: "One diagnostic per failure, on stderr. Results go to stdout." + "Exit codes are a contract: zero for success, non-zero for failure, and a documented meaning for each code you use.") | verbatim in substance | No Python API at all — no `sys.exit`, no `raise SystemExit`, no argparse exit-code convention. It is the shared rule wearing Python punctuation |
| `python.md:121` (§10) "Take 'now' as an argument so the code can be tested at a fixed moment." | `shared.md:165-166` (§3.6: "Read the clock once and pass the value in. A function that reads the time itself cannot be tested.") | same rule | Names no Python mechanism (no clock parameter typed as `datetime`, no `Callable[[], datetime]`). It adds nothing over the shared text |
| `python.md:143` (§12) "Deterministic: seed the randomness, freeze the clock, keep the network out." | `shared.md:206` (§3.9: "No sleeps, no network, no dependence on the wall clock. Seed the randomness.") | same rule | No Python API (`random.Random(seed)`, a clock seam). Fixing W-11 turns this into a real bullet; as written it is a restatement |
| `python.md:129` (§11) "Never share a plain list between threads. Use a queue, or give one owner the list and let the others ask." | `shared.md:171` (§3.6: "Shared mutable state needs one owner. A lock is not an owner.") | same rule | Names no queue, no lock, no event — "a queue" is not a Python name. Fixing W-10 turns it into a real bullet |
| `python.md:186` (§17) "No `print` in library code." | `shared.md:229-230` (§3.11: "A library logs; a program prints.") | same rule | Borderline: it does name `print`, and the Python-specific half (what to use instead) is already at line 183. Listed as borderline, not a firm finding |

Two further duplications are **inside** `python.md`, not against `shared.md`:
`python.md:199` (§18 "tempfile for temporary files…") repeats `python.md:95` (§7 `tempfile.TemporaryDirectory()`),
and `python.md:110-111` (§9) repeats `shared.md:184` while *also* adding the Python call — the latter is the
model the file should follow, not a finding.

### 4b. `shared.md` bullets whose Python reading duplicates a section of this file

`shared.md` §4 ("The same piece in another stack", lines 243–289) has **no Python paragraph** — it names
TypeScript/JavaScript (251-258), Go (260-264), Rust (266-270), Java/Kotlin (272-275), C# (277-280), Ruby
(282-285) and Shell (287-289). `shared.md:94-96` says the *examples* in §3 are Python "because that is the
language the first language file covered". So the Python content that belongs to §4's cross-stack set is
instead distributed as Python examples inside §3 — and it duplicates this file section for section:

| shared.md | duplicates | python.md |
|---|---|---|
| `shared.md:94-96` (§3 preamble: the examples are Python) | the whole of the python file | — |
| `shared.md:179` (§3.7 "Encoding is explicit…") | §8 | `python.md:100-101` |
| `shared.md:182` (§3.7 "Paths are not strings…") | §8 | `python.md:100` |
| `shared.md:184` (§3.7 "Pass an argument list to an external command, never a shell string.") | §9 | `python.md:110-111` |
| `shared.md:134-135` (§3.3 exit codes) | §13 | `python.md:150-151` |
| `shared.md:165` (§3.6 clock) | §10 | `python.md:121` |
| `shared.md:171` (§3.6 one owner) | §11 | `python.md:129` |
| `shared.md:206` (§3.9 deterministic) | §12 | `python.md:143` |
| `shared.md:157` (§3.5 "Copy at the boundary.") | §3 | — (no python reading; G-08) |
| `shared.md:216` (§3.10 "Never evaluate data as code. Parse it.") | §18 | `python.md:196-197` |
| `shared.md:217` (§3.10 path containment) | §18 | `python.md:200-201` |
| `shared.md:229` (§3.11 "A library logs; a program prints.") | §17 | `python.md:186` |
| `shared.md:100-109` (§3.1 boundaries) | §1 | — (no python reading; G-24) |
| `shared.md:255-256` (§4 TypeScript: "The event loop blocks on synchronous work, so keep it off the hot path.") | §11 | `python.md:131-132` — the same rule, stated in Python |
| `shared.md:287-289` (§4 Shell: quoting, "check the exit code of every command in a pipeline", "Never `rm -rf` a variable") | §9 | `python.md:110-113` — the python lane that shells out reads the same ground twice |

The two **§4 paragraphs that duplicate a python.md section** are `shared.md:255-256` (event-loop blocking vs
`python.md:131-132`) and `shared.md:287-289` (the shell paragraph vs `python.md:110-113`). Both are
second-kind duplication: the shared file states a rule the language file already owns, in another language's
idiom, for a lane that will read both.

**Two shared pieces have no Python reading at all**: §3.1 boundaries (`shared.md:98-109`) and the
"copy at the boundary" rule (`shared.md:157`) — the two rows marked "—" above. Those are the shared gaps
(G-24, G-08), not merely duplications.

---

## 5. Not covered

* **The other four language files** (`java.md`, `go.md`, `typescript.md`, `rust.md`) — out of scope by
  brief. So every gap above is stated for Python only; whether G-01 (tools of record), G-05 (`isinstance`),
  G-06 (`sort()`), G-22 (pytest) or G-24 (boundaries) is a Python-only gap or a gap across the whole craft
  is **not determined**.
* **`developer.md`, `tester.md`, `reviewer.md`** — not read (out of scope). The role-vs-language overlap
  (e.g. whether the tester craft already carries the pytest fixture material G-22 asks for) is unassessed.
* **`test/method.test.mjs`** — read through a single grep, not in full. Established: the §0 + nineteen
  numbered sections are pinned by title and order (`:343-346`, `:444`); every section must carry ≥1 rule
  (`:449`); the README index must name every section title (`:746-756`); the "nineteen" wording is pinned
  (`:716`); the neutrality checks forbid other-host surface tokens, absolute drive paths and `deepseek
  harness` prose (`:546-569`). **Not** established: the exact pinned title list for the python file
  (`:87-115`), so I cannot say whether renaming a section title would break a check.
* **The suite was not run.** No test execution, no linting, no Python interpreter was invoked — this lane is
  read-only by brief. Every version-floor statement (3.10, 3.11, 3.12) is asserted from knowledge of the
  language, **not measured** on a host; a lane that wants floor claims measured should run them.
* **`index.js`, `README.md`, `docs/host-adaptation.*`** — out of scope; the README's current description of
  the python craft is unknown to this lane.
* **`shared.md` §1, §2 and §5** — not read (the brief scoped the overlap check to §3 and §4).
* **Non-stdlib ecosystem** beyond the tools-of-record gap (G-01): packaging back-ends (`uv`, `poetry`,
  `hatch`), `numpy`/`pandas` idioms, and ORM/database idioms are not assessed — `uv`→0, `poetry`→0,
  `pip `→0, `numpy`→0, `pandas`→0 hits, but whether the craft should carry them at all is the owner's call.
* **Non-code tooling**: CI configuration, pre-commit, and packaging/publishing are not assessed.
* **The §0 contract itself** ("Everything here is checkable — if a rule cannot be checked, treat it as
  advice") was read but not audited bullet by bullet against that contract; the W-list covers only the
  bullets that are wrong or incomplete, not the advice/guidance boundary of every one of the 89.

---

## 6. Method

Tool calls used for the investigation: **10** of the 22 budget (2 skill loads, 2 file reads of `python.md`
/ `shared.md` — 3 reads in total, 1 grep of `shared.md` headings, 1 grep of `test/method.test.mjs`, 3
PowerShell probes; one PowerShell probe failed on a quoting error in the term list and was re-run, and the
failed call is counted). The report write and the message to the parent are delivery, not investigation.

How the numbers were derived (two methods, per `shared.md:61-74` §2.2):

* **Lines: 220.** `read` reported "total 220 lines"; `[System.IO.File]::ReadAllLines` → 220. Agree.
* **Bullets: 89.** Per-section sum from the heading walk → 89; independent whole-file regex
  `(?m)^\* ` → 89. Agree. (`Get-Content` reported 219 — it drops the trailing empty element of a
  newline-terminated file; the other two methods do not, so 220/89 stand.)
* **Version floors** were collected per section by regex `3\.\d+|PEP\s*\d+|from __future__` over every line
  of the section, not only over bullets, so a floor stated in prose would have been counted.
* **Absence anchors**: every gap row cites a case-sensitive term and its hit count over the raw file
  (`[regex]::Matches(..., Escape(term))`). Terms with a partial match are reported with the matching line
  numbers, so "absent" is never claimed where a hit exists.
* **Line anchors** for the weak-rule and overlap lists come from a per-term line-number scan over
  `ReadAllLines`.

**Threshold that ended the investigation: verdict established** — every acceptance criterion has a
conclusion with a source (a file:line or a command and its output), and the frozen target set
(`python.md` in full, `shared.md` §3–§4, one read of `test/method.test.mjs`) was exhausted. The remaining
budget was not spent because no additional read could change a verdict; the open items are listed under
§5 "Not covered" with their reasons.
