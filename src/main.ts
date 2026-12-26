import './styles.css';

import { ACHIEVEMENTS, evaluateNewAchievements } from './achievements';
import type { AchievementDef } from './achievements';
import { chooseAIMove } from './ai';
import { SoundEngine } from './audio';
import { ConfettiBurst } from './confetti';
import {
  MAX_PIECES_PER_PLAYER,
  applyMove,
  checkWinner,
  createEmptyBoard,
  findImmediateWinningMoves,
  getPhase,
  getPositionKey,
  getRemainingPieces,
  isLegalMove,
  otherPlayer,
} from './game';
import { computeSmartHint } from './hints';
import type { SmartHint } from './hints';
import { renderMascotSvg } from './mascots';
import {
  isPlatformAudioEnabled,
  loadGameData,
  logErrorSafe,
  notifyFirstFrameReady,
  notifyGameReady,
  requestInterstitialIfAvailable,
  saveGameData,
  sendPlayerScore,
  subscribeAudioEnabledChange,
  subscribePause,
  subscribeResume,
} from './playables';
import type {
  Board,
  Difficulty,
  GameMove,
  MatchFormat,
  MatchStatus,
  Player,
  SaveData,
  TournamentBestOf,
  TournamentState,
  WinResult,
} from './types';
import { DEFAULT_NAMES, DEFAULT_SAVE_DATA, DEFAULT_STATS, MAX_NAME_LENGTH } from './types';

// ==================== INLINE SVG ICONS & MARKS ====================

const SVG_X = `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <path d="M16 16L48 48M48 16L16 48" stroke="currentColor" stroke-width="11" stroke-linecap="round"/>
</svg>`;

const SVG_O = `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <circle cx="32" cy="32" r="19" stroke="currentColor" stroke-width="11"/>
</svg>`;

const ICON_SOUND_ON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M11 5L6 9H2v6h4l5 4V5z"/>
  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
  <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
</svg>`;

const ICON_SOUND_OFF = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M11 5L6 9H2v6h4l5 4V5z"/>
  <line x1="23" y1="9" x2="17" y2="15"/>
  <line x1="17" y1="9" x2="23" y2="15"/>
</svg>`;

const ICON_HELP = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="12" r="9.5"/>
  <path d="M9.4 9.2a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.3-2.6 4.1"/>
  <circle cx="12" cy="17.2" r="0.7" fill="currentColor" stroke="none"/>
</svg>`;

const ICON_HOME = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 10.5L12 3l9 7.5"/>
  <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>
</svg>`;

const ICON_RESTART = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/>
  <path d="M3 3v5h5"/>
</svg>`;

const ICON_BULB = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M9 18h6"/>
  <path d="M10 21h4"/>
  <path d="M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.5 1.5 2.4h4.6c.2-.9.8-1.8 1.5-2.4A6 6 0 0 0 12 3z"/>
</svg>`;

const ICON_TROPHY = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M8 21h8"/>
  <path d="M12 17v4"/>
  <path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/>
  <path d="M7 6H4v2a3 3 0 0 0 3 3"/>
  <path d="M17 6h3v2a3 3 0 0 1-3 3"/>
</svg>`;

const ICON_CPU = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="4" y="6" width="16" height="12" rx="3"/>
  <path d="M12 2v4"/>
  <circle cx="9.2" cy="12" r="1.2" fill="currentColor" stroke="none"/>
  <circle cx="14.8" cy="12" r="1.2" fill="currentColor" stroke="none"/>
</svg>`;

const ICON_PVP = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="9" cy="8.5" r="3.2"/>
  <path d="M3 19c0-2.8 2.7-4.8 6-4.8s6 2 6 4.8"/>
  <circle cx="16.8" cy="9.5" r="2.5"/>
  <path d="M16.5 14.5c2.4.2 4.5 1.8 4.5 4.2"/>
</svg>`;

function achievementIconSvg(icon: AchievementDef['icon']): string {
  switch (icon) {
    case 'trophy':
      return ICON_TROPHY;
    case 'flame':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 2c1 4-1 5 2 8 2 2 4 4 4 7a6 6 0 0 1-12 0c0-3 2-5 3-7 0 2 1 3 2 3-1-4 0-8 1-11z"/>
      </svg>`;
    case 'crown':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 17l2-10 4.5 4L12 5l2.5 6L19 7l2 10H3z"/>
        <path d="M4 20h16"/>
      </svg>`;
    case 'comeback':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 12a8 8 0 0 1 13.7-5.6L20 9"/>
        <path d="M20 4v5h-5"/>
        <path d="M12 8v8M9 11l3-3 3 3"/>
      </svg>`;
    case 'streak5':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/>
      </svg>`;
    case 'shield':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z"/>
        <path d="M9 12l2 2 4-4"/>
      </svg>`;
    case 'shift':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M17 3l4 4-4 4"/>
        <path d="M3 11V9a2 2 0 0 1 2-2h16"/>
        <path d="M7 21l-4-4 4-4"/>
        <path d="M21 13v2a2 2 0 0 1-2 2H3"/>
      </svg>`;
    case 'medal':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="14" r="6"/>
        <path d="M8.5 3L11 8.5M15.5 3L13 8.5"/>
        <path d="M12 11v6M9.5 14h5"/>
      </svg>`;
  }
}

const REPETITION_LIMIT = 3;

// ==================== APP STATE ====================

interface DragState {
  pointerId: number;
  fromIndex: number;
  player: Player;
  startX: number;
  startY: number;
  active: boolean;
  hoveredCell: number | null;
  ghostEl: HTMLElement | null;
  cellWidth: number;
}

interface PendingMoveAnim {
  from: number | null;
  to: number;
}

function createInactiveTournament(): TournamentState {
  return {
    active: false,
    bestOf: 3,
    targetWins: 2,
    round: 1,
    starter: 'X',
    scores: { X: 0, O: 0 },
    draws: 0,
    history: [],
    champion: null,
  };
}

interface AppState {
  save: SaveData;
  screen: MatchStatus;
  board: Board;
  turn: Player;
  selectedIndex: number | null;
  lastFromIndex: number | null;
  lastPlacedIndex: number | null;
  pendingAnim: PendingMoveAnim | null;
  winResult: WinResult | null;
  drawReason: 'repetition' | null;
  positionCounts: Map<string, number>;
  sessionScores: { X: number; O: number };
  moveCount: number;
  aiThinking: boolean;
  showRules: boolean;
  showAchievements: boolean;
  paused: boolean;
  invalidCell: number | null;
  activeHint: SmartHint | null;
  facedThreat: { X: boolean; O: boolean };
  blocksMade: { X: number; O: number };
  tournament: TournamentState;
  toastAchievement: AchievementDef | null;
}

const sound = new SoundEngine();

const state: AppState = {
  save: {
    ...DEFAULT_SAVE_DATA,
    names: { ...DEFAULT_NAMES },
    stats: { ...DEFAULT_STATS },
    unlockedAchievements: [],
  },
  screen: 'menu',
  board: createEmptyBoard(),
  turn: 'X',
  selectedIndex: null,
  lastFromIndex: null,
  lastPlacedIndex: null,
  pendingAnim: null,
  winResult: null,
  drawReason: null,
  positionCounts: new Map(),
  sessionScores: { X: 0, O: 0 },
  moveCount: 0,
  aiThinking: false,
  showRules: false,
  showAchievements: false,
  paused: false,
  invalidCell: null,
  activeHint: null,
  facedThreat: { X: false, O: false },
  blocksMade: { X: 0, O: 0 },
  tournament: createInactiveTournament(),
  toastAchievement: null,
};

let dragState: DragState | null = null;
let suppressClickOnce = false;
let aiTimerId: number | null = null;
let aiRemainingMs = 0;
let aiScheduledAt = 0;
let invalidTimerId: number | null = null;
let gamesCompletedSinceAd = 0;
let saveDebounceId: number | null = null;
let toastQueue: AchievementDef[] = [];
let toastTimerId: number | null = null;

