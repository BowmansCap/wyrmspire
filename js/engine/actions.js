// The action engine: start, stop and advance time. Pure game logic, no DOM,
// so the simulator and the offline calculator run the same code as live play.
import { ACTION_BY_ID, ACTIONS } from '../data/actions.js';
import { ITEM_BY_ID } from '../data/items.js';
import { SKILL_BY_ID, isSkillLive } from '../data/skills.js';
import { levelForXp, actionDurationMs, actionXp, xpForLevel } from '../data/formulas.js';
import { CONFIG } from '../data/config.js';

export const skillLevel = (state, skillId) => levelForXp(state.skills[skillId].xp);
export const totalLevel = state => Object.keys(state.skills).reduce((n, id) => n + skillLevel(state, id), 0);

export function canStart(state, actionId) {
  const a = ACTION_BY_ID[actionId];
  if (!a) return { ok: false, why: 'Unknown action' };
  if (!isSkillLive(SKILL_BY_ID[a.skill])) return { ok: false, why: 'Not available yet' };
  if (skillLevel(state, a.skill) < a.level) return { ok: false, why: `Needs level ${a.level}` };
  for (const c of a.in) if ((state.bank[c.item] || 0) < c.qty) return { ok: false, why: `Needs ${ITEM_BY_ID[c.item].name}` };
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

export function newSummary() {
  return { ms: 0, actions: 0, xp: {}, items: {}, levels: {}, unlocks: [], stopped: null };
}

function addXp(state, skillId, amount, sum) {
  const sk = state.skills[skillId];
  const before = levelForXp(sk.xp);
  sk.xp = Math.min(sk.xp + amount, xpForLevel(CONFIG.maxLevel) * 20); // hard ceiling far past 99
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

function complete(state, action, sum, rng) {
  for (const c of action.in) addItem(state, c.item, -c.qty);
  for (const o of action.out) give(state, o.item, o.qty, sum);
  for (const r of action.rare) if (rng() < r.chance) give(state, r.item, 1, sum);
  addXp(state, action.skill, actionXp(action, state), sum);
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
    const need = actionDurationMs(action, state) - state.active.progressMs;
    if (left < need) { state.active.progressMs += left; left = 0; break; }
    left -= need;
    complete(state, action, sum, rng);
    state.active.progressMs = 0;
    if (!canStart(state, action.id).ok) {          // ran out of inputs
      sum.stopped = 'Ran out of materials';
      state.active = null;
    }
  }
  state.playTimeMs += ms - left;
  return sum;
}
