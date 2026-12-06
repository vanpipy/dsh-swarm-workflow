// tools/boards.mjs
//
// The three board states of R-04: no board at all, a board that is present but
// empty, and a populated board.
//
// A board file inside the frozen fixture wins over the inline copy, so the bed
// can prove the board's provenance (R-06): when the fixture carries
// `board-populated.json`, the answer has to name the file it was computed
// against.

import fs from 'node:fs';
import path from 'node:path';
import { FIXTURE_DIR } from './lib/derive.js';

// The plan §2 board, verbatim.
const INLINE_POPULATED = {
  capturedAt: '2026-12-06T00:00:00.000Z',
  capturedBy: 'graph-lab fixture',
  tasks: [
    { id: 'task-101', subject: 'First', text: 'Covers R-01 and R-02.', status: 'completed', blockedBy: [], writeScopes: ['src/'] },
    { id: 'task-102', subject: 'Second', text: 'Covers R-03.', status: 'in_progress', blockedBy: ['task-101'], writeScopes: ['src/'] },
    { id: 'task-103', subject: 'Third', text: 'Covers R-04.', status: 'pending', blockedBy: ['task-102'], writeScopes: ['src/'] },
    { id: 'task-104', subject: 'Fourth', text: 'This task names no requirement id.', status: 'pending', blockedBy: [], writeScopes: ['docs/'] },
  ],
};

const INLINE_EMPTY = {
  capturedAt: '2026-12-06T00:00:00.000Z',
  capturedBy: 'graph-lab fixture',
  tasks: [],
};

function boardFile(root, name) {
  const file = path.join(root, name);
  if (!fs.existsSync(file)) return null;
  return { file, board: JSON.parse(fs.readFileSync(file, 'utf8')) };
}

export function loadBoards(root = FIXTURE_DIR) {
  const populated = boardFile(root, 'board-populated.json');
  const empty = boardFile(root, 'board-empty.json');
  return {
    none: {
      board: null,
      file: null,
      fileName: '',
      origin: 'no board at all',
    },
    empty: {
      board: empty ? empty.board : INLINE_EMPTY,
      file: empty ? empty.file : null,
      fileName: empty ? path.basename(empty.file) : '',
      origin: empty
        ? 'fixture/board-empty.json'
        : 'inline copy of the plan §2 empty board (the fixture carries no board file)',
    },
    populated: {
      board: populated ? populated.board : INLINE_POPULATED,
      file: populated ? populated.file : null,
      fileName: populated ? path.basename(populated.file) : '',
      origin: populated
        ? 'fixture/board-populated.json'
        : 'inline copy of the plan §2 populated board (the fixture carries no board file)',
    },
  };
}
