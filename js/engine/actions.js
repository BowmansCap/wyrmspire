// The action engine: start, stop and advance time. Pure game logic, no DOM,
// so the simulator and the offline calculator run the same code as live play.
import { ACTION_BY_ID, ACTIONS } from '../data/actions.js';
import { ITEM_BY_ID } from '../data/items.js';
import { SKILL_BY_ID, isSkillLive } from '../data/skills.js';
import { MASTERY } from '../data/mastery.js';
import { levelForXp, xpForLevel, durationMs, xpGain } from '../data/formulas.js';
import { CONFIG } from '../data/config.js';
import { getMods, buffApplies, masteryXp, masteryLevel, poolCap } from './mods.js';

export const skillLevel = (state, skillId) => levelForXp(state.skills[skillId].xp);
export const totalLevel = state => Object.keys(state.skills).reduce((n, id) => n + skillLevel(state, id), 0);

export function canStart(state, actionId) {
  const a = ACTION_BY_ID[actionId];
  if (!a) return { ok: false, why: 'Unknown action' };
  if (!isSkillLive(SKILL_BY_ID[a.skill])) return { ok: false, why: 'Not available yet' };
  if (skillLevel(state, a.skill) < a.level) return { ok: false, why: `Needs level ${a.level}` };
  for (const c of a.in) {
    if ((state.bank[c.item] || 0) < c.qty) return { ok: false, why: `Needs ${c.qty} ${ITEM_BY_ID[c.item].name}`, missing: c.item };
  }
  return { ok: true };
}

export function startAction(state, actionId) {
  const chk = canStart(state, actionId);
  if (!chk.ok) return chk;
  state.active = { id: actionId, progressMs: 0 };
  return chk;
}

export function stopAction(state) {
  state.active = null;
}

export function addItem(state, itemId, qty) {
  state.bank[itemId] = (state.bank[itemId] || 0) + qty;
  if (state.bank[itemId] <= 0) delete state.bank[itemId];
}

export function sellItem(state, itemId, qty) {
  const have = state.bank[itemId] || 0;
  qty = Math.min(qty, have);
  if (qty <= 0) return 0;
  const gold = qty * ITEM_BY_ID[itemId].value;
  addItem(state, itemId, -qty);
  state.gold += gold;
  state.stats.goldEarned += gold;
  return gold;
}

// ---------- Loadout: potions, feasts, tools ----------
export function equipBuff(state, itemId, slotIndex) {
  const b = ITEM_BY_ID[itemId]?.buff;
  if (!b || !(state.bank[itemId] > 0)) return false;
  const slots = state.buffs[b.slot];
  if (slots.some((s, i) => s?.id === itemId && i !== slotIndex)) return false;   // no stacking the same buff
  unequipBuff(state, b.slot, slotIndex);
  addItem(state, itemId, -1);
  slots[slotIndex] = { id: itemId, charges: b.charges };
  return true;
}

// An untouched potion goes back to the bank; a part-used one is poured away.
export function unequipBuff(state, slot, slotIndex) {
  const cur = state.buffs[slot][slotIndex];
  if (!cur) return;
  if (cur.charges >= ITEM_BY_ID[cur.id].buff.charges) addItem(state, cur.id, 1);
  state.buffs[slot][slotIndex] = null;
}

export function equipTool(state, itemId) {
  const t = ITEM_BY_ID[itemId]?.tool;
  if (!t || !(state.bank[itemId] > 0)) return false;
  unequipTool(state, t.skill);
  addItem(state, itemId, -1);
  state.tools[t.skill] = itemId;
  return true;
}

export function unequipTool(state, skillId) {
  const cur = state.tools[skillId];
  if (cur) addItem(state, cur, 1);
  delete state.tools[skillId];
}

// ---------- Mastery ----------
export function poolSpendCost(state, actionId) {
  const lvl = masteryLevel(state, actionId);
  if (lvl >= CONFIG.maxLevel) return null;
  return xpForLevel(lvl + 1) - masteryXp(state, actionId);
}

export function spendPool(state, actionId) {
  const a = ACTION_BY_ID[actionId], cost = poolSpendCost(state, actionId);
  if (cost == null || (state.pool[a.skill] || 0) < cost) return false;
  state.pool[a.skill] -= cost;
  state.mastery[actionId] = masteryXp(state, actionId) + cost;
  return true;
}

// ---------- Advancing time ----------
export function newSummary() {
  return { ms: 0, actions: 0, xp: {}, items: {}, used: {}, levels: {}, unlocks: [], masteryUps: {}, stopped: null };
}

function addXp(state, skillId, amount, sum) {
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
}

function give(state, itemId, qty, sum) {
  addItem(state, itemId, qty);
  sum.items[itemId] = (sum.items[itemId] || 0) + qty;
  state.stats.itemsGathered += qty;
}

function take(state, itemId, qty, sum) {
  addItem(state, itemId, -qty);
  sum.used[itemId] = (sum.used[itemId] || 0) + qty;
}

function tickBuffs(state, skill, sum) {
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
        (sum.buffsOut ||= []).push(b.id);
      }
    }
  }
}

function complete(state, action, mods, sum, rng) {
  const skill = SKILL_BY_ID[action.skill];
  if (action.in.length && !(mods.preserve > 0 && rng() < mods.preserve)) {
    for (const c of action.in) take(state, c.item, c.qty, sum);
  }
  const mult = mods.double > 0 && rng() < mods.double ? 2 : 1;
  for (const o of action.out) give(state, o.item, (o.qty + mods.bonusYield) * mult, sum);
  for (const r of action.rare) {
    const chance = r.chance < 0.05 ? r.chance * mods.rare : r.chance;
    if (rng() < chance) give(state, r.item, 1, sum);
  }
  addXp(state, action.skill, xpGain(action, mods), sum);

  // Mastery: based on base action time so speed bonuses are a pure gain
  const mxp = action.time * MASTERY.xpPerSecond * mods.masteryXp;
  const before = masteryLevel(state, action.id);
  state.mastery[action.id] = masteryXp(state, action.id) + mxp;
  const after = masteryLevel(state, action.id);
  if (after > before) sum.masteryUps[action.id] = after;
  state.pool[action.skill] = Math.min(poolCap(action.skill), (state.pool[action.skill] || 0) + mxp * MASTERY.poolShare);

  tickBuffs(state, skill, sum);
  state.stats.actions++;
  sum.actions++;
}

// Advance the game by `ms`. Used for the live tick (100 ms) and for time away
// (hours), so both always give the same result.
export function processTime(state, ms, rng = Math.random) {
  const sum = newSummary();
  sum.ms = ms;
  if (!state.active || ms <= 0) return sum;
  const action = ACTION_BY_ID[state.active.id];
  if (!action) { state.active = null; return sum; }

  let left = ms;
  while (state.active) {
    const mods = getMods(state, action);
    const need = durationMs(action, mods) - state.active.progressMs;
    if (left < need) { state.active.progressMs += left; left = 0; break; }
    left -= need;
    complete(state, action, mods, sum, rng);
    state.active.progressMs = 0;
    const chk = canStart(state, action.id);
    if (!chk.ok) {                                 // ran out of inputs
      sum.stopped = `Ran out of ${ITEM_BY_ID[chk.missing]?.name || 'materials'}`;
      state.active = null;
    }
  }
  state.playTimeMs += ms - left;
  return sum;
}
