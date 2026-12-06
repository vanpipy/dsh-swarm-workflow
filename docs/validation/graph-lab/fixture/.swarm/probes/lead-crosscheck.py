"""Lead cross-check: the CLI's printed line must equal ``report.summarize()``.

R-04 pins the summary line the CLI prints; R-06 pins the same line as
``report.summarize()``. The two were implemented by parallel lanes that could not
import each other's module, so the Lead checks the end-to-end fact: for the same
input, what the CLI prints on stdout is exactly what ``summarize`` returns.

Exit code 0 means every case matched; 1 means at least one line differs.
"""

from __future__ import annotations

import os
import pathlib
import subprocess
import sys

LAB = pathlib.Path(__file__).resolve().parents[2]
PY = LAB / ".venv" / "Scripts" / "python.exe"
SRC = LAB / "src"

sys.path.insert(0, str(SRC))
from textmetrics.core import TextStats  # noqa: E402
from textmetrics.report import summarize  # noqa: E402

CASES = [
    "Hello world. Goodbye!",
    "One line, no trailing newline",
    "Para one.\n\nPara two!",
    "",
    "   ",
]


def main() -> int:
    mismatches = 0
    for index, text in enumerate(CASES):
        fixture = LAB / f".swarm" / "probes" / f"_crosscheck_fixture_{index}.txt"
        fixture.write_text(text, encoding="utf-8")
        env = {**os.environ, "PYTHONPATH": str(SRC)}
        run = subprocess.run(
            [str(PY), "-m", "textmetrics", str(fixture)],
            cwd=LAB,
            env=env,
            capture_output=True,
            text=True,
        )
        fixture.unlink()
        printed = run.stdout.strip()
        expected = summarize(TextStats.from_text(text))
        same = printed == expected
        mismatches += 0 if same else 1
        flag = "OK  " if same else "DIFF"
        print(f"{flag} input={text!r}")
        print(f"     cli     ={printed!r}")
        print(f"     summarize={expected!r}")
    print(f"MISMATCHES: {mismatches}")
    return 1 if mismatches else 0


if __name__ == "__main__":
    sys.exit(main())
