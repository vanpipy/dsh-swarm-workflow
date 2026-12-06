"""Lead-owned falsifiability probe for the textmetrics lab.

Purpose: prove that the lab's acceptance checks can FAIL. A check that passes whatever
happens is theatre, not verification (policy section 8.2 / the craft's "prove the check
can fail").

How it works: copy the project to a throwaway directory (the venv, .git, .swarm and the
byte-code caches are skipped), run the suite on the pristine copy (must be green), then
inject one deliberate defect at a time into the copy and run the suite again. A defect that
the suite does not catch proves the corresponding acceptance check cannot fail.

Exit code 0 means: baseline green AND every injected defect was caught.
Exit code 1 means: the baseline was red, or at least one defect slipped through.

The real project tree is never modified.
"""

from __future__ import annotations

import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

LAB = pathlib.Path(__file__).resolve().parents[2]
PY = LAB / ".venv" / "Scripts" / "python.exe"


def _temp_root() -> pathlib.Path:
    """Return a directory the throwaway copy can live in, outside the project.

    TEMP sometimes points inside the project (the harness sets it to the working
    directory). A copy of the project made inside the project would recurse into
    itself until the path length is exceeded, so the copy root is moved out of the
    way when that happens.
    """
    root = pathlib.Path(tempfile.gettempdir()).resolve()
    if root == LAB or LAB in root.parents:
        # The project root's parent is outside the project and always writable.
        fallback = LAB.parent / ".tmp-lab-probe"
        fallback.mkdir(parents=True, exist_ok=True)
        root = fallback.resolve()
    return root


# (label, relative path, python code appended to that module)
MUTATIONS: list[tuple[str, str, str]] = [
    (
        "core: count_words always returns 0",
        "src/textmetrics/core.py",
        "\n\n# --- injected defect (probe only) ---\n"
        "def count_words(text: str) -> int:  # type: ignore[no-redef]\n"
        "    return 0\n",
    ),
    (
        "core: count_sentences returns the word count",
        "src/textmetrics/core.py",
        "\n\n# --- injected defect (probe only) ---\n"
        "_orig_count_sentences = count_sentences\n"
        "def count_sentences(text: str) -> int:  # type: ignore[no-redef]\n"
        "    return count_words(text)\n",
    ),
    (
        "report: summarize returns an empty string",
        "src/textmetrics/report.py",
        "\n\n# --- injected defect (probe only) ---\n"
        "def summarize(stats: object) -> str:  # type: ignore[no-redef]\n"
        "    return ''\n",
    ),
    (
        "cli: main always exits 0",
        "src/textmetrics/cli.py",
        "\n\n# --- injected defect (probe only) ---\n"
        "def main(argv: list[str] | None = None) -> int:  # type: ignore[no-redef]\n"
        "    return 0\n",
    ),
]


def run_suite(cwd: pathlib.Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [str(PY), "-m", "pytest", "-q"],
        cwd=cwd,
        capture_output=True,
        text=True,
    )


def main() -> int:
    if not PY.exists():
        print(f"FAIL: interpreter not found: {PY}")
        return 1

    failures: list[str] = []
    with tempfile.TemporaryDirectory(prefix="dsh-lab-mut-", dir=_temp_root()) as tmp:
        work = pathlib.Path(tmp) / "lab"
        shutil.copytree(
            LAB,
            work,
            ignore=shutil.ignore_patterns(
                ".venv",
                ".git",
                ".swarm",
                "__pycache__",
                ".pytest_cache",
                ".coverage",
                "dsh-lab-mut-*",
            ),
        )

        baseline = run_suite(work)
        print(f"baseline           exit={baseline.returncode}  (must be 0)")
        if baseline.returncode != 0:
            print("--- baseline stderr tail ---")
            print(baseline.stdout[-1500:])
            print("FAIL: the pristine suite is already red; the probe cannot judge anything")
            return 1

        for label, rel, defect in MUTATIONS:
            target = work / rel
            if not target.exists():
                print(f"skip               {label}  (module {rel} does not exist yet)")
                continue
            original = target.read_text(encoding="utf-8")
            target.write_text(original + defect, encoding="utf-8")
            result = run_suite(work)
            caught = result.returncode != 0
            tail = ""
            if caught:
                lines = [ln for ln in result.stdout.splitlines() if "failed" in ln or "error" in ln]
                tail = lines[-1][:120] if lines else ""
            else:
                failures.append(label)
            print(f"mutation           exit={result.returncode}  caught={caught}  {label}")
            if tail:
                print(f"                   {tail}")
            target.write_text(original, encoding="utf-8")

    if failures:
        print(f"FAIL: {len(failures)} injected defect(s) slipped through: {failures}")
        return 1
    print("PASS: baseline green and every injected defect was caught by the suite")
    return 0


if __name__ == "__main__":
    sys.exit(main())
