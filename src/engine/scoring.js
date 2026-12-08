/**
 * SUDO-VERSE Solo Scoring Engine & 3-Star Threshold Calculator
 */

import { normalizeDurationTier } from '../state/storage.js';

export const MAX_HEARTS = 5;

export const SOLO_STAR_THRESHOLDS = {
  three: 0.75,
  two: 0.4,
  one: 0.15,
};

const STANDARD_HEART_BONUS = {
  1: 1000,
  2: 2500,
  3: 4000,
  4: 6000,
  5: 8500,
};

const STANDARD_DIFF_BONUS = {
  Easy: 1000,
  Medium: 2000,
  Hard: 3000,
  Expert: 4000,
};

const STANDARD_TIME_LIMIT = {
  Short: 600,        // 10 min
  Medium: 1200,      // 20 min
  Long: 2400,        // 40 min
  'Very Long': 4800, // 80 min
};

const FIRST_CLEAR_TIME_MAX = {
  Short: 1200,       // 20 min
  Medium: 2400,      // 40 min
  Long: 4800,        // 80 min
  'Very Long': 9600, // 160 min
};

const FIRST_CLEAR_TIME_RATE = {
  Easy: 9,
  Medium: 7,
  Hard: 5,
  Expert: 3,
};

export function getStandardMaxScore(difficulty = 'Medium') {
  const diffBonus = STANDARD_DIFF_BONUS[difficulty] ?? STANDARD_DIFF_BONUS.Medium;
  return 8500 + 5000 + 5500 + diffBonus;
}

export function calculateStarRating(totalScore, difficulty = 'Medium') {
  const standardMax = getStandardMaxScore(difficulty);
  const ratio = standardMax > 0 ? totalScore / standardMax : 0;
  if (ratio >= SOLO_STAR_THRESHOLDS.three) return 3;
  if (ratio >= SOLO_STAR_THRESHOLDS.two) return 2;
  if (ratio >= SOLO_STAR_THRESHOLDS.one) return 1;
  return 0;
}

/**
 * Computes full score breakdown for a completed Solo board.
 */
export function calculateSoloScore({
  emptyCells,
  heartsLeft,
  elapsedSeconds,
  durationTier,
  difficulty = 'Medium',
  maxStreak = 0,
  isFirstClear = false,
}) {
  const safeEmpty = Math.max(1, Number(emptyCells) || 1);
  const clampedHearts = Math.max(1, Math.min(MAX_HEARTS, Number(heartsLeft) || 1));
  const safeElapsed = Math.max(0, Number(elapsedSeconds) || 0);
  const safeStreak = Math.max(0, Number(maxStreak) || 0);
  const tier = normalizeDurationTier(durationTier);
  const diffKey = STANDARD_DIFF_BONUS[difficulty] ? difficulty : 'Medium';

  const baseHeart = STANDARD_HEART_BONUS[clampedHearts] ?? 1000;
  const baseDiff = STANDARD_DIFF_BONUS[diffKey];

  let heartScore = 0;
  let timeScore = 0;
  let streakScore = 0;
  let diffScore = 0;

  if (isFirstClear) {
    heartScore = baseHeart * 2;
    const tMax = FIRST_CLEAR_TIME_MAX[tier] ?? 2400;
    const rem = Math.max(0, tMax - safeElapsed);
    const ratePerSec = FIRST_CLEAR_TIME_RATE[diffKey] ?? 7;
    timeScore = Math.round(rem * ratePerSec);
    streakScore = Math.min(8000, Math.round((8000 / safeEmpty) * safeStreak));
    diffScore = baseDiff * 3;
  } else {
    heartScore = baseHeart;
    const tLimit = STANDARD_TIME_LIMIT[tier] ?? 1200;
    const decayRate = 5000 / tLimit;
    if (safeElapsed <= tLimit) {
      timeScore = 5000;
    } else {
      timeScore = Math.max(0, Math.round(5000 - (safeElapsed - tLimit) * decayRate));
    }
    streakScore = Math.min(5500, Math.round((5500 / safeEmpty) * safeStreak));
    diffScore = baseDiff;
  }

  const totalScore = heartScore + timeScore + streakScore + diffScore;
  const standardMaxScore = getStandardMaxScore(diffKey);
  const stars = calculateStarRating(totalScore, diffKey);

  return {
    isFirstClear,
    heartsLeft: clampedHearts,
    heartScore,
    timeScore,
    streakScore,
    diffScore,
    totalScore,
    standardMaxScore,
    stars,
    tier,
    difficulty: diffKey,
  };
}
