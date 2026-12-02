// Time away: clamp the gap to the offline cap and run it through the engine.
import { processTime } from './actions.js';
import { offlineCapMs } from '../data/formulas.js';
import { special } from './stats.js';
import { ACTION_BY_ID } from '../data/actions.js';
import { MONSTER_BY_ID, DUNGEON_BY_ID, ZONE_BY_ID } from '../data/monsters.js';

export function applyAway(state, awayMs, rng = Math.random) {
  if (awayMs <= 0) return null;                 // clock went backwards: no gains
  const cap = offlineCapMs(special(state, 'offlineHours'));
  const used = Math.min(awayMs, cap);
  let name = null;
  if (state.active?.kind === 'combat' && state.combat) {
    const d = state.combat.dungeon && DUNGEON_BY_ID[state.combat.dungeon.id];
    name = d ? d.name : `Fighting in ${ZONE_BY_ID[MONSTER_BY_ID[state.combat.target].zone].name}`;
  } else if (state.active) name = ACTION_BY_ID[state.active.id]?.name || null;
  const sum = processTime(state, used, rng);
  sum.noRunes = !!(state.combat && state.combat.monster && !state.combat.cur);   // ended up on Wand Spark
  sum.awayMs = awayMs;
  sum.capMs = cap;
  sum.overCapMs = Math.max(0, awayMs - cap);
  sum.actionName = name;
  sum.idle = !name && !sum.background;
  return sum;
}
