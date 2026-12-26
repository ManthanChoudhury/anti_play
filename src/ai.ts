import {
  WIN_LINES,
  applyMoveInPlace,
  checkWinner,
  cloneBoard,
  findImmediateWinningMoves,
  getLegalMoves,
  getPositionKey,
  otherPlayer,
  undoMoveInPlace,
} from './game';
import type { Board, Difficulty, GameMove, Player } from './types';

const WIN_SCORE = 10000;
const CELL_WEIGHTS = [3, 2, 3, 2, 4, 2, 3, 2, 3];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Evaluates a non-terminal position from `perspective`'s point of view.
 * Strongly rewards 2-in-a-row setups (with the 3rd cell empty) and center/corner control.
 */
function evaluateBoard(board: Board, perspective: Player): number {
  const opp = otherPlayer(perspective);
  let score = 0;

  // Immediate threat bonus: having a piece available to complete 3-in-a-row
  for (const line of WIN_LINES) {
    let mine = 0;
    let theirs = 0;
    for (let i = 0; i < 3; i++) {
      const cell = board[line[i]];
      if (cell === perspective) mine++;
      else if (cell === opp) theirs++;
    }
    if (mine === 2 && theirs === 0) score += 28;
    else if (theirs === 2 && mine === 0) score -= 28;
    else if (mine === 1 && theirs === 0) score += 4;
    else if (theirs === 1 && mine === 0) score -= 4;
  }

  for (let i = 0; i < 9; i++) {
    if (board[i] === perspective) score += CELL_WEIGHTS[i];
    else if (board[i] === opp) score -= CELL_WEIGHTS[i];
  }

  return score;
}

/**
 * Scores moves quickly for alpha-beta move ordering so pruning stays fast.
 */
function orderMoves(board: Board, moves: GameMove[], player: Player): GameMove[] {
  const scored = moves.map((move) => {
    let priority = CELL_WEIGHTS[move.to];
    applyMoveInPlace(board, move);
    const win = checkWinner(board);
    if (win && win.winner === player) {
      priority += 1000;
    } else {
      const opp = otherPlayer(player);
      const oppWins = findImmediateWinningMoves(board, opp);
      if (oppWins.length === 0) priority += 100;
      else priority -= oppWins.length * 40;
    }
    undoMoveInPlace(board, move);
    return { move, priority };
  });

  scored.sort((a, b) => b.priority - a.priority);
  return scored.map((entry) => entry.move);
}

function negamax(
  board: Board,
  turn: Player,
  depth: number,
  maxDepth: number,
  alpha: number,
  beta: number,
  history: Map<string, number>,
  allowRepetitionPenalty: boolean,
): number {
  const win = checkWinner(board);
  if (win !== null) {
    // Prefer faster wins and slower losses
    return win.winner === turn ? WIN_SCORE - depth : -(WIN_SCORE - depth);
  }

  if (depth >= maxDepth) {
    return evaluateBoard(board, turn);
  }

  const key = getPositionKey(board, turn);
  const seenCount = history.get(key) ?? 0;
  if (depth > 0 && seenCount >= 2) {
    // Threefold repetition triggers a draw in actual play
    return 0;
  }

  history.set(key, seenCount + 1);
  let best = -Infinity;
  const moves = orderMoves(board, getLegalMoves(board, turn), turn);

  for (const move of moves) {
    applyMoveInPlace(board, move);
    let score = -negamax(
      board,
      otherPlayer(turn),
      depth + 1,
      maxDepth,
      -beta,
      -alpha,
      history,
      allowRepetitionPenalty,
    );
    undoMoveInPlace(board, move);

    if (allowRepetitionPenalty && score === 0 && seenCount >= 1) {
      score -= 1;
    }

    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }

  if (seenCount === 0) history.delete(key);
  else history.set(key, seenCount);

  return best;
}

