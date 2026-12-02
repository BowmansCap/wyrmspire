// Collects every bonus that applies to an action into one set of modifiers.
// Sources so far: action mastery, mastery pool, tools, potions and feasts.
// Later stages add talents, gear, pets and ascension perks here and nowhere else.
import { SKILL_BY_ID } from '../data/skills.js';
import { ITEM_BY_ID } from '../data/items.js';
import { ACTIONS } from '../data/actions.js';
import { MASTERY } from '../data/mastery.js';
import { CONFIG } from '../data/config.js';
import { levelForXp, durationMs, xpGain } from '../data/formulas.js';
import { permEffects } from './stats.js';

export const masteryXp = (state, actionId) => state.mastery[actionId] || 0;
export const masteryLevel = (state, actionId) => levelForXp(masteryXp(state, actionId));

const ACTION_COUNT = ACTIONS.reduce((m, a) => (m[a.skill] = (m[a.skill] || 0) + 1, m), {});
export const poolCap = skillId => (ACTION_COUNT[skillId] || 0) * MASTERY.poolCapPerAction;
export const poolPct = (state, skillId) => {
  const cap = poolCap(skillId);
  return cap ? Math.min(1, (state.pool[skillId] || 0) / cap) : 0;
};

// Does a buff effect apply to this skill?
export function effectApplies(effect, skill) {
  const on = effect.on ?? 'all';
  if (on === 'all') return true;
  if (on === 'gathering') return skill.group === 'Gathering';
  if (on === 'crafting') return skill.group === 'Crafting';
  if (on === 'combat') return skill.group === 'Combat';
  return Array.isArray(on) && on.includes(skill.id);
}
export const buffApplies = (itemId, skill) => ITEM_BY_ID[itemId].buff.effects.some(e => effectApplies(e, skill));

export function activeBuffs(state) {
  return [...state.buffs.potion, ...state.buffs.feast].filter(Boolean);
}

function apply(m, stat, value) {
  if (stat === 'time') m.time += value;
  else if (stat === 'xp') m.xp += value;
  else if (stat === 'masteryXp') m.masteryXp += value;
  else if (stat === 'double') m.double += value;
  else if (stat === 'preserve') m.preserve += value;
  else if (stat === 'rare') m.rare += value;
}

export function getMods(state, action) {
  const skill = SKILL_BY_ID[action.skill];
  const gathering = skill.group === 'Gathering';
  const m = { time: 1, xp: 1, masteryXp: 1, double: 0, preserve: 0, bonusYield: 0, rare: 1 };
  const P = MASTERY.perks;

  // Action mastery
  const ml = masteryLevel(state, action.id);
  const tens = Math.floor(ml / 10) * P.perTen;
  if (gathering) m.double += tens; else m.preserve += tens;
  if (ml >= 25) m.time -= P.speed25;
  if (ml >= 50) { if (gathering) m.bonusYield += P.yield50; else m.double += P.craftDouble50; }
  if (ml >= 75) m.time -= P.speed75;
  if (ml >= 99) { if (gathering) { m.double += P.cap99; m.rare += 1; } else m.preserve += P.cap99; }

  // Mastery pool milestones
  const pct = poolPct(state, action.skill);
  for (const ms of MASTERY.pool) {
    if (pct < ms.pct) break;
    for (const e of ms.effects) if (!e.group || e.group === skill.group) apply(m, e.stat, e.value);
  }

  // Tool
  const tool = state.tools[action.skill];
  if (tool) m.time -= ITEM_BY_ID[tool].tool.tier * CONFIG.toolSpeedPerTier;

  // Potions and feasts
  for (const b of activeBuffs(state)) {
    for (const e of ITEM_BY_ID[b.id].buff.effects) if (effectApplies(e, skill)) apply(m, e.stat, e.value);
  }

  // Gear affixes and permanent account bonuses that reach outside combat
  for (const e of permEffects(state)) {
    if (e.on) { if (effectApplies(e, skill)) apply(m, e.stat, e.value); }
    else if (e.stat === 'xpAll') m.xp += e.value;
    else if (e.stat === 'skillXp' && skill.group !== 'Combat') m.xp += e.value;
    else if (e.stat === 'gatherSpeed' && gathering) m.time -= e.value;
  }

  m.preserve = Math.min(0.8, m.preserve);
  return m;
}

export const actionDurationMs = (action, state) => durationMs(action, getMods(state, action));
export const actionXp = (action, state) => xpGain(action, getMods(state, action));
