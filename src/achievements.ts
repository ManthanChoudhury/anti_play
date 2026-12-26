import type { Difficulty, GameMode } from './types';

export type AchievementId =
  | 'first_victory'
  | 'three_in_a_row'
  | 'hard_mode_champion'
  | 'comeback_master'
  | 'five_consecutive_wins'
  | 'perfect_defender'
  | 'shift_tactician'
  | 'tournament_champion';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  icon: 'trophy' | 'flame' | 'crown' | 'comeback' | 'streak5' | 'shield' | 'shift' | 'medal';
}

export const ACHIEVEMENTS: ReadonlyArray<AchievementDef> = [
  {
    id: 'first_victory',
    title: 'First Victory',
    description: 'Win your first match in any mode.',
    icon: 'trophy',
  },
  {
    id: 'three_in_a_row',
    title: 'Three in a Row',
    description: 'Win 3 consecutive matches vs Computer.',
    icon: 'flame',
  },
  {
    id: 'hard_mode_champion',
    title: 'Hard Mode Champion',
    description: 'Defeat the Computer on Hard difficulty.',
    icon: 'crown',
  },
  {
    id: 'comeback_master',
    title: 'Comeback Master',
    description: 'Win after facing a winning threat or trailing in a tournament.',
    icon: 'comeback',
  },
  {
    id: 'five_consecutive_wins',
    title: 'Five Consecutive Wins',
    description: 'Win 5 consecutive matches vs Computer.',
    icon: 'streak5',
  },
  {
    id: 'perfect_defender',
    title: 'Perfect Defender',
    description: 'Block 2+ winning threats in a match without losing.',
    icon: 'shield',
  },
  {
    id: 'shift_tactician',
    title: 'Shift Tactician',
    description: 'Win by relocating one of your 3 pieces.',
    icon: 'shift',
  },
  {
    id: 'tournament_champion',
    title: 'Tournament Champion',
    description: 'Win a Best of 3 or Best of 5 tournament.',
    icon: 'medal',
  },
];

export const VALID_ACHIEVEMENT_IDS = new Set<string>(ACHIEVEMENTS.map((a) => a.id));

export function getAchievementById(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

export interface AchievementCheckContext {
  mode: GameMode;
  difficulty: Difficulty;
  humanWon: boolean;
  isDraw: boolean;
  cpuStreak: number;
  facedThreat: boolean;
  blocksMade: number;
  wonByShift: boolean;
  wasTrailingInTournament: boolean;
  wonTournament: boolean;
}

/**
 * Returns newly unlocked achievement definitions that aren't yet in `unlocked`.
 */
export function evaluateNewAchievements(
  ctx: AchievementCheckContext,
  unlocked: ReadonlySet<string>,
): AchievementDef[] {
  const newlyUnlocked: AchievementDef[] = [];

  const grant = (id: AchievementId, condition: boolean) => {
    if (!condition || unlocked.has(id)) return;
    const def = getAchievementById(id);
    if (def) newlyUnlocked.push(def);
  };

  grant('first_victory', ctx.humanWon);
  grant('three_in_a_row', ctx.mode === 'cpu' && ctx.humanWon && ctx.cpuStreak >= 3);
  grant('five_consecutive_wins', ctx.mode === 'cpu' && ctx.humanWon && ctx.cpuStreak >= 5);
  grant('hard_mode_champion', ctx.mode === 'cpu' && ctx.difficulty === 'hard' && ctx.humanWon);
  grant('comeback_master', ctx.humanWon && (ctx.facedThreat || ctx.wasTrailingInTournament));
  grant('perfect_defender', (ctx.humanWon || ctx.isDraw) && ctx.blocksMade >= 2);
  grant('shift_tactician', ctx.humanWon && ctx.wonByShift);
  grant('tournament_champion', ctx.wonTournament);

  return newlyUnlocked;
}
