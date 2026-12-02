// Ascension: trade your levels, bank and gear for Ascension Shards and a fresh start.
import { ASCENSION, ASC_PERK_BY_ID } from '../data/ascension.js';
import { TOOL_TYPES } from '../data/items.js';
import { totalLevel } from './core.js';
import { special } from './stats.js';
import { trimPotionSlots } from './talents.js';
import { newState } from '../state.js';

export const canAscend = state => totalLevel(state) >= ASCENSION.minTotalLevel;
export const shardsOnAscend = state => canAscend(state) ? ASCENSION.shards(totalLevel(state), state.ascensions) : 0;

// Resets skills, bank, gear, gold, talents and loadout. Keeps pets, mastery, bestiary, records,
// quests, Guild Marks, shop upgrades and Ascension perks.
export function ascend(state) {
  if (!canAscend(state)) return { ok: false, why: `Needs total level ${ASCENSION.minTotalLevel}` };
  const shards = shardsOnAscend(state);
  const keepStaff = special(state, 'flag_heirloom') > 0 ? state.equip.staff : null;
  const headStart = special(state, 'flag_headstart') > 0;
  const fresh = newState(state.createdAt);
  for (const k of ['gold', 'skills', 'bank', 'active', 'tools', 'buffs', 'hp', 'combat', 'equip', 'bag', 'rotation', 'foodId', 'lastDeath']) state[k] = fresh[k];
  state.talents = {};
  state.respecs = 0;
  state.duty = [];                      // gather duty needs skill levels you no longer have
  state.ascensions++;
  state.shards += shards;
  if (keepStaff) state.equip.staff = keepStaff;
  if (headStart) for (const t of TOOL_TYPES) state.bank[`${t.key}_t2`] = 1;
  trimPotionSlots(state);
  return { ok: true, shards };
}

export function buyPerk(state, id) {
  const perk = ASC_PERK_BY_ID[id], rank = state.ascPerks[id] || 0;
  if (!perk || rank >= perk.max) return { ok: false, why: 'Already at the highest rank' };
  const cost = perk.cost(rank);
  if (state.shards < cost) return { ok: false, why: 'Not enough Ascension Shards' };
  state.shards -= cost;
  state.ascPerks[id] = rank + 1;
  trimPotionSlots(state);
  return { ok: true };
}