const appEl = document.getElementById('app')!;
const confettiCanvas = document.createElement('canvas');
confettiCanvas.className = 'confetti-canvas';
document.body.appendChild(confettiCanvas);
const confetti = new ConfettiBurst(confettiCanvas);

// ==================== HELPERS ====================

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function markSvg(player: Player): string {
  return player === 'X' ? SVG_X : SVG_O;
}

function isHumanTurn(): boolean {
  if (state.screen !== 'playing' || state.paused || state.aiThinking) return false;
  if (state.save.mode === 'pvp') return true;
  return state.turn === state.save.humanMark;
}

function rawPlayerName(player: Player): string {
  const { names, mode, humanMark } = state.save;
  if (mode === 'cpu') {
    if (player === humanMark) {
      return names.humanName.trim() || 'You';
    }
    return names.cpuName.trim() || 'Computer';
  }
  return player === 'X'
    ? names.p1Name.trim() || 'Player 1'
    : names.p2Name.trim() || 'Player 2';
}

function playerLabel(player: Player): string {
  return escapeHtml(rawPlayerName(player));
}

function cancelAITimer(): void {
  if (aiTimerId !== null) {
    window.clearTimeout(aiTimerId);
    aiTimerId = null;
  }
  aiRemainingMs = 0;
  aiScheduledAt = 0;
}

function pauseAITimer(): void {
  if (aiTimerId !== null) {
    window.clearTimeout(aiTimerId);
    aiTimerId = null;
    aiRemainingMs = Math.max(80, aiRemainingMs - (performance.now() - aiScheduledAt));
  }
}

function resumeAITimer(): void {
  if (state.aiThinking && aiTimerId === null && state.screen === 'playing' && !state.paused) {
    const delay = aiRemainingMs > 0 ? aiRemainingMs : 300;
    aiScheduledAt = performance.now();
    aiRemainingMs = delay;
    aiTimerId = window.setTimeout(executeAIMove, delay);
  }
}

function scheduleAIMove(): void {
  cancelAITimer();
  if (state.screen !== 'playing' || state.save.mode !== 'cpu') return;
  if (state.turn === state.save.humanMark) return;

  state.aiThinking = true;
  const phase = getPhase(state.board, state.turn);
  const baseDelay = phase === 'move' ? 560 : 420;
  const jitter = Math.floor(Math.random() * 180);
  aiRemainingMs = baseDelay + jitter;
  aiScheduledAt = performance.now();

  if (!state.paused) {
    aiTimerId = window.setTimeout(executeAIMove, aiRemainingMs);
  }
  render();
}

function executeAIMove(): void {
  aiTimerId = null;
  aiRemainingMs = 0;
  if (state.screen !== 'playing' || state.paused || !state.aiThinking) return;

  const move = chooseAIMove(state.board, state.turn, state.save.difficulty, state.positionCounts);
  state.aiThinking = false;
  commitMove(move);
}

function cleanupDrag(): void {
  if (!dragState) return;
  if (dragState.ghostEl) {
    dragState.ghostEl.remove();
  }
  dragState = null;
}

function persistSave(): void {
  void saveGameData(state.save);
}

function persistSaveDebounced(): void {
  if (saveDebounceId !== null) window.clearTimeout(saveDebounceId);
  saveDebounceId = window.setTimeout(() => {
    saveDebounceId = null;
    persistSave();
  }, 220);
}

// ==================== ACHIEVEMENT TOASTS ====================

function queueAchievements(defs: AchievementDef[]): void {
  if (defs.length === 0) return;
  const unlockedSet = new Set(state.save.unlockedAchievements);
  for (const def of defs) {
    if (!unlockedSet.has(def.id)) {
      unlockedSet.add(def.id);
      toastQueue.push(def);
    }
  }
  state.save.unlockedAchievements = Array.from(unlockedSet);
  persistSave();
  if (!state.toastAchievement) {
    showNextToast();
  }
}

function showNextToast(): void {
  if (toastTimerId !== null) {
    window.clearTimeout(toastTimerId);
    toastTimerId = null;
  }
  const next = toastQueue.shift() ?? null;
  state.toastAchievement = next;
  renderToastOnly();
  if (!next) return;

  sound.playAchievement();
  toastTimerId = window.setTimeout(() => {
    toastTimerId = null;
    showNextToast();
  }, 3400);
}

function renderToastHtml(): string {
  const ach = state.toastAchievement;
  if (!ach) return '';
  return `
    <div class="achievement-toast" role="status" aria-live="polite">
      <span class="toast-icon">${achievementIconSvg(ach.icon)}</span>
      <div class="toast-copy">
        <span class="toast-kicker">Achievement Unlocked!</span>
        <span class="toast-title">${escapeHtml(ach.title)}</span>
      </div>
    </div>
  `;
}

function renderToastOnly(): void {
  const existing = document.querySelector('.achievement-toast');
  if (existing) existing.remove();
  if (!state.toastAchievement) return;
  const wrapper = document.createElement('div');
  wrapper.innerHTML = renderToastHtml().trim();
  if (wrapper.firstElementChild) {
    appEl.appendChild(wrapper.firstElementChild);
  }
}

// ==================== SMART HINTS ====================

function toggleSmartHint(): void {
  if (!isHumanTurn()) return;
  sound.unlock();

  if (state.activeHint) {
    state.activeHint = null;
    sound.playClick();
    render();
    return;
  }

  const opp = otherPlayer(state.turn);
  const hint = computeSmartHint(state.board, state.turn, rawPlayerName(opp), state.positionCounts);
  if (!hint) return;

  state.activeHint = hint;
  sound.playHint();
  render();
}

// ==================== 3D TABLETOP MOUSE TILT ====================

