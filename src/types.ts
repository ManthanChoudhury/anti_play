export type Player = 'X' | 'O';
export type Cell = Player | null;
export type Board = [Cell, Cell, Cell, Cell, Cell, Cell, Cell, Cell, Cell];

export type GameMode = 'cpu' | 'pvp';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type TurnPhase = 'place' | 'move';
export type MatchStatus = 'menu' | 'playing' | 'win' | 'draw';

export interface GameMove {
  player: Player;
  from: number | null; // null when placing a new piece (under 3 pieces on board)
  to: number;
}

export interface WinResult {
  winner: Player;
  line: [number, number, number];
}

export interface Stats {
  cpuEasyWins: number;
  cpuMediumWins: number;
  cpuHardWins: number;
  cpuLosses: number;
  cpuDraws: number;
  pvpXWins: number;
  pvpOWins: number;
  pvpDraws: number;
  currentStreak: number;
  bestStreak: number;
  totalScore: number;
}

export interface SaveData {
  version: 1;
  mode: GameMode;
  difficulty: Difficulty;
  humanMark: Player;
  soundEnabled: boolean;
  stats: Stats;
}

export const DEFAULT_STATS: Stats = {
  cpuEasyWins: 0,
  cpuMediumWins: 0,
  cpuHardWins: 0,
  cpuLosses: 0,
  cpuDraws: 0,
  pvpXWins: 0,
  pvpOWins: 0,
  pvpDraws: 0,
  currentStreak: 0,
  bestStreak: 0,
  totalScore: 0,
};

export const DEFAULT_SAVE_DATA: SaveData = {
  version: 1,
  mode: 'cpu',
  difficulty: 'medium',
  humanMark: 'X',
  soundEnabled: true,
  stats: { ...DEFAULT_STATS },
};
