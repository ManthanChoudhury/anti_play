import type { Board, GameMove, Player, TurnPhase, WinResult } from './types';

export const MAX_PIECES_PER_PLAYER = 3;

export const WIN_LINES: ReadonlyArray<[number, number, number]> = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createEmptyBoard(): Board {
  return [null, null, null, null, null, null, null, null, null];
}

export function cloneBoard(board: Board): Board {
  return [...board] as Board;
}

export function otherPlayer(player: Player): Player {
  return player === 'X' ? 'O' : 'X';
}

export function countPieces(board: Board, player: Player): number {
  let count = 0;
  for (let i = 0; i < 9; i++) {
    if (board[i] === player) count++;
  }
  return count;
}

export function getPhase(board: Board, player: Player): TurnPhase {
  return countPieces(board, player) < MAX_PIECES_PER_PLAYER ? 'place' : 'move';
}

export function getRemainingPieces(board: Board, player: Player): number {
  return Math.max(0, MAX_PIECES_PER_PLAYER - countPieces(board, player));
}

export function checkWinner(board: Board): WinResult | null {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    const mark = board[a];
    if (mark !== null && mark === board[b] && mark === board[c]) {
      return { winner: mark, line };
    }
  }
  return null;
}

export function getLegalMoves(board: Board, player: Player): GameMove[] {
  const moves: GameMove[] = [];
  const phase = getPhase(board, player);

  if (phase === 'place') {
    for (let to = 0; to < 9; to++) {
      if (board[to] === null) {
        moves.push({ player, from: null, to });
      }
    }
    return moves;
  }

  // Move phase: player must pick up one of their 3 pieces and place it in any empty cell
  const ownIndices: number[] = [];
  const emptyIndices: number[] = [];
  for (let i = 0; i < 9; i++) {
    if (board[i] === player) ownIndices.push(i);
    else if (board[i] === null) emptyIndices.push(i);
  }

  for (const from of ownIndices) {
    for (const to of emptyIndices) {
      moves.push({ player, from, to });
    }
  }
  return moves;
}

export function isLegalMove(board: Board, move: GameMove): boolean {
  if (move.to < 0 || move.to > 8 || board[move.to] !== null) return false;
  const phase = getPhase(board, move.player);
  if (phase === 'place') {
    return move.from === null;
  }
  return move.from !== null && move.from >= 0 && move.from <= 8 && board[move.from] === move.player;
}

export function applyMove(board: Board, move: GameMove): Board {
  const next = cloneBoard(board);
  if (move.from !== null) {
    next[move.from] = null;
  }
  next[move.to] = move.player;
  return next;
}

export function applyMoveInPlace(board: Board, move: GameMove): void {
  if (move.from !== null) {
    board[move.from] = null;
  }
  board[move.to] = move.player;
}

export function undoMoveInPlace(board: Board, move: GameMove): void {
  board[move.to] = null;
  if (move.from !== null) {
    board[move.from] = move.player;
  }
}

export function getPositionKey(board: Board, turn: Player): string {
  let key = turn + ':';
  for (let i = 0; i < 9; i++) {
    key += board[i] ?? '.';
  }
  return key;
}

/**
 * Returns indices of opponent-winning moves if it were `targetPlayer`'s turn,
 * useful for highlighting subtle hints or evaluating threats.
 */
export function findImmediateWinningMoves(board: Board, player: Player): GameMove[] {
  const wins: GameMove[] = [];
  for (const move of getLegalMoves(board, player)) {
    applyMoveInPlace(board, move);
    const result = checkWinner(board);
    undoMoveInPlace(board, move);
    if (result && result.winner === player) {
      wins.push(move);
    }
  }
  return wins;
}