function updateBoardTilt(clientX: number, clientY: number): void {
  const plane = document.querySelector<HTMLElement>('.board-3d-plane');
  if (!plane || state.screen !== 'playing' || dragState?.active) return;

  const nx = (clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
  const ny = (clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  const tiltY = Math.max(-5.5, Math.min(5.5, nx * 5.2));
  const tiltX = Math.max(6.5, Math.min(15.5, 11 - ny * 4.2));
  plane.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
  plane.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
}

function resetBoardTilt(): void {
  const plane = document.querySelector<HTMLElement>('.board-3d-plane');
  if (!plane) return;
  plane.style.setProperty('--tilt-x', '11deg');
  plane.style.setProperty('--tilt-y', '0deg');
}

// ==================== MATCH & TOURNAMENT FLOW ====================

function startTournamentState(bestOf: TournamentBestOf): void {
  state.tournament = {
    active: true,
    bestOf,
    targetWins: bestOf === 5 ? 3 : 2,
    round: 1,
    starter: 'X',
    scores: { X: 0, O: 0 },
    draws: 0,
    history: [],
    champion: null,
  };
}

function resetMatchState(starter: Player = 'X', resetSessionScores = false): void {
  cancelAITimer();
  cleanupDrag();
  confetti.clear();

  state.board = createEmptyBoard();
  state.turn = starter;
  state.selectedIndex = null;
  state.lastFromIndex = null;
  state.lastPlacedIndex = null;
  state.pendingAnim = null;
  state.winResult = null;
  state.drawReason = null;
  state.moveCount = 0;
  state.aiThinking = false;
  state.invalidCell = null;
  state.activeHint = null;
  state.facedThreat = { X: false, O: false };
  state.blocksMade = { X: 0, O: 0 };
  state.positionCounts = new Map([[getPositionKey(state.board, state.turn), 1]]);
  if (resetSessionScores) {
    state.sessionScores = { X: 0, O: 0 };
  }
  state.screen = 'playing';
}

function startNewGame(): void {
  sound.unlock();
  sound.playClick();
  persistSave();

  if (state.save.matchFormat === 'tournament') {
    startTournamentState(state.save.tournamentBestOf);
    resetMatchState(state.tournament.starter, true);
  } else {
    state.tournament = createInactiveTournament();
    resetMatchState('X', true);
  }

  render();
  if (state.save.mode === 'cpu' && state.turn !== state.save.humanMark) {
    scheduleAIMove();
  }
}

async function handleNextRoundOrRematch(): Promise<void> {
  sound.unlock();
  sound.playClick();

  if (state.tournament.active) {
    if (state.tournament.champion !== null) {
      if (gamesCompletedSinceAd >= 2) {
        gamesCompletedSinceAd = 0;
        await requestInterstitialIfAvailable();
      }
      startTournamentState(state.save.tournamentBestOf);
      resetMatchState(state.tournament.starter, true);
    } else {
      // Next round in tournament: alternate who goes first for fairness
      state.tournament.round += 1;
      state.tournament.starter = otherPlayer(state.tournament.starter);
      resetMatchState(state.tournament.starter, false);
    }
    render();
    if (state.save.mode === 'cpu' && state.turn !== state.save.humanMark) {
      scheduleAIMove();
    }
    return;
  }

  if (gamesCompletedSinceAd >= 2) {
    gamesCompletedSinceAd = 0;
    await requestInterstitialIfAvailable();
  }
  resetMatchState('X', false);
  render();
  if (state.save.mode === 'cpu' && state.turn !== state.save.humanMark) {
    scheduleAIMove();
  }
}

async function goToMenu(): Promise<void> {
  sound.unlock();
  sound.playClick();
  cancelAITimer();
  cleanupDrag();
  confetti.clear();
  if (state.screen === 'win' || state.screen === 'draw') {
    if (gamesCompletedSinceAd >= 2) {
      gamesCompletedSinceAd = 0;
      await requestInterstitialIfAvailable();
    }
  }
  state.screen = 'menu';
  state.aiThinking = false;
  state.selectedIndex = null;
  state.activeHint = null;
  render();
}

function commitMove(move: GameMove): void {
  if (!isLegalMove(state.board, move)) return;

  const opp = otherPlayer(move.player);
  const oppThreatsBefore = findImmediateWinningMoves(state.board, opp);
  if (oppThreatsBefore.length > 0) {
    state.facedThreat[move.player] = true;
  }

  let fromRect: DOMRect | null = null;
  if (move.from !== null) {
    const fromCell = document.querySelector<HTMLElement>(`.cell[data-index="${move.from}"] .piece`);
    if (fromCell) fromRect = fromCell.getBoundingClientRect();
  }

  state.board = applyMove(state.board, move);
  state.selectedIndex = null;
  state.activeHint = null;
  state.lastFromIndex = move.from;
  state.lastPlacedIndex = move.to;
  state.pendingAnim = { from: move.from, to: move.to };
  state.moveCount += 1;

  if (move.from === null) {
    sound.playPlace(move.player === 'X');
  } else {
    sound.playRelocate(move.player === 'X');
  }

  const winner = checkWinner(state.board);
  if (winner) {
    handleWin(winner, move.from !== null);
    render();
    runMoveGlide(move.to, fromRect);
    triggerWinCelebration(winner, state.tournament.active && state.tournament.champion !== null);
    return;
  }

  // Track successful defensive block (stopped an immediate winning threat)
  if (oppThreatsBefore.length > 0) {
    const oppThreatsAfter = findImmediateWinningMoves(state.board, opp);
    if (oppThreatsAfter.length === 0) {
      state.blocksMade[move.player] += 1;
    }
  }

  const nextTurn = opp;
  // Flag if the next player starts their turn under an immediate threat
  if (findImmediateWinningMoves(state.board, move.player).length > 0) {
    state.facedThreat[nextTurn] = true;
  }

  const posKey = getPositionKey(state.board, nextTurn);
  const occurrences = (state.positionCounts.get(posKey) ?? 0) + 1;
  state.positionCounts.set(posKey, occurrences);

  if (occurrences >= REPETITION_LIMIT) {
    handleDraw();
    render();
    runMoveGlide(move.to, fromRect);
    return;
  }

  state.turn = nextTurn;
  render();
  runMoveGlide(move.to, fromRect);

  if (state.save.mode === 'cpu' && state.turn !== state.save.humanMark) {
    scheduleAIMove();
  }
}

function runMoveGlide(toIndex: number, fromRect: DOMRect | null): void {
  if (!fromRect) return;
  const pieceEl = document.querySelector<HTMLElement>(`.cell[data-index="${toIndex}"] .piece`);
  if (!pieceEl) return;

  const toRect = pieceEl.getBoundingClientRect();
  const dx = fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2);
  const dy = fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2);

  if (Math.hypot(dx, dy) < 2) return;

  pieceEl.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) translateZ(26px) scale(1.1)` },
      { transform: 'translate(0, -3px) translateZ(10px) scale(1)' },
    ],
    {
      duration: 290,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    },
  );
}

function handleWin(result: WinResult, wonByShift: boolean): void {
  cancelAITimer();
  state.screen = 'win';
  state.winResult = result;
  state.sessionScores[result.winner] += 1;
  gamesCompletedSinceAd += 1;

  const loser = otherPlayer(result.winner);
  let wasTrailingInTournament = false;
  let clinchedTournament = false;

  if (state.tournament.active) {
    wasTrailingInTournament =
      state.tournament.scores[result.winner] < state.tournament.scores[loser];
    state.tournament.scores[result.winner] += 1;
    state.tournament.history.push({ round: state.tournament.round, winner: result.winner });
    if (state.tournament.scores[result.winner] >= state.tournament.targetWins) {
      state.tournament.champion = result.winner;
      clinchedTournament = true;
    }
  }

  const stats = state.save.stats;
  const isHumanWinner =
    state.save.mode === 'pvp' || result.winner === state.save.humanMark;

  if (state.save.mode === 'cpu') {
    if (isHumanWinner) {
      if (state.save.difficulty === 'easy') {
        stats.cpuEasyWins += 1;
        stats.totalScore += 10;
      } else if (state.save.difficulty === 'medium') {
        stats.cpuMediumWins += 1;
        stats.totalScore += 25;
      } else {
        stats.cpuHardWins += 1;
        stats.totalScore += 50;
      }
      if (clinchedTournament) {
        stats.tournamentsWon += 1;
        stats.totalScore += state.tournament.bestOf === 5 ? 60 : 35;
      }
      stats.currentStreak += 1;
      stats.bestStreak = Math.max(stats.bestStreak, stats.currentStreak);
      if (clinchedTournament) sound.playTournamentWin();
      else sound.playWin();
      void sendPlayerScore(stats.totalScore);
    } else {
      stats.cpuLosses += 1;
      stats.currentStreak = 0;
      sound.playLose();
    }
  } else {
    if (result.winner === 'X') stats.pvpXWins += 1;
    else stats.pvpOWins += 1;
    if (clinchedTournament) {
      stats.tournamentsWon += 1;
      sound.playTournamentWin();
    } else {
      sound.playWin();
    }
  }

  const unlockedSet = new Set(state.save.unlockedAchievements);
  const newAchievements = evaluateNewAchievements(
    {
      mode: state.save.mode,
      difficulty: state.save.difficulty,
      humanWon: isHumanWinner,
      isDraw: false,
      cpuStreak: stats.currentStreak,
      facedThreat: state.facedThreat[result.winner],
      blocksMade: state.save.mode === 'cpu' ? state.blocksMade[state.save.humanMark] : state.blocksMade[result.winner],
      wonByShift: isHumanWinner && wonByShift,
      wasTrailingInTournament,
      wonTournament: clinchedTournament && isHumanWinner,
    },
    unlockedSet,
  );

  persistSave();
  if (newAchievements.length > 0) {
    window.setTimeout(() => queueAchievements(newAchievements), 320);
  }
}

function handleDraw(): void {
  cancelAITimer();
  state.screen = 'draw';
  state.drawReason = 'repetition';
  gamesCompletedSinceAd += 1;

  if (state.tournament.active) {
    state.tournament.draws += 1;
    state.tournament.history.push({ round: state.tournament.round, winner: 'draw' });
  }

  if (state.save.mode === 'cpu') {
    state.save.stats.cpuDraws += 1;
  } else {
    state.save.stats.pvpDraws += 1;
  }

  const unlockedSet = new Set(state.save.unlockedAchievements);
  const bestBlockCount =
    state.save.mode === 'cpu'
      ? state.blocksMade[state.save.humanMark]
      : Math.max(state.blocksMade.X, state.blocksMade.O);
  const newAchievements = evaluateNewAchievements(
    {
      mode: state.save.mode,
      difficulty: state.save.difficulty,
      humanWon: false,
      isDraw: true,
      cpuStreak: state.save.stats.currentStreak,
      facedThreat: false,
      blocksMade: bestBlockCount,
      wonByShift: false,
      wasTrailingInTournament: false,
      wonTournament: false,
    },
    unlockedSet,
  );

  sound.playDraw();
  persistSave();
  if (newAchievements.length > 0) {
    window.setTimeout(() => queueAchievements(newAchievements), 280);
  }
}

function triggerWinCelebration(result: WinResult, isChampion: boolean): void {
  const middleIdx = result.line[1];
  const cellEl = document.querySelector<HTMLElement>(`.cell[data-index="${middleIdx}"]`);
  const rect = cellEl?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
  const color = result.winner === 'X' ? '#d95a38' : '#1c7f77';
  confetti.burst(x, y, color);

  window.setTimeout(() => {
    if (state.screen === 'win' && !state.paused) {
      confetti.burst(x, y - 30, '#e6a82b');
    }
  }, 260);

  if (isChampion) {
    window.setTimeout(() => {
      if (state.screen === 'win' && !state.paused) {
        confetti.burst(window.innerWidth * 0.28, window.innerHeight * 0.35, color);
        confetti.burst(window.innerWidth * 0.72, window.innerHeight * 0.35, '#e6a82b');
      }
    }, 620);
  }
}

function pulseInvalid(cellIndex: number): void {
  sound.playInvalid();
  state.invalidCell = cellIndex;
  if (invalidTimerId !== null) window.clearTimeout(invalidTimerId);
  render();
  invalidTimerId = window.setTimeout(() => {
    state.invalidCell = null;
    invalidTimerId = null;
    const cell = document.querySelector<HTMLElement>(`.cell[data-index="${cellIndex}"]`);
    cell?.classList.remove('is-invalid');
  }, 300);
}

// ==================== CELL INTERACTION (CLICK + DRAG) ====================

function handleCellClick(index: number): void {
  if (suppressClickOnce) {
    suppressClickOnce = false;
    return;
  }
  if (!isHumanTurn()) return;
  sound.unlock();

  const phase = getPhase(state.board, state.turn);
  const cellValue = state.board[index];

  if (phase === 'place') {
    if (cellValue === null) {
      commitMove({ player: state.turn, from: null, to: index });
    } else {
      pulseInvalid(index);
    }
    return;
  }

  if (cellValue === state.turn) {
    if (state.selectedIndex === index) {
      state.selectedIndex = null;
      sound.playPutDown();
    } else {
      state.selectedIndex = index;
      sound.playPickUp();
    }
    render();
    return;
  }

  if (cellValue === null) {
    if (state.selectedIndex !== null) {
      commitMove({ player: state.turn, from: state.selectedIndex, to: index });
    } else {
      pulseInvalid(index);
    }
    return;
  }

  pulseInvalid(index);
}

function handleCellPointerDown(e: PointerEvent, index: number): void {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  if (!isHumanTurn()) return;

  const phase = getPhase(state.board, state.turn);
  if (phase !== 'move' || state.board[index] !== state.turn) return;

  sound.unlock();
  const cellEl = e.currentTarget as HTMLElement;
  const width = cellEl.offsetWidth * 0.8;

  dragState = {
    pointerId: e.pointerId,
    fromIndex: index,
    player: state.turn,
    startX: e.clientX,
    startY: e.clientY,
    active: false,
    hoveredCell: null,
    ghostEl: null,
    cellWidth: width,
  };
}

function handleGlobalPointerMove(e: PointerEvent): void {
  if (e.pointerType === 'mouse') {
    updateBoardTilt(e.clientX, e.clientY);
  }

  if (!dragState || e.pointerId !== dragState.pointerId) return;

  const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
  if (!dragState.active && dist >= 7) {
    dragState.active = true;
    state.selectedIndex = dragState.fromIndex;
    sound.playPickUp();

    const ghost = document.createElement('div');
    ghost.className = `drag-ghost is-${dragState.player.toLowerCase()}`;
    ghost.style.width = `${dragState.cellWidth}px`;
    ghost.style.height = `${dragState.cellWidth}px`;
    ghost.innerHTML = markSvg(dragState.player);
    ghost.style.left = `${e.clientX}px`;
    ghost.style.top = `${e.clientY}px`;
    document.body.appendChild(ghost);
    dragState.ghostEl = ghost;
    render();
  }

  if (dragState.active && dragState.ghostEl) {
    dragState.ghostEl.style.left = `${e.clientX}px`;
    dragState.ghostEl.style.top = `${e.clientY}px`;

    const elUnder = document.elementFromPoint(e.clientX, e.clientY);
    const targetCell = elUnder?.closest<HTMLElement>('.cell');
    const nextHover = targetCell ? Number(targetCell.dataset.index) : null;
    const validTarget =
      nextHover !== null && state.board[nextHover] === null ? nextHover : null;

    if (dragState.hoveredCell !== validTarget) {
      if (dragState.hoveredCell !== null) {
        document
          .querySelector(`.cell[data-index="${dragState.hoveredCell}"]`)
          ?.classList.remove('is-drag-over');
      }
      if (validTarget !== null) {
        document
          .querySelector(`.cell[data-index="${validTarget}"]`)
          ?.classList.add('is-drag-over');
      }
      dragState.hoveredCell = validTarget;
    }
  }
}

function handleGlobalPointerUp(e: PointerEvent): void {
  if (!dragState || e.pointerId !== dragState.pointerId) return;

  const finishedDrag = dragState;
  cleanupDrag();

  if (!finishedDrag.active) return;

  suppressClickOnce = true;
  window.setTimeout(() => {
    suppressClickOnce = false;
  }, 60);

  if (
    finishedDrag.hoveredCell !== null &&
    state.board[finishedDrag.hoveredCell] === null &&
    isHumanTurn()
  ) {
    commitMove({
      player: finishedDrag.player,
      from: finishedDrag.fromIndex,
      to: finishedDrag.hoveredCell,
    });
  } else {
    render();
  }
}

function handleGlobalKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    if (state.showAchievements) {
      state.showAchievements = false;
      render();
    } else if (state.showRules) {
      state.showRules = false;
      render();
    } else if (state.activeHint) {
      state.activeHint = null;
      render();
    } else if (state.selectedIndex !== null) {
      state.selectedIndex = null;
      sound.playPutDown();
      render();
    }
  }
}

// ==================== RENDERING ====================

function getStatusBanner(): { text: string; className: string; dots?: boolean } {
  if (state.screen === 'win' && state.winResult) {
    const winner = state.winResult.winner;
    if (state.tournament.active && state.tournament.champion) {
      return {
        text: `${playerLabel(winner)} wins the Tournament!`,
        className: 'status-banner is-champion',
      };
    }
    return {
      text: `${playerLabel(winner)} wins${state.tournament.active ? ` Round ${state.tournament.round}` : ''}!`,
      className: 'status-banner is-win',
    };
  }

  if (state.screen === 'draw') {
    return {
      text: state.tournament.active
        ? `Round ${state.tournament.round} draw — repeated position`
        : 'Draw — same position repeated 3 times',
      className: 'status-banner is-draw',
    };
  }

  const label = playerLabel(state.turn);
  if (state.aiThinking) {
    return {
      text: `${label} thinking`,
      className: 'status-banner is-thinking',
      dots: true,
    };
  }

  const phase = getPhase(state.board, state.turn);
  if (phase === 'place') {
    const left = getRemainingPieces(state.board, state.turn);
    return {
      text: `${label} · Place ${state.turn} (${left} left)`,
      className: 'status-banner',
    };
  }

  const shiftClass = state.turn === 'X' ? 'status-banner is-shift-x' : 'status-banner is-shift-o';
  if (state.selectedIndex !== null) {
    return {
      text: `${label} · Tap an empty square for ${state.turn}`,
      className: shiftClass,
    };
  }
  return {
    text: `${label} · Move an ${state.turn}`,
    className: shiftClass,
  };
}

function renderHintBanner(): string {
  const hint = state.activeHint;
  if (!hint || state.screen !== 'playing') return '';
  return `
    <div class="hint-banner is-${hint.kind}" role="status" aria-live="polite">
      <span class="hint-pill-icon">${ICON_BULB}</span>
      <div class="hint-copy">
        <span class="hint-title">${escapeHtml(hint.title)}</span>
        <span class="hint-reason">${escapeHtml(hint.reason)}</span>
      </div>
      <button id="btn-dismiss-hint" class="hint-close" type="button" aria-label="Dismiss hint">&times;</button>
    </div>
  `;
}

function renderTournamentBar(): string {
  const t = state.tournament;
  if (!t.active) return '';

  const pipsFor = (p: Player) => {
    let html = '';
    for (let i = 0; i < t.targetWins; i++) {
      html += `<span class="t-pip ${i < t.scores[p] ? `is-won is-${p.toLowerCase()}` : ''}"></span>`;
    }
    return html;
  };

  const matchPoint =
    !t.champion &&
    (t.scores.X === t.targetWins - 1 || t.scores.O === t.targetWins - 1);

  const badgeText = t.champion
    ? 'CHAMPION CROWNED'
    : matchPoint
      ? `MATCH POINT · R${t.round}`
      : `ROUND ${t.round} · BO${t.bestOf}`;

  return `
    <div class="tournament-bar ${t.champion ? 'is-final' : matchPoint ? 'is-match-point' : ''}" aria-label="Tournament scoreboard">
      <div class="t-side is-x">
        <span class="t-pips">${pipsFor('X')}</span>
        <span class="t-score">${t.scores.X}</span>
      </div>
      <span class="t-center">${badgeText}</span>
      <div class="t-side is-o">
        <span class="t-score">${t.scores.O}</span>
        <span class="t-pips">${pipsFor('O')}</span>
      </div>
    </div>
  `;
}

function renderPlayerCard(player: Player): string {
  const isTurn = state.screen === 'playing' && state.turn === player;
  const isWinner = state.screen === 'win' && state.winResult?.winner === player;
  const remaining = getRemainingPieces(state.board, player);
  const inShift = remaining === 0;
  const lower = player.toLowerCase();
  const displayScore = state.tournament.active
    ? state.tournament.scores[player]
    : state.sessionScores[player];

  let pipsHtml = '';
  for (let i = 0; i < MAX_PIECES_PER_PLAYER; i++) {
    const filled = i < remaining;
    pipsHtml += `<span class="pip ${filled ? `is-filled is-${lower}` : 'is-empty'}"></span>`;
  }

  const pipsText = inShift ? 'Shift' : `${remaining} left`;
  const activeClass = isTurn || isWinner ? 'is-active' : state.screen === 'playing' ? 'is-inactive' : '';

  return `
    <div class="player-card is-${lower} ${activeClass}">
      <div class="player-info">
        <div class="player-name-row">
          <span class="player-mark-badge is-${lower}">${markSvg(player)}</span>
          <span class="player-name">${playerLabel(player)}</span>
        </div>
        <div class="pips-row" aria-label="${remaining} pieces left to place">
          ${pipsHtml}
          <span class="pips-label ${inShift ? 'is-shift' : ''}">${pipsText}</span>
        </div>
      </div>
      <div class="player-score">${displayScore}</div>
    </div>
  `;
}

function renderWinLineSvg(): string {
  if (state.screen !== 'win' || !state.winResult) return '';
  const cls = state.winResult.winner === 'X' ? 'is-x' : 'is-o';
  return `<svg class="win-line-svg" aria-hidden="true"><line id="win-line-el" class="win-line-path ${cls}" x1="0" y1="0" x2="0" y2="0" /></svg>`;
}

function alignWinLineSvg(): void {
  if (state.screen !== 'win' || !state.winResult) return;
  const svg = document.querySelector<SVGSVGElement>('.win-line-svg');
  const lineEl = document.getElementById('win-line-el');
  const tray = document.querySelector<HTMLElement>('.board-tray');
  const startCell = document.querySelector<HTMLElement>(`.cell[data-index="${state.winResult.line[0]}"]`);
  const endCell = document.querySelector<HTMLElement>(`.cell[data-index="${state.winResult.line[2]}"]`);
  if (!svg || !lineEl || !tray || !startCell || !endCell) return;

  const w = tray.offsetWidth || 1;
  const h = tray.offsetHeight || 1;
  const x1 = startCell.offsetLeft + startCell.offsetWidth / 2;
  const y1 = startCell.offsetTop + startCell.offsetHeight / 2;
  const x2 = endCell.offsetLeft + endCell.offsetWidth / 2;
  const y2 = endCell.offsetTop + endCell.offsetHeight / 2;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const pad = Math.min(startCell.offsetWidth, startCell.offsetHeight) * 0.14;
  const ex1 = x1 - (dx / len) * pad;
  const ey1 = y1 - (dy / len) * pad;
  const ex2 = x2 + (dx / len) * pad;
  const ey2 = y2 + (dy / len) * pad;
  const totalLen = Math.ceil(len + pad * 2);

  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  lineEl.setAttribute('x1', ex1.toFixed(1));
  lineEl.setAttribute('y1', ey1.toFixed(1));
  lineEl.setAttribute('x2', ex2.toFixed(1));
  lineEl.setAttribute('y2', ey2.toFixed(1));
  lineEl.style.strokeDasharray = `${totalLen}`;
  lineEl.style.strokeDashoffset = `${totalLen}`;
}

function renderResultStage(): string {
  const isTournament = state.tournament.active;
  const isChampion = isTournament && state.tournament.champion !== null;

  const primaryLabel = isChampion
    ? 'New Tournament'
    : isTournament
      ? `Next Round (${state.tournament.round + 1})`
      : 'Play Again';

  const historyDots = isTournament
    ? `
      <div class="t-history-row" aria-label="Round history">
        ${state.tournament.history
          .map(
            (r) =>
              `<span class="t-hist-dot is-${r.winner === 'draw' ? 'draw' : r.winner.toLowerCase()}" title="Round ${r.round}: ${r.winner === 'draw' ? 'Draw' : rawPlayerName(r.winner)}">R${r.round}</span>`,
          )
          .join('')}
      </div>
    `
    : '';

  if (state.screen === 'win' && state.winResult) {
    const winner = state.winResult.winner;
    const loser = otherPlayer(winner);
    return `
      <div class="result-stage ${isChampion ? 'is-champion-stage' : ''}">
        ${
          isChampion
            ? `<div class="champion-banner">${ICON_TROPHY} <span>${playerLabel(winner)} · BO${state.tournament.bestOf} Champion (${state.tournament.scores[winner]}–${state.tournament.scores[loser]})</span></div>`
            : ''
        }
        <div class="mascots-strip" aria-label="Match reactions">
          <div class="mascot-card is-dance">
            ${renderMascotSvg(winner, 'dance')}
            <div class="mascot-meta">
              <span class="mascot-name">${playerLabel(winner)}</span>
              <span class="mascot-tag">${isChampion ? 'Champion!' : 'Dancing!'}</span>
            </div>
          </div>
          <div class="mascot-card is-cry">
            ${renderMascotSvg(loser, 'cry')}
            <div class="mascot-meta">
              <span class="mascot-name">${playerLabel(loser)}</span>
              <span class="mascot-tag">Crying...</span>
            </div>
          </div>
        </div>
        ${historyDots}
        <div class="result-actions">
          <button id="btn-menu-end" class="btn" type="button">Menu</button>
          <button id="btn-rematch" class="btn is-primary" type="button">${ICON_RESTART} ${primaryLabel}</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="result-stage">
      <div class="mascots-strip" aria-label="Draw reaction">
        <div class="mascot-card">
          ${renderMascotSvg('X', 'shrug')}
          <div class="mascot-meta">
            <span class="mascot-name">${playerLabel('X')}</span>
            <span class="mascot-tag">Tie game</span>
          </div>
        </div>
        <div class="mascot-card">
          ${renderMascotSvg('O', 'shrug')}
          <div class="mascot-meta">
            <span class="mascot-name">${playerLabel('O')}</span>
            <span class="mascot-tag">Tie game</span>
          </div>
        </div>
      </div>
      ${historyDots}
      <div class="result-actions">
        <button id="btn-menu-end" class="btn" type="button">Menu</button>
        <button id="btn-rematch" class="btn is-primary" type="button">${ICON_RESTART} ${primaryLabel}</button>
      </div>
    </div>
  `;
}

function renderMenu(): string {
  const {
    mode,
    matchFormat,
    tournamentBestOf,
    difficulty,
    humanMark,
    names,
    stats,
    unlockedAchievements,
  } = state.save;
  const cpuTotalWins = stats.cpuEasyWins + stats.cpuMediumWins + stats.cpuHardWins;
  const hasStats =
    cpuTotalWins + stats.cpuLosses + stats.cpuDraws + stats.pvpXWins + stats.pvpOWins + stats.tournamentsWon > 0;

  const namesHtml =
    mode === 'cpu'
      ? `
        <div>
          <div class="section-label">Player Names</div>
          <div class="names-grid">
            <div class="name-field">
              <span class="name-badge is-${humanMark.toLowerCase()}">${markSvg(humanMark)}</span>
              <input
                id="input-human-name"
                class="name-input is-${humanMark.toLowerCase()}"
                type="text"
                maxlength="${MAX_NAME_LENGTH}"
                placeholder="Your name"
                aria-label="Your name"
                value="${escapeHtml(names.humanName)}"
              />
            </div>
            <div class="name-field">
              <span class="name-badge is-${otherPlayer(humanMark).toLowerCase()}">${markSvg(otherPlayer(humanMark))}</span>
              <input
                id="input-cpu-name"
                class="name-input is-${otherPlayer(humanMark).toLowerCase()}"
                type="text"
                maxlength="${MAX_NAME_LENGTH}"
                placeholder="Computer"
                aria-label="Computer opponent name"
                value="${escapeHtml(names.cpuName)}"
              />
            </div>
          </div>
        </div>
      `
      : `
        <div>
          <div class="section-label">Player Names</div>
          <div class="names-grid">
            <div class="name-field">
              <span class="name-badge is-x">${SVG_X}</span>
              <input
                id="input-p1-name"
                class="name-input is-x"
                type="text"
                maxlength="${MAX_NAME_LENGTH}"
                placeholder="Player 1"
                aria-label="Player 1 name"
                value="${escapeHtml(names.p1Name)}"
              />
            </div>
            <div class="name-field">
              <span class="name-badge is-o">${SVG_O}</span>
              <input
                id="input-p2-name"
                class="name-input is-o"
                type="text"
                maxlength="${MAX_NAME_LENGTH}"
                placeholder="Player 2"
                aria-label="Player 2 name"
                value="${escapeHtml(names.p2Name)}"
              />
            </div>
          </div>
        </div>
      `;

  return `
    <div class="menu-screen">
      <div class="menu-header-bar">
        <button id="btn-achievements" class="icon-btn icon-btn-pill" type="button" aria-label="Achievements (${unlockedAchievements.length} of ${ACHIEVEMENTS.length})" title="Achievements">
          ${ICON_TROPHY}
          <span class="badge-count">${unlockedAchievements.length}/${ACHIEVEMENTS.length}</span>
        </button>
        <button id="btn-rules" class="icon-btn" type="button" aria-label="How to play" title="How to play">
          ${ICON_HELP}
        </button>
        <button id="btn-sound" class="icon-btn ${sound.isEffectiveEnabled() ? '' : 'is-muted'}" type="button" aria-label="${sound.isEffectiveEnabled() ? 'Mute sound' : 'Unmute sound'}" title="${sound.isEffectiveEnabled() ? 'Mute sound' : 'Unmute sound'}">
          ${sound.isEffectiveEnabled() ? ICON_SOUND_ON : ICON_SOUND_OFF}
        </button>
      </div>

      <div class="hero">
        <div class="hero-emblem-stage" aria-hidden="true">
          <div class="hero-emblem">
            <div class="emblem-cell"><span class="emblem-tile is-x">${SVG_X}</span></div>
            <div class="emblem-cell"></div>
            <div class="emblem-cell"><span class="emblem-tile is-o">${SVG_O}</span></div>
            <div class="emblem-cell"></div>
            <div class="emblem-cell"><span class="emblem-tile is-x emblem-shift">${SVG_X}</span></div>
            <div class="emblem-cell"></div>
            <div class="emblem-cell"><span class="emblem-tile is-o emblem-shift-alt">${SVG_O}</span></div>
            <div class="emblem-cell"></div>
            <div class="emblem-cell"><span class="emblem-tile is-x">${SVG_X}</span></div>
          </div>
        </div>
        <h1 class="hero-title">Tic Tac <span class="accent-trio">Trio</span></h1>
        <p class="hero-subtitle">3 marks each. Place them, then shift in 3D to win.</p>
      </div>

      <div class="menu-card">
        <div>
          <div class="section-label">Game Mode</div>
          <div class="mode-grid">
            <button id="btn-mode-cpu" class="mode-btn ${mode === 'cpu' ? 'is-active' : ''}" type="button">
              <span class="mode-btn-title">${ICON_CPU} Vs Computer</span>
              <span class="mode-btn-sub">Solo challenge</span>
            </button>
            <button id="btn-mode-pvp" class="mode-btn ${mode === 'pvp' ? 'is-active' : ''}" type="button">
              <span class="mode-btn-title">${ICON_PVP} 2 Players</span>
              <span class="mode-btn-sub">Pass &amp; play</span>
            </button>
          </div>
        </div>

        <div>
          <div class="section-label">Match Format</div>
          <div class="segmented two-col" role="group" aria-label="Match format">
            <button class="seg-btn ${matchFormat === 'quick' ? 'is-active' : ''}" data-format="quick" type="button">Quick Match</button>
            <button class="seg-btn ${matchFormat === 'tournament' ? 'is-active' : ''}" data-format="tournament" type="button">Tournament</button>
          </div>
          ${
            matchFormat === 'tournament'
              ? `
            <div class="segmented two-col sub-seg" role="group" aria-label="Tournament length">
              <button class="seg-btn ${tournamentBestOf === 3 ? 'is-active' : ''}" data-bestof="3" type="button">Best of 3 (First to 2)</button>
              <button class="seg-btn ${tournamentBestOf === 5 ? 'is-active' : ''}" data-bestof="5" type="button">Best of 5 (First to 3)</button>
            </div>
          `
              : ''
          }
        </div>

        ${namesHtml}

        ${
          mode === 'cpu'
            ? `
          <div class="cpu-options">
            <div class="cpu-options-row">
              <div>
                <div class="section-label">Difficulty</div>
                <div class="segmented" role="group" aria-label="AI Difficulty">
                  <button class="seg-btn ${difficulty === 'easy' ? 'is-active' : ''}" data-diff="easy" type="button">Easy</button>
                  <button class="seg-btn ${difficulty === 'medium' ? 'is-active' : ''}" data-diff="medium" type="button">Medium</button>
                  <button class="seg-btn ${difficulty === 'hard' ? 'is-active' : ''}" data-diff="hard" type="button">Hard</button>
                </div>
              </div>
              <div>
                <div class="section-label">Play As</div>
                <div class="segmented two-col" role="group" aria-label="Choose your mark">
                  <button class="seg-btn ${humanMark === 'X' ? 'is-active' : ''}" data-mark="X" type="button">
                    <span class="seg-dot is-x"></span> X
                  </button>
                  <button class="seg-btn ${humanMark === 'O' ? 'is-active' : ''}" data-mark="O" type="button">
                    <span class="seg-dot is-o"></span> O
                  </button>
                </div>
              </div>
            </div>
          </div>
        `
            : ''
        }

        <button id="btn-play" class="play-btn" type="button">${matchFormat === 'tournament' ? `Start BO${tournamentBestOf} Tournament` : 'Start Game'}</button>
      </div>

      ${
        hasStats
          ? `
        <div class="stats-strip" aria-label="Your stats">
          <span><strong>${cpuTotalWins}</strong>CPU Wins</span>
          <span><strong>${stats.bestStreak}</strong>Streak</span>
          <span><strong>${stats.tournamentsWon}</strong>Titles</span>
          <span><strong>${stats.totalScore}</strong>Score</span>
        </div>
      `
          : ''
      }
    </div>
  `;
}

function renderGame(): string {
  const phase = getPhase(state.board, state.turn);
  const humanActive = isHumanTurn();
  const status = getStatusBanner();
  const winSet = new Set(state.winResult?.line ?? []);
  const isResult = state.screen === 'win' || state.screen === 'draw';
  const hint = state.activeHint;
  const threatSet = new Set(hint?.threatCells ?? []);

  const modeChip = state.tournament.active
    ? `${state.save.mode === 'cpu' ? 'CPU' : '2P'} · BO${state.tournament.bestOf}`
    : state.save.mode === 'cpu'
      ? `CPU · ${state.save.difficulty}`
      : '2 Players';

  let cellsHtml = '';
  for (let i = 0; i < 9; i++) {
    const val = state.board[i];
    const classes = ['cell'];
    const isSelected = state.selectedIndex === i;
    const isDraggingSource = dragState?.active && dragState.fromIndex === i;
    const isWinCell = winSet.has(i);
    const isLoseCell = state.screen === 'win' && val !== null && !isWinCell;

    const isHintFrom = hint !== null && hint.move.from === i && state.screen === 'playing';
    const isHintTo = hint !== null && hint.move.to === i && state.screen === 'playing';
    const isThreat = threatSet.has(i) && state.screen === 'playing' && !isHintTo;

    if (val === null) {
      classes.push('is-empty');
      if (humanActive && phase === 'place') {
        classes.push('is-placeable');
      }
      if (humanActive && phase === 'move' && state.selectedIndex !== null) {
        classes.push('is-target', `is-target-${state.turn.toLowerCase()}`);
      }
      if (state.lastFromIndex === i && state.screen === 'playing') {
        classes.push('is-last-from');
      }
    } else {
      classes.push(`is-${val.toLowerCase()}-cell`);
      if (humanActive && phase === 'move' && val === state.turn && !isSelected) {
        classes.push('is-movable');
      }
      if (isSelected) classes.push('is-selected');
      if (isDraggingSource) classes.push('is-dragging-source');
      if (state.screen === 'win') {
        classes.push(isWinCell ? 'is-winner' : 'is-loser');
      }
    }

    if (isHintFrom) classes.push('is-hint-from');
    if (isHintTo) classes.push('is-hint-to', `is-hint-${hint!.kind}`);
    if (isThreat) classes.push('is-threat');
    if (state.invalidCell === i) classes.push('is-invalid');

    const isFreshPlace =
      state.pendingAnim !== null &&
      state.pendingAnim.from === null &&
      state.pendingAnim.to === i;

    const hintTagHtml = isHintTo
      ? `<span class="cell-hint-tag is-${hint!.kind}">${hint!.kind === 'win' ? 'WIN' : hint!.kind === 'block' ? 'BLOCK' : 'BEST'}</span>`
      : isHintFrom
        ? `<span class="cell-hint-tag is-from">MOVE</span>`
        : isThreat
          ? `<span class="cell-hint-tag is-threat-tag">!</span>`
          : '';

    const ariaLabel =
      val === null
        ? `Square ${i + 1}, empty${isHintTo ? ', recommended move' : ''}${isThreat ? ', opponent threat' : ''}`
        : `Square ${i + 1}, ${val}${isSelected ? ', selected' : ''}${isHintFrom ? ', suggested piece to move' : ''}`;

    const tearsHtml = isLoseCell
      ? `<span class="tile-tears" aria-hidden="true"><span class="tile-tear is-left"></span><span class="tile-tear is-right"></span></span>`
      : '';

    cellsHtml += `
      <button
        type="button"
        class="${classes.join(' ')}"
        data-index="${i}"
        aria-label="${ariaLabel}"
      >
        ${val === null && humanActive ? `<span class="cell-ghost is-${state.turn.toLowerCase()}">${markSvg(state.turn)}</span>` : ''}
        ${val !== null ? `<span class="piece is-${val.toLowerCase()} ${isFreshPlace ? 'anim-place' : ''}">${markSvg(val)}</span>` : ''}
        ${hintTagHtml}
        ${tearsHtml}
      </button>
    `;
  }

  const bottomAreaHtml = isResult
    ? renderResultStage()
    : `
      <div class="bottom-bar">
        <button id="btn-restart" class="btn" type="button">${ICON_RESTART} ${state.tournament.active ? 'Restart Round' : 'Restart'}</button>
        <span class="move-meta">${state.tournament.active ? `R${state.tournament.round} · ` : ''}Move ${state.moveCount}</span>
      </div>
    `;

  const isChampion = state.tournament.active && state.tournament.champion !== null;
  const gameScreenClasses = ['game-screen'];
  if (isResult) gameScreenClasses.push('is-result');
  if (isChampion) gameScreenClasses.push('is-champion');

  return `
    <div class="${gameScreenClasses.join(' ')}">
      <header class="topbar">
        <button id="btn-home" class="brand-btn" type="button" aria-label="Back to menu">
          <span>Tic Tac Trio</span>
          <span class="brand-chip">${modeChip}</span>
        </button>
        <div class="topbar-actions">
          <button id="btn-hint" class="icon-btn icon-btn-hint ${hint ? 'is-active' : ''}" type="button" ${humanActive ? '' : 'disabled'} aria-label="Smart hint" title="Smart hint">
            ${ICON_BULB}
          </button>
          <button id="btn-achievements" class="icon-btn" type="button" aria-label="Achievements (${state.save.unlockedAchievements.length} of ${ACHIEVEMENTS.length})" title="Achievements">
            ${ICON_TROPHY}
          </button>
          <button id="btn-rules" class="icon-btn" type="button" aria-label="How to play" title="How to play">
            ${ICON_HELP}
          </button>
          <button id="btn-sound" class="icon-btn ${sound.isEffectiveEnabled() ? '' : 'is-muted'}" type="button" aria-label="${sound.isEffectiveEnabled() ? 'Mute sound' : 'Unmute sound'}" title="${sound.isEffectiveEnabled() ? 'Mute sound' : 'Unmute sound'}">
            ${sound.isEffectiveEnabled() ? ICON_SOUND_ON : ICON_SOUND_OFF}
          </button>
          <button id="btn-home-icon" class="icon-btn" type="button" aria-label="Menu" title="Menu">
            ${ICON_HOME}
          </button>
        </div>
      </header>

      <main class="game-main">
        <div class="hud-stack">
          ${renderTournamentBar()}
          <div class="players-row">
            ${renderPlayerCard('X')}
            ${renderPlayerCard('O')}
          </div>
        </div>

        ${
          hint && state.screen === 'playing'
            ? renderHintBanner()
            : isChampion
              ? ''
              : `
          <div class="${status.className}" role="status" aria-live="polite">
            <span>${status.text}</span>
            ${status.dots ? '<span class="thinking-dots"><span></span><span></span><span></span></span>' : ''}
          </div>
        `
        }

        <div class="board-perspective ${isResult ? 'is-result' : ''} ${isChampion ? 'is-champion' : ''}">
          <div class="board-3d-plane ${isResult ? 'is-result' : ''}">
            <div class="board-tray" role="grid" aria-label="Tic Tac Trio 3D board">
              ${cellsHtml}
              ${renderWinLineSvg()}
            </div>
          </div>
        </div>

        ${bottomAreaHtml}
      </main>
    </div>
  `;
}

function renderAchievementsModal(): string {
  if (!state.showAchievements) return '';
  const unlocked = new Set(state.save.unlockedAchievements);
  const count = unlocked.size;
  const total = ACHIEVEMENTS.length;
  const pct = Math.round((count / total) * 100);

  const cardsHtml = ACHIEVEMENTS.map((ach) => {
    const isUnlocked = unlocked.has(ach.id);
    return `
      <li class="ach-item ${isUnlocked ? 'is-unlocked' : 'is-locked'}">
        <span class="ach-icon">${achievementIconSvg(ach.icon)}</span>
        <div class="ach-copy">
          <span class="ach-title">${escapeHtml(ach.title)}</span>
          <span class="ach-desc">${escapeHtml(ach.description)}</span>
        </div>
      </li>
    `;
  }).join('');

  return `
    <div id="ach-overlay" class="overlay" role="dialog" aria-modal="true" aria-labelledby="ach-title">
      <div class="modal-card ach-modal-card">
        <div class="ach-header">
          <h2 id="ach-title" class="modal-title">Achievements</h2>
          <span class="ach-counter">${count} / ${total}</span>
        </div>
        <div class="ach-progress" aria-label="${pct}% unlocked">
          <div class="ach-progress-fill" style="width:${pct}%"></div>
        </div>
        <ul class="ach-list">
          ${cardsHtml}
        </ul>
        <button id="btn-close-ach" class="btn is-primary" type="button">Close</button>
      </div>
    </div>
  `;
}

function renderRulesModal(): string {
  if (!state.showRules) return '';
  return `
    <div id="rules-overlay" class="overlay" role="dialog" aria-modal="true" aria-labelledby="rules-title">
      <div class="modal-card">
        <h2 id="rules-title" class="modal-title">How to Play</h2>
        <ul class="rules-list">
          <li class="rules-item">
            <span class="rules-num">1</span>
            <span class="rules-text"><strong>3 marks each.</strong> Take turns placing your X or O until you have 3 pieces on the board.</span>
          </li>
          <li class="rules-item">
            <span class="rules-num">2</span>
            <span class="rules-text"><strong>Shift to win.</strong> Once all 3 are placed, pick up one of your pieces and move (or drag) it to any empty square.</span>
          </li>
          <li class="rules-item">
            <span class="rules-num">3</span>
            <span class="rules-text"><strong>Smart hints &amp; tournaments.</strong> Tap the bulb icon for live tips, chase 8 achievements, or battle Best of 3 / Best of 5.</span>
          </li>
        </ul>
        <button id="btn-close-rules" class="btn is-primary" type="button">Got it</button>
      </div>
    </div>
  `;
}

function renderPauseOverlay(): string {
  if (!state.paused) return '';
  return `
    <div class="overlay" role="dialog" aria-modal="true" aria-label="Game paused">
      <div class="modal-card pause-card">
        <h2 class="modal-title">Paused</h2>
        <p class="pause-sub">Your match is right where you left it.</p>
      </div>
    </div>
  `;
}

function bindEvents(): void {
  document.getElementById('btn-achievements')?.addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    state.showAchievements = true;
    render();
  });

  document.getElementById('btn-close-ach')?.addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    state.showAchievements = false;
    render();
  });

  document.getElementById('ach-overlay')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.showAchievements = false;
      render();
    }
  });

  document.getElementById('btn-rules')?.addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    state.showRules = true;
    render();
  });

  document.getElementById('btn-close-rules')?.addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    state.showRules = false;
    render();
  });

  document.getElementById('rules-overlay')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.showRules = false;
      render();
    }
  });

  document.getElementById('btn-sound')?.addEventListener('click', () => {
    sound.unlock();
    const next = !state.save.soundEnabled;
    state.save.soundEnabled = next;
    sound.setUserEnabled(next);
    if (next) sound.playClick();
    persistSave();
    render();
  });

  if (state.screen === 'menu') {
    document.getElementById('btn-mode-cpu')?.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      state.save.mode = 'cpu';
      persistSave();
      render();
    });

    document.getElementById('btn-mode-pvp')?.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      state.save.mode = 'pvp';
      persistSave();
      render();
    });

    document.querySelectorAll<HTMLButtonElement>('[data-format]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.playClick();
        state.save.matchFormat = btn.dataset.format as MatchFormat;
        persistSave();
        render();
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-bestof]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.playClick();
        state.save.tournamentBestOf = Number(btn.dataset.bestof) === 5 ? 5 : 3;
        persistSave();
        render();
      });
    });

    const wireName = (id: string, key: keyof SaveData['names']) => {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (!el) return;
      el.addEventListener('input', () => {
        state.save.names[key] = el.value.slice(0, MAX_NAME_LENGTH);
        persistSaveDebounced();
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          el.blur();
          startNewGame();
        }
      });
    };

    wireName('input-human-name', 'humanName');
    wireName('input-cpu-name', 'cpuName');
    wireName('input-p1-name', 'p1Name');
    wireName('input-p2-name', 'p2Name');

    document.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.playClick();
        const diff = btn.dataset.diff as Difficulty;
        state.save.difficulty = diff;
        persistSave();
        render();
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-mark]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.playClick();
        const mark = btn.dataset.mark as Player;
        state.save.humanMark = mark;
        persistSave();
        render();
      });
    });

    document.getElementById('btn-play')?.addEventListener('click', () => {
      startNewGame();
    });
    return;
  }

  document.getElementById('btn-hint')?.addEventListener('click', toggleSmartHint);
  document.getElementById('btn-dismiss-hint')?.addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    state.activeHint = null;
    render();
  });

  document.getElementById('btn-home')?.addEventListener('click', () => void goToMenu());
  document.getElementById('btn-home-icon')?.addEventListener('click', () => void goToMenu());
  document.getElementById('btn-menu-end')?.addEventListener('click', () => void goToMenu());

  document.getElementById('btn-restart')?.addEventListener('click', () => {
    sound.unlock();
    sound.playClick();
    const starter = state.tournament.active ? state.tournament.starter : 'X';
    resetMatchState(starter, false);
    render();
    if (state.save.mode === 'cpu' && state.turn !== state.save.humanMark) {
      scheduleAIMove();
    }
  });

  document.getElementById('btn-rematch')?.addEventListener('click', () => void handleNextRoundOrRematch());

  document.querySelectorAll<HTMLButtonElement>('.cell').forEach((cell) => {
    const index = Number(cell.dataset.index);
    cell.addEventListener('click', () => handleCellClick(index));
    cell.addEventListener('pointerdown', (e) => handleCellPointerDown(e, index));
  });
}

function render(): void {
  const screenHtml = state.screen === 'menu' ? renderMenu() : renderGame();
  appEl.innerHTML = `
    <div class="shell">
      ${screenHtml}
    </div>
    ${renderAchievementsModal()}
    ${renderRulesModal()}
    ${renderPauseOverlay()}
    ${renderToastHtml()}
  `;
  state.pendingAnim = null;
  alignWinLineSvg();
  bindEvents();
}

// ==================== BOOTSTRAP & PLAYABLES LIFECYCLE ====================

async function init(): Promise<void> {
  window.addEventListener('pointerdown', () => sound.unlock(), { capture: true, passive: true });
  window.addEventListener('pointermove', handleGlobalPointerMove);
  window.addEventListener('pointerup', handleGlobalPointerUp);
  window.addEventListener('pointercancel', handleGlobalPointerUp);
  window.addEventListener('mouseleave', resetBoardTilt);
  window.addEventListener('keydown', handleGlobalKeyDown);
  window.addEventListener('resize', alignWinLineSvg);

  sound.setPlatformEnabled(isPlatformAudioEnabled());
  subscribeAudioEnabledChange((enabled) => {
    sound.setPlatformEnabled(enabled);
    render();
  });

  subscribePause(() => {
    state.paused = true;
    sound.setPaused(true);
    confetti.setPaused(true);
    pauseAITimer();
    cleanupDrag();
    render();
  });

  subscribeResume(() => {
    state.paused = false;
    sound.setPaused(false);
    confetti.setPaused(false);
    resumeAITimer();
    render();
  });

  render();
  requestAnimationFrame(() => {
    notifyFirstFrameReady();
  });

  try {
    const loaded = await loadGameData();
    state.save = loaded;
    sound.setUserEnabled(loaded.soundEnabled);
    render();
  } catch {
    logErrorSafe();
  }

  notifyGameReady();
}

void init();
