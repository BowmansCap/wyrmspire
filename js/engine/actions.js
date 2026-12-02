// The action engine: start, stop and advance time. Pure game logic, no DOM,
// so the simulator and the offline calculator run the same code as live play.
import { ACTION_BY_ID } from '../data/actions.js';
import { ITEM_BY_ID } from '../data/items.js';
import { SKILL_BY_ID, isSkillLive } from '../data/skills.js';
import { MASTERY } from '../data/mastery.js';
import { COMBAT } from '../data/combat.js';
import { xpForLevel, durationMs, xpGain } from '../data/formulas.js';
import { CONFIG } from '../data/config.js';
import { getMods, masteryXp, masteryLevel, poolCap } from './mods.js';
import { skillLevel, totalLevel, addItem, addXp, give, take, tickBuffs, newSummary } from './core.js';
import { rollGear, addGear, inDungeon } from './gear.js';
import { processCombat, stopCombat } from './combat.js';
import { processBackground } from './pets.js';
import { trackQuests } from './quests.js';
import { special, bagSize } from './stats.js';
import { potionSlotCount } from './talents.js';

export { skillLevel, totalLevel, addItem, newSummary };

export function canStart(state, actionId) {
  const a = ACTION_BY_ID[actionId];
  if (!a) return { ok: false, why: 'Unknown action' };
  if (!isSkillLive(SKILL_BY_ID[a.skill])) return { ok: false, why: 'Not available yet' };
  if (skillLevel(state, a.skill) < a.level) return { ok: false, why: `Needs level ${a.level}` };
  for (const c of a.in) {
    if ((state.bank[c.item] || 0) < c.qty) return { ok: false, why: `Needs ${c.qty} ${ITEM_BY_ID[c.item].name}`, missing: c.item };
  }
  if (a.gear && state.bag.length >= bagSize(state) && state.autoSalvage < 0) return { ok: false, why: 'Your gear bag is full', bagFull: true };
  return { ok: true };
}

export function startAction(state, actionId) {
  const chk = canStart(state, actionId);
  if (!chk.ok) return chk;
  stopCombat(state);
  state.active = { id: actionId, progressMs: 0 };
  return chk;
}

// Stops whatever is running, a skill action or a fight. Leaving a dungeon forfeits its chest.
export function stopAction(state) {
  stopCombat(state);
  state.active = null;
}

export function sellItem(state, itemId, qty) {
  const have = state.bank[itemId] || 0;
  qty = Math.min(qty, have);
  if (qty <= 0) return 0;
  const gold = qty * ITEM_BY_ID[itemId].value;
  addItem(state, itemId, -qty);
  state.gold += gold;
  state.stats.goldEarned += gold;
  if (state.foodId === itemId && !state.bank[itemId]) { /* keep the slot: it refills when more is cooked */ }
  return gold;
}

// ---------- Loadout: potions, feasts, tools, food ----------
export function equipBuff(state, itemId, slotIndex) {
  const b = ITEM_BY_ID[itemId]?.buff;
  if (!b || !(state.bank[itemId] > 0) || inDungeon(state)) return false;
  const slots = state.buffs[b.slot];
  if (slotIndex >= (b.slot === 'potion' ? potionSlotCount(state) : slots.length)) return false;
  if (slots.some((s, i) => s?.id === itemId && i !== slotIndex)) return false;   // no stacking the same buff
  unequipBuff(state, b.slot, slotIndex);
  addItem(state, itemId, -1);
  slots[slotIndex] = { id: itemId, charges: b.charges };
  return true;
}

// An untouched potion goes back to the bank; a part-used one is poured away.
export function unequipBuff(state, slot, slotIndex) {
  const cur = state.buffs[slot][slotIndex];
  if (!cur || inDungeon(state)) return;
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

export function setFood(state, itemId) {
  if (inDungeon(state)) return false;
  state.foodId = itemId && ITEM_BY_ID[itemId]?.heal ? itemId : null;
  return true;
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
function complete(state, action, mods, sum, rng) {
  if (action.in.length && !(mods.preserve > 0 && rng() < mods.preserve)) {
    for (const c of action.in) take(state, c.item, c.qty, sum);
  }
  if (action.gear) {
    addGear(state, rollGear(state, action.gear, rng, { bump: mods.double + special(state, 'rarityBump'), power: special(state, 'flag_masterwork') > 0 ? 1.2 : 1 }), sum);   // "double" becomes a rarity bump for gear
  } else {
    const mult = mods.double > 0 && rng() < mods.double ? 2 : 1;
    for (const o of action.out) give(state, o.item, (o.qty + mods.bonusYield) * mult, sum);
  }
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

  tickBuffs(state, action.skill, sum);
  state.stats.actions++;
  sum.actions++;
}

// Advance the game by `ms`. Used for the live tick (100 ms) and for time away
// (hours), so both always give the same result. `live` collects hit events for the fight screen.
export function processTime(state, ms, rng = Math.random, live = false) {
  const sum = newSummary();
  sum.ms = ms;
  if (ms <= 0) return sum;
  processBackground(state, ms, rng, sum);       // eggs and pets on gather duty never stop
  if (state.active) runActive(state, ms, rng, live, sum);
  trackQuests(state, sum);
  return sum;
}

function runActive(state, ms, rng, live, sum) {
  if (state.active.kind === 'combat') {
    if (live) sum.hits = [];
    sum.wasCombat = true;
    state.playTimeMs += processCombat(state, ms, rng, sum);
    return;
  }

  const action = ACTION_BY_ID[state.active.id];
  if (!action) { state.active = null; return; }
  let left = ms;
  while (state.active) {
    const mods = getMods(state, action);
    const need = durationMs(action, mods) - state.active.progressMs;
    if (left < need) { state.active.progressMs += left; left = 0; break; }
    left -= need;
    complete(state, action, mods, sum, rng);
    state.active.progressMs = 0;
    const chk = canStart(state, action.id);
    if (!chk.ok) {                                 // ran out of inputs, or the gear bag filled up
      sum.stopped = chk.bagFull ? chk.why : `Ran out of ${ITEM_BY_ID[chk.missing]?.name || 'materials'}`;
      state.active = null;
    }
  }
  state.playTimeMs += ms - left;
}
