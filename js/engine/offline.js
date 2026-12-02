// Time away: clamp the gap to the offline cap and run it through the engine.
import { processTime } from './actions.js';
import { offlineCapMs } from '../data/formulas.js';
import { ACTION_BY_ID } from '../data/actions.js';

export function applyAway(state, awayMs, rng = Math.random) {
  if (awayMs <= 0) return null;                 // clock went backwards: no gains
  const cap = offlineCapMs(state);
  const used = Math.min(awayMs, cap);
  const actionId = state.active?.id || null;
  const sum = processTime(state, used, rng);
  sum.awayMs = awayMs;
  sum.capMs = cap;
  sum.overCapMs = Math.max(0, awayMs - cap);
  sum.actionName = actionId ? ACTION_BY_ID[actionId]?.name : null;
  sum.idle = !actionId;
  return sum;
}
