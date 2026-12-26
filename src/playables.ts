import { VALID_ACHIEVEMENT_IDS } from './achievements';
import { DEFAULT_NAMES, DEFAULT_SAVE_DATA, DEFAULT_STATS, MAX_NAME_LENGTH } from './types';
import type { SaveData } from './types';

interface YTGameSDK {
  IN_PLAYABLES_ENV?: boolean;
  game?: {
    firstFrameReady?: () => void;
    gameReady?: () => void;
    loadData?: () => Promise<string>;
    saveData?: (data: string) => Promise<void>;
  };
  system?: {
    isAudioEnabled?: () => boolean;
    onAudioEnabledChange?: (cb: (enabled: boolean) => void) => void;
    onPause?: (cb: () => void) => void;
    onResume?: (cb: () => void) => void;
    getLanguage?: () => Promise<string> | string;
  };
  engagement?: {
    sendScore?: (payload: { value: number }) => Promise<void> | void;
  };
  ads?: {
    requestInterstitialAd?: () => Promise<void> | void;
  };
  health?: {
    logError?: () => void;
    logWarning?: () => void;
  };
}

declare global {
  interface Window {
    ytgame?: YTGameSDK;
  }
}

const LOCAL_STORAGE_KEY = 'tic_tac_trio_save_v1';

function getSDK(): YTGameSDK | null {
  if (typeof window === 'undefined') return null;
  return window.ytgame ?? null;
}

export function isPlayablesEnv(): boolean {
  return Boolean(getSDK()?.IN_PLAYABLES_ENV);
}

export function notifyFirstFrameReady(): void {
  try {
    getSDK()?.game?.firstFrameReady?.();
  } catch {
    // No-op outside Playables environment
  }
}

export function notifyGameReady(): void {
  try {
    getSDK()?.game?.gameReady?.();
  } catch {
    // No-op outside Playables environment
  }
}

export function isPlatformAudioEnabled(): boolean {
  try {
    const sdk = getSDK();
    if (sdk?.IN_PLAYABLES_ENV && typeof sdk.system?.isAudioEnabled === 'function') {
      return sdk.system.isAudioEnabled();
    }
  } catch {
    // Fallback to enabled locally
  }
  return true;
}

export function subscribeAudioEnabledChange(cb: (enabled: boolean) => void): void {
  try {
    const sdk = getSDK();
    if (sdk?.IN_PLAYABLES_ENV && typeof sdk.system?.onAudioEnabledChange === 'function') {
      sdk.system.onAudioEnabledChange(cb);
    }
  } catch {
    // Ignore outside Playables
  }
}

export function subscribePause(cb: () => void): void {
  try {
    getSDK()?.system?.onPause?.(cb);
  } catch {
    // Ignore outside Playables
  }
}

export function subscribeResume(cb: () => void): void {
  try {
    getSDK()?.system?.onResume?.(cb);
  } catch {
    // Ignore outside Playables
  }
}

function cleanName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
}

function sanitizeSaveData(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_SAVE_DATA,
      names: { ...DEFAULT_NAMES },
      stats: { ...DEFAULT_STATS },
      unlockedAchievements: [],
    };
  }
  const obj = raw as Partial<SaveData>;
  const rawNames = (obj.names ?? {}) as Partial<SaveData['names']>;
  const rawStats = (obj.stats ?? {}) as Partial<SaveData['stats']>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

  const rawUnlocked = Array.isArray(obj.unlockedAchievements) ? obj.unlockedAchievements : [];
  const unlockedSet = new Set<string>();
  for (const id of rawUnlocked) {
    if (typeof id === 'string' && VALID_ACHIEVEMENT_IDS.has(id)) {
      unlockedSet.add(id);
    }
  }

  return {
    version: 3,
    mode: obj.mode === 'pvp' ? 'pvp' : 'cpu',
    matchFormat: obj.matchFormat === 'tournament' ? 'tournament' : 'quick',
    tournamentBestOf: obj.tournamentBestOf === 5 ? 5 : 3,
    difficulty: obj.difficulty === 'easy' || obj.difficulty === 'hard' ? obj.difficulty : 'medium',
    humanMark: obj.humanMark === 'O' ? 'O' : 'X',
    soundEnabled: typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : true,
    names: {
      humanName: cleanName(rawNames.humanName),
      cpuName: cleanName(rawNames.cpuName),
      p1Name: cleanName(rawNames.p1Name),
      p2Name: cleanName(rawNames.p2Name),
    },
    stats: {
      cpuEasyWins: num(rawStats.cpuEasyWins),
      cpuMediumWins: num(rawStats.cpuMediumWins),
      cpuHardWins: num(rawStats.cpuHardWins),
      cpuLosses: num(rawStats.cpuLosses),
      cpuDraws: num(rawStats.cpuDraws),
      pvpXWins: num(rawStats.pvpXWins),
      pvpOWins: num(rawStats.pvpOWins),
      pvpDraws: num(rawStats.pvpDraws),
      currentStreak: num(rawStats.currentStreak),
      bestStreak: num(rawStats.bestStreak),
      totalScore: num(rawStats.totalScore),
      tournamentsWon: num(rawStats.tournamentsWon),
    },
    unlockedAchievements: Array.from(unlockedSet),
  };
}

export async function loadGameData(): Promise<SaveData> {
  const sdk = getSDK();
  try {
    if (sdk?.IN_PLAYABLES_ENV && typeof sdk.game?.loadData === 'function') {
      const text = await sdk.game.loadData();
      if (text && text.trim().length > 0) {
        return sanitizeSaveData(JSON.parse(text));
      }
      return sanitizeSaveData(null);
    }
  } catch {
    logErrorSafe();
  }

  try {
    const local = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (local) return sanitizeSaveData(JSON.parse(local));
  } catch {
    // Storage may be blocked in strict sandbox iframes
  }

  return sanitizeSaveData(null);
}

export async function saveGameData(data: SaveData): Promise<void> {
  const serialized = JSON.stringify(data);
  const sdk = getSDK();

  try {
    if (sdk?.IN_PLAYABLES_ENV && typeof sdk.game?.saveData === 'function') {
      await sdk.game.saveData(serialized);
      return;
    }
  } catch {
    logErrorSafe();
  }

  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, serialized);
  } catch {
    // Storage may be unavailable
  }
}

export async function sendPlayerScore(score: number): Promise<void> {
  const safeScore = Math.max(0, Math.floor(score));
  try {
    const sdk = getSDK();
    if (sdk?.IN_PLAYABLES_ENV && typeof sdk.engagement?.sendScore === 'function') {
      await sdk.engagement.sendScore({ value: safeScore });
    }
  } catch {
    logErrorSafe();
  }
}

/**
 * Called only at natural breaks between completed matches (rematch / menu).
 * Resolves silently when ads are unavailable, disabled, or outside Playables.
 */
export async function requestInterstitialIfAvailable(): Promise<void> {
  try {
    const sdk = getSDK();
    if (sdk?.IN_PLAYABLES_ENV && typeof sdk.ads?.requestInterstitialAd === 'function') {
      await sdk.ads.requestInterstitialAd();
    }
  } catch {
    // Do not interrupt player flow if ad fill fails
  }
}

export function logErrorSafe(): void {
  try {
    getSDK()?.health?.logError?.();
  } catch {
    // No-op
  }
}
