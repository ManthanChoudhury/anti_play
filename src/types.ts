export type Player = 'X' | 'O';
export type Cell = Player | null;
export type Board = [Cell, Cell, Cell, Cell, Cell, Cell, Cell, Cell, Cell];

export type GameMode = 'cpu' | 'pvp';
export type MatchFormat = 'quick' | 'tournament';
export type TournamentBestOf = 3 | 5;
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

export interface TournamentRoundResult {
  round: number;
  winner: Player | 'draw';
}

export interface TournamentState {
  active: boolean;
  bestOf: TournamentBestOf;
  targetWins: 2 | 3;
  round: number;
  starter: Player;
  scores: { X: number; O: number };
  draws: number;
  history: TournamentRoundResult[];
  champion: Player | null;
}

export interface PlayerNames {
  humanName: string;
  cpuName: string;
  p1Name: string;
  p2Name: string;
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
  tournamentsWon: number;
}

export interface SaveData {
  version: 3;
  mode: GameMode;
  matchFormat: MatchFormat;
  tournamentBestOf: TournamentBestOf;
  difficulty: Difficulty;
  humanMark: Player;
  soundEnabled: boolean;
  names: PlayerNames;
  stats: Stats;
  unlockedAchievements: string[];
}

export const MAX_NAME_LENGTH = 14;

export const DEFAULT_NAMES: PlayerNames = {
  humanName: '',
  cpuName: '',
  p1Name: '',
  p2Name: '',
};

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
  tournamentsWon: 0,
};

export const DEFAULT_SAVE_DATA: SaveData = {
  version: 3,
  mode: 'cpu',
  matchFormat: 'quick',
  tournamentBestOf: 3,
  difficulty: 'medium',
  humanMark: 'X',
  soundEnabled: true,
  names: { ...DEFAULT_NAMES },
  stats: { ...DEFAULT_STATS },
  unlockedAchievements: [],
};
