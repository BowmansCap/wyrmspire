// Talent points: earning, spending, row gates, either/or choices and respec.
import { TALENTS, BRANCHES, TALENT_BY_ID } from '../data/talents.js';
import { CONFIG } from '../data/config.js';
import { ITEM_BY_ID } from '../data/items.js';
import { totalLevel, addItem } from './core.js';
import { special } from './stats.js';

export const talentPoints = state => Math.floor(totalLevel(state) / TALENTS.pointsPerLevels) + special(state, 'talentPoints');
export const talentsSpent = state => Object.values(state.talents).reduce((a, b) => a + b, 0);
export const talentsFree = state => talentPoints(state) - talentsSpent(state);
export const talentRank = (state, id) => state.talents[id] || 0;

export function branchSpent(state, branchId, belowRow = Infinity) {
  const b = BRANCHES.find(x => x.id === branchId);
  let n = 0;
  b.rows.forEach((row, r) => { if (r < belowRow) for (const node of row) n += talentRank(state, node.id); });
  return n;
}

export function canLearn(state, id) {
  const n = TALENT_BY_ID[id];
  if (!n) return { ok: false, why: 'Unknown talent' };
  if (talentRank(state, id) >= n.max) return { ok: false, why: 'Already at the highest rank' };
  if (talentsFree(state) < 1) return { ok: false, why: `No talent points. You earn one every ${TALENTS.pointsPerLevels} total levels.` };
  const need = TALENTS.rowCost * n.row;
  if (branchSpent(state, n.branch, n.row) < need) return { ok: false, why: `Spend ${need} points in the rows above first` };
  if (n.choice) {
    const row = BRANCHES.find(b => b.id === n.branch).rows[n.row];
    const other = row.find(x => x.choice === n.choice && x.id !== id && talentRank(state, x.id) > 0);
    if (other) return { ok: false, why: `You already chose ${other.name}` };
  }
  return { ok: true };
}

export function learn(state, id) {
  const chk = canLearn(state, id);
  if (chk.ok) { state.talents[id] = talentRank(state, id) + 1; trimPotionSlots(state); }
  return chk;
}

export const potionSlotCount = state => CONFIG.potionSlots + special(state, 'potionSlots');

// Potion slots that no longer exist are emptied (untouched potions go back to the bank).
export function trimPotionSlots(state) {
  const max = potionSlotCount(state), slots = state.buffs.potion;
  for (let i = max; i < slots.length; i++) {
    const b = slots[i];
    if (b && b.charges >= ITEM_BY_ID[b.id].buff.charges) addItem(state, b.id, 1);
  }
  slots.length = Math.min(slots.length, max);
  while (slots.length < max) slots.push(null);
}

export const respecCost = state => TALENTS.respecBase * talentsSpent(state) * Math.min(TALENTS.respecCap, 1 + (state.respecs || 0));

export function respec(state) {
  const cost = respecCost(state);
  if (!talentsSpent(state)) return { ok: false, why: 'No talents to reset' };
  if (state.gold < cost) return { ok: false, why: 'Not enough gold' };
  if (state.combat?.dungeon) return { ok: false, why: 'You cannot reset talents inside a dungeon' };
  state.gold -= cost;
  state.talents = {};
  state.respecs = (state.respecs || 0) + 1;
  trimPotionSlots(state);
  return { ok: true };
}
