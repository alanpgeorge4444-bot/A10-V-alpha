/**
 * Progression utilities for XP and level calculations.
 */

/**
 * Returns the XP threshold required to clear the given level.
 * e.g., Level 1 requires 100 XP to clear, Level 2 requires 200 XP, etc.
 */
export const xpForLevel = (level: number): number => {
  if (level < 1) return 100;
  return level * 100;
};

/**
 * Calculates current level, XP within the current level, and needed XP
 * based on total accumulated XP.
 */
export const calculateLevelData = (totalXp: number): {
  level: number;
  xpInCurrentLevel: number;
  xpNeededForNextLevel: number;
  percentage: number;
} => {
  let level = 1;
  let remainingXp = Math.max(0, totalXp);
  let xpNeeded = xpForLevel(level);

  while (remainingXp >= xpNeeded) {
    remainingXp -= xpNeeded;
    level++;
    xpNeeded = xpForLevel(level);
  }

  const percentage = xpNeeded > 0 
    ? Math.min(100, Math.floor((remainingXp / xpNeeded) * 100)) 
    : 0;

  return {
    level,
    xpInCurrentLevel: remainingXp,
    xpNeededForNextLevel: xpNeeded,
    percentage,
  };
};
