import { findBestMoveAnalysis } from './ai';
import {
  WIN_LINES,
  applyMoveInPlace,
  checkWinner,
  cloneBoard,
  findImmediateWinningMoves,
  getPositionKey,
  otherPlayer,
  undoMoveInPlace,
} from './game';
import type { Board, GameMove, Player } from './types';

export type HintKind = 'win' | 'block' | 'best';

export interface SmartHint {
  kind: HintKind;
  move: GameMove;
  threatCells: number[]; // Opponent's immediate winning target squares
  title: string;
  reason: string;
}

const CORNERS = new Set([0, 2, 6, 8]);

function describeAction(move: GameMove, mark: Player): string {
  const target = `#${move.to + 1}`;
  if (move.from === null) {
    return `Place ${mark} on ${target}`;
  }
  return `Move ${mark} from #${move.from + 1} to ${target}`;
}

function getWinningLineLabel(line: [number, number, number]): string {
  const [a, , c] = line;
  if (a === 0 && c === 8) return 'diagonal';
  if (a === 2 && c === 6) return 'diagonal';
  if (Math.floor(a / 3) === Math.floor(c / 3)) return 'row';
  return 'column';
}

function countImmediateThreatLines(board: Board, player: Player): number {
  const opp = otherPlayer(player);
  let lines = 0;
  for (const line of WIN_LINES) {
    let mine = 0;
    let theirs = 0;
    for (const idx of line) {
      if (board[idx] === player) mine++;
      else if (board[idx] === opp) theirs++;
    }
    if (mine === 2 && theirs === 0) lines++;
  }
  return lines;
}

/**
 * Analyzes the current board to produce an actionable smart hint:
 * 1) Immediate winning move (highlighted as 'win')
 * 2) Immediate opponent threat defense (highlighted as 'block' with threat warnings)
 * 3) Strongest alpha-beta strategic move with human-readable explanation ('best')
 */
export function computeSmartHint(
  sourceBoard: Board,
  player: Player,
  opponentLabel: string,
  positionCounts: Map<string, number>,
): SmartHint | null {
  const board = cloneBoard(sourceBoard);
  const opp = otherPlayer(player);

  const oppWinsNow = findImmediateWinningMoves(board, opp);
  const threatCells = Array.from(new Set(oppWinsNow.map((m) => m.to)));

  // 1. Check immediate win first (taking the win beats blocking!)
  const myWinsNow = findImmediateWinningMoves(board, player);
  if (myWinsNow.length > 0) {
    const move = myWinsNow[0];
    applyMoveInPlace(board, move);
    const result = checkWinner(board);
    undoMoveInPlace(board, move);
    const lineType = result ? getWinningLineLabel(result.line) : 'line';
    return {
      kind: 'win',
      move,
      threatCells,
      title: 'Winning Move!',
      reason: `${describeAction(move, player)} to complete 3 in a ${lineType} and win right now.`,
    };
  }

  // 2. Ask alpha-beta engine for strongest move overall
  const analysis = findBestMoveAnalysis(board, player, positionCounts);
  if (!analysis) return null;

  const { move, forcedWinInPlies } = analysis;
  const action = describeAction(move, player);

  // Measure tactical effect of the recommended move
  applyMoveInPlace(board, move);
  const oppWinsAfter = findImmediateWinningMoves(board, opp);
  const myWinsAfter = findImmediateWinningMoves(board, player);
  const myTwoLinesAfter = countImmediateThreatLines(board, player);
  const nextKey = getPositionKey(board, opp);
  const wouldRepeat = (positionCounts.get(nextKey) ?? 0) >= 1;
  undoMoveInPlace(board, move);

  // 3. Opponent currently has an immediate winning threat
  if (threatCells.length > 0) {
    const threatList = threatCells.map((c) => `#${c + 1}`).join(' & ');
    if (oppWinsAfter.length === 0) {
      const counterNote =
        myWinsAfter.length > 0 ? ' It even sets up your own winning threat!' : '';
      return {
        kind: 'block',
        move,
        threatCells,
        title: 'Block Threat!',
        reason: `${opponentLabel} can win at ${threatList}. ${action} to stop the threat.${counterNote}`,
      };
    }

    return {
      kind: 'block',
      move,
      threatCells,
      title: 'Double Threat Warning',
      reason: `${opponentLabel} threatens ${threatList}. ${action} is your strongest fighting move.`,
    };
  }

  // 4. Strategic recommendation explanations
  if (forcedWinInPlies !== null && forcedWinInPlies <= 5) {
    const turns = Math.ceil(forcedWinInPlies / 2);
    return {
      kind: 'best',
      move,
      threatCells: [],
      title: 'Strongest Move',
      reason: `${action} — forces a winning position in about ${turns} ${turns === 1 ? 'turn' : 'turns'}.`,
    };
  }

  if (myWinsAfter.length >= 2) {
    return {
      kind: 'best',
      move,
      threatCells: [],
      title: 'Strongest Move',
      reason: `${action} creates a fork with multiple winning threats at once.`,
    };
  }

  if (myWinsAfter.length === 1) {
    const winTarget = `#${myWinsAfter[0].to + 1}`;
    return {
      kind: 'best',
      move,
      threatCells: [],
      title: 'Strongest Move',
      reason: `${action} threatens to win at ${winTarget} and forces ${opponentLabel} to defend.`,
    };
  }

  if (move.to === 4 && sourceBoard[4] === null) {
    return {
      kind: 'best',
      move,
      threatCells: [],
      title: 'Strongest Move',
      reason: `${action} claims the center, controlling the most rows, columns, and diagonals.`,
    };
  }

  if (myTwoLinesAfter >= 1) {
    return {
      kind: 'best',
      move,
      threatCells: [],
      title: 'Strongest Move',
      reason: `${action} builds a strong 2-in-a-row attack while keeping your defense solid.`,
    };
  }

  if (CORNERS.has(move.to) && move.from === null) {
    return {
      kind: 'best',
      move,
      threatCells: [],
      title: 'Strongest Move',
      reason: `${action} secures a key corner for better shifting flexibility later.`,
    };
  }

  if (!wouldRepeat && move.from !== null) {
    return {
      kind: 'best',
      move,
      threatCells: [],
      title: 'Strongest Move',
      reason: `${action} keeps the game moving toward a winning angle without repeating.`,
    };
  }

  return {
    kind: 'best',
    move,
    threatCells: [],
    title: 'Strongest Move',
    reason: `${action} gives you the safest balance of attack and defense.`,
  };
}
