// Every formula the engine uses lives here so balance can be changed in one place.
import { CONFIG } from './config.js';

// XP needed to reach each level. XP_TABLE[1] = 0, XP_TABLE[2] = 83, XP_TABLE[99] ~ 13.03M
export const XP_TABLE = (() => {
  const t = [0, 0];
  let pts = 0;
  for (let l = 1; l < CONFIG.maxLevel; l++) {
    pts += Math.floor(l + 300 * Math.pow(2, l / 7));
    t[l + 1] = Math.floor(pts / 4);
  }
  return t;
})();

export function xpForLevel(level) {
  return XP_TABLE[Math.min(Math.max(level, 1), CONFIG.maxLevel)];
}

export function levelForXp(xp) {
  let lo = 1, hi = CONFIG.maxLevel;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (XP_TABLE[mid] <= xp) lo = mid; else hi = mid - 1;
  }
  return lo;
}

// Progress through the current level, 0..1
export function levelProgress(xp) {
  const lvl = levelForXp(xp);
  if (lvl >= CONFIG.maxLevel) return 1;
  const a = XP_TABLE[lvl], b = XP_TABLE[lvl + 1];
  return (xp - a) / (b - a);
}

// Action time in ms, given the combined modifiers from engine/mods.js.
export function durationMs(action, mods) {
  return Math.max(200, Math.round(action.time * 1000 * Math.max(CONFIG.minTimeMult, mods.time)));
}

// Skill XP for one completion.
export function xpGain(action, mods) {
  return Math.round(action.xp * mods.xp);
}

export function offlineCapMs(extraHours = 0) {
  return (CONFIG.offlineCapHours + extraHours) * 3600_000;
}
