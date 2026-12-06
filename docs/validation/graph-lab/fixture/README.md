# textmetrics

Text statistics library and CLI: count words, characters, lines and sentences in
a text, estimate its reading time, and print the result as a pinned summary
line or as JSON.

## Install

From a checkout of this project:

```bash
python -m pip install .
```

The install puts a `textmetrics` console script on your PATH:

```bash
textmetrics --help
```

The package needs Python 3.10 or newer.  Without installing it, the CLI also
runs straight from the source tree:

```bash
PYTHONPATH=src python -m textmetrics FILE
```

## Usage

### Command line

```bash
python -m textmetrics FILE          # or: textmetrics FILE
python -m textmetrics FILE --json
```

The plain run prints exactly one line, the summary line:

```
words=<n> characters=<n> lines=<n> sentences=<n> reading_time=<f>
```

For the text `Hello world. Goodbye!` that line is:

```
words=3 characters=21 lines=1 sentences=2 reading_time=0.01
```

The five names always come in that order, separated by single spaces, and the
reading time is rendered with Python's `str()`, so `0.01` reads as `0.01`.

The `--json` run prints the same five numbers as a JSON object whose keys are
exactly `words`, `characters`, `lines`, `sentences` and `reading_time`.

The `--top N` option adds the N most frequent words of the file.  It prints them
after the summary line, one `word=count` line each, and together with `--json` it
adds a `top_words` key to the five statistics; without `--top` the output is
exactly what it was before.

```bash
python -m textmetrics FILE --top 2
```

For a file that holds `Red red BLUE blue blue` the two extra lines are:

```
blue=3
red=2
```

A file that cannot be read -- missing, a directory, unreadable, or not UTF-8
text -- is a caller error: the message goes to stderr, no traceback is printed,
and the command exits with code 2.

### Library

```python
from textmetrics import TextStats, count_words, summarize

text = "Hello world. Goodbye!"
stats = TextStats.from_text(text)

count_words(text)   # 3
summarize(stats)    # 'words=3 characters=21 lines=1 sentences=2 reading_time=0.01'
```

## API

Every name below is importable from the package root (`from textmetrics import ...`),
except the two rendering helpers of `textmetrics.report`, which are imported from
that module.

### Counting functions

| Function | Signature | Returns |
| --- | --- | --- |
| `count_words` | `count_words(text: str) -> int` | the number of whitespace-separated tokens |
| `count_characters` | `count_characters(text: str, *, ignore_whitespace: bool = False) -> int` | the number of characters; whitespace is included unless `ignore_whitespace=True` |
| `count_lines` | `count_lines(text: str) -> int` | the number of newline-separated lines; a trailing newline opens no new line |
| `count_sentences` | `count_sentences(text: str) -> int` | the number of sentences |
| `reading_time` | `reading_time(text: str, wpm: int = 200) -> float` | the estimated reading time in minutes; `wpm <= 0` raises `ValueError` |

### Value object

`TextStats` is a frozen dataclass with the fields `words: int`, `characters: int`,
`lines: int`, `sentences: int` and `reading_time: float`.
`TextStats.from_text(text: str, wpm: int = 200) -> TextStats` builds it from a
piece of text.

### Report helpers

| Function | Signature | Returns |
| --- | --- | --- |
| `summarize` | `summarize(stats: TextStats) -> str` | the pinned summary line shown above |
| `stats_to_dict` | `stats_to_dict(stats: TextStats) -> dict[str, int \| float]` | the five statistics under the keys `words`, `characters`, `lines`, `sentences`, `reading_time` |

The format of the summary line lives in `textmetrics.report` only: the CLI
prints the value `summarize` returns, so there is one implementation of the
format and one place to change it.

### Word frequencies

| Function | Signature | Returns |
| --- | --- | --- |
| `word_frequencies` | `word_frequencies(text: str) -> dict[str, int]` | how often each word occurs; every key is folded to lower case |
| `top_words` | `top_words(text: str, n: int) -> list[tuple[str, int]]` | the `n` most frequent words, most frequent first; ties are broken by the word in ascending order |
| `format_top_words` | `format_top_words(rows: list[tuple[str, int]]) -> list[str]` | one rendered `word=count` line per row of `rows` |
| `top_words_payload` | `top_words_payload(rows: list[tuple[str, int]]) -> list[dict[str, int]]` | the JSON payload of `rows`: one object per row, holding the word under `word` and its count under `count` |

`word_frequencies` and `top_words` are importable from the package root; the two
rendering helpers belong to `textmetrics.report`:

```python
from textmetrics import top_words, word_frequencies
from textmetrics.report import format_top_words, top_words_payload

rows = top_words("Red red BLUE blue blue", 2)
# [('blue', 3), ('red', 2)]

format_top_words(rows)      # ['blue=3', 'red=2']
top_words_payload(rows)     # [{'word': 'blue', 'count': 3}, {'word': 'red', 'count': 2}]
```

The command line offers the same rows through `--top N`, as the Usage section
shows.

### Version

`textmetrics.__version__` is the version of the package.