export function chooseAIMove(
  sourceBoard: Board,
  aiPlayer: Player,
  difficulty: Difficulty,
  positionCounts: Map<string, number>,
): GameMove {
  const board = cloneBoard(sourceBoard);
  const legalMoves = getLegalMoves(board, aiPlayer);
  if (legalMoves.length === 1) return legalMoves[0];

  const immediateWins = findImmediateWinningMoves(board, aiPlayer);
  const opp = otherPlayer(aiPlayer);

  // Easy: playful & forgiving — occasionally misses wins/blocks
  if (difficulty === 'easy') {
    if (immediateWins.length > 0 && Math.random() < 0.55) {
      return pickRandom(immediateWins);
    }
    const blockingMoves = legalMoves.filter((move) => {
      applyMoveInPlace(board, move);
      const oppCanWin = findImmediateWinningMoves(board, opp).length > 0;
      undoMoveInPlace(board, move);
      return !oppCanWin;
    });
    if (blockingMoves.length > 0 && Math.random() < 0.4) {
      return pickRandom(blockingMoves);
    }
    return pickRandom(legalMoves);
  }

  // Medium: always takes instant wins and blocks instant losses; adds variety otherwise
  if (difficulty === 'medium') {
    if (immediateWins.length > 0) return pickRandom(immediateWins);

    const safeMoves = legalMoves.filter((move) => {
      applyMoveInPlace(board, move);
      const oppCanWin = findImmediateWinningMoves(board, opp).length > 0;
      undoMoveInPlace(board, move);
      return !oppCanWin;
    });

    if (safeMoves.length > 0) {
      // 70% tactical choice, 30% varied safe move
      if (Math.random() < 0.3) return pickRandom(safeMoves);
      const ranked = safeMoves.map((move) => {
        applyMoveInPlace(board, move);
        const value = evaluateBoard(board, aiPlayer) + (Math.random() * 6 - 3);
        undoMoveInPlace(board, move);
        return { move, value };
      });
      ranked.sort((a, b) => b.value - a.value);
      return ranked[0].move;
    }

    return pickRandom(legalMoves);
  }

  // Hard: deep alpha-beta Negamax with repetition awareness
  if (immediateWins.length > 0) return pickRandom(immediateWins);

  const history = new Map(positionCounts);
  const maxDepth = 6;
  const candidates = orderMoves(board, legalMoves, aiPlayer);

  let bestScore = -Infinity;
  let bestMoves: GameMove[] = [];

  for (const move of candidates) {
    applyMoveInPlace(board, move);
    const nextKey = getPositionKey(board, opp);
    const repeatCount = history.get(nextKey) ?? 0;

    let score = -negamax(board, opp, 1, maxDepth, -Infinity, Infinity, history, true);
    undoMoveInPlace(board, move);

    // Slightly nudge against instantly repeating a drawn cycle when other moves tie
    if (repeatCount >= 1 && Math.abs(score) < WIN_SCORE / 2) {
      score -= 8 * repeatCount;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  // Among tied best moves, prefer higher heuristic positional value
  if (bestMoves.length > 1) {
    let bestHeur = -Infinity;
    let finalPicks: GameMove[] = [];
    for (const move of bestMoves) {
      applyMoveInPlace(board, move);
      const h = evaluateBoard(board, aiPlayer);
      undoMoveInPlace(board, move);
      if (h > bestHeur) {
        bestHeur = h;
        finalPicks = [move];
      } else if (h === bestHeur) {
        finalPicks.push(move);
      }
    }
    return pickRandom(finalPicks);
  }

  return bestMoves[0] ?? legalMoves[0];
}

export interface MoveAnalysis {
  move: GameMove;
  score: number;
  forcedWinInPlies: number | null;
  forcedLossInPlies: number | null;
}

/**
 * Finds the strongest available move using the alpha-beta Negamax engine
 * and reports whether a forced win or forced loss lies within the search horizon.
 */
export function findBestMoveAnalysis(
  sourceBoard: Board,
  player: Player,
  positionCounts: Map<string, number>,
): MoveAnalysis | null {
  const board = cloneBoard(sourceBoard);
  const legalMoves = getLegalMoves(board, player);
  if (legalMoves.length === 0) return null;

  const immediateWins = findImmediateWinningMoves(board, player);
  if (immediateWins.length > 0) {
    return {
      move: immediateWins[0],
      score: WIN_SCORE,
      forcedWinInPlies: 1,
      forcedLossInPlies: null,
    };
  }

  const opp = otherPlayer(player);
  const history = new Map(positionCounts);
  const maxDepth = 6;
  const candidates = orderMoves(board, legalMoves, player);

  let bestScore = -Infinity;
  let bestMove = candidates[0];
  let bestHeur = -Infinity;

  for (const move of candidates) {
    applyMoveInPlace(board, move);
    const nextKey = getPositionKey(board, opp);
    const repeatCount = history.get(nextKey) ?? 0;

    let score = -negamax(board, opp, 1, maxDepth, -Infinity, Infinity, history, true);
    const heur = evaluateBoard(board, player);
    undoMoveInPlace(board, move);

    if (repeatCount >= 1 && Math.abs(score) < WIN_SCORE / 2) {
      score -= 8 * repeatCount;
    }

    if (score > bestScore || (score === bestScore && heur > bestHeur)) {
      bestScore = score;
      bestHeur = heur;
      bestMove = move;
    }
  }

  let forcedWinInPlies: number | null = null;
  let forcedLossInPlies: number | null = null;
  if (bestScore > WIN_SCORE / 2) {
    forcedWinInPlies = Math.max(1, WIN_SCORE - bestScore);
  } else if (bestScore < -WIN_SCORE / 2) {
    forcedLossInPlies = Math.max(1, WIN_SCORE + bestScore);
  }

  return { move: bestMove, score: bestScore, forcedWinInPlies, forcedLossInPlies };
}

