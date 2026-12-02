// Shared building blocks for the engine: levels, bank, XP and the run summary.
import { ACTIONS } from '../data/actions.js';
import { ITEM_BY_ID } from '../data/items.js';
import { SKILL_BY_ID } from '../data/skills.js';
import { levelForXp } from '../data/formulas.js';
import { buffApplies } from './mods.js';

export const skillLevel = (state, skillId) => levelForXp(state.skills[skillId].xp);
export const totalLevel = state => Object.keys(state.skills).reduce((n, id) => n + skillLevel(state, id), 0);

export function addItem(state, itemId, qty) {
  state.bank[itemId] = (state.bank[itemId] || 0) + qty;
  if (state.bank[itemId] <= 0) delete state.bank[itemId];
}

export const hasItems = (state, list) => list.every(([item, qty]) => (state.bank[item] || 0) >= qty);

// Everything that happened in a stretch of time. Shown as toasts live and as
// the "while you were gone" summary after time away.
export function newSummary() {
  return {
    ms: 0, actions: 0, xp: {}, items: {}, used: {}, levels: {}, unlocks: [], masteryUps: {}, stopped: null,
    gold: 0, kills: {}, gear: [], salvaged: 0, died: null, dungeonClears: 0, hits: null,
  };
}

export function addXp(state, skillId, amount, sum) {
  const sk = state.skills[skillId];
  const before = levelForXp(sk.xp);
  sk.xp += amount;
  const after = levelForXp(sk.xp);
  sum.xp[skillId] = (sum.xp[skillId] || 0) + amount;
  if (after > before) {
    sum.levels[skillId] = { from: sum.levels[skillId]?.from ?? before, to: after };
    for (const a of ACTIONS) {
      if (a.skill === skillId && a.level > before && a.level <= after) sum.unlocks.push(a.id);
    }
  }
  return after > before;
}

export function give(state, itemId, qty, sum) {
  addItem(state, itemId, qty);
  sum.items[itemId] = (sum.items[itemId] || 0) + qty;
  state.stats.itemsGathered += qty;
}

export function take(state, itemId, qty, sum) {
  addItem(state, itemId, -qty);
  if (sum) sum.used[itemId] = (sum.used[itemId] || 0) + qty;
}

// Burn one charge from every potion and feast that helps this skill.
export function tickBuffs(state, skillId, sum) {
  const skill = SKILL_BY_ID[skillId];
  let changed = false;
  for (const slots of [state.buffs.potion, state.buffs.feast]) {
    for (let i = 0; i < slots.length; i++) {
      const b = slots[i];
      if (!b || !buffApplies(b.id, skill)) continue;
      if (--b.charges > 0) continue;
      if (state.bank[b.id] > 0) {                  // drink the next one automatically
        take(state, b.id, 1, sum);
        b.charges = ITEM_BY_ID[b.id].buff.charges;
      } else {
        slots[i] = null;
        changed = true;
        (sum.buffsOut ||= []).push(b.id);
      }
    }
  }
  return changed;
}
