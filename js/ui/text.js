// Plain-English descriptions of game data, shared by several screens.
import { SKILL_BY_ID } from '../data/skills.js';
import { ITEM_BY_ID } from '../data/items.js';
import { CONFIG } from '../data/config.js';

const pct = v => `${Math.round(Math.abs(v) * 100)}%`;

function scope(on) {
  if (!on || on === 'all') return 'all skills';
  if (on === 'gathering') return 'gathering skills';
  if (on === 'crafting') return 'crafting skills';
  return on.map(id => SKILL_BY_ID[id].name).join(' and ');
}

export function describeEffect(e) {
  const s = scope(e.on);
  switch (e.stat) {
    case 'time': return `${pct(e.value)} faster actions in ${s}`;
    case 'xp': return `+${pct(e.value)} XP in ${s}`;
    case 'masteryXp': return `+${pct(e.value)} mastery XP in ${s}`;
    case 'double': return `+${pct(e.value)} chance of double yield in ${s}`;
    case 'preserve': return `${pct(e.value)} chance to keep materials in ${s}`;
    case 'rare': return `+${pct(e.value)} rare finds in ${s}`;
    default: return '';
  }
}

export function describeItem(item) {
  const lines = [];
  if (item.buff) {
    lines.push(...item.buff.effects.map(describeEffect));
    lines.push(`Lasts ${item.buff.charges} actions. ${item.buff.slot === 'feast' ? 'Feast' : 'Potion'} slot.`);
  }
  if (item.tool) {
    lines.push(`${Math.round(item.tool.tier * CONFIG.toolSpeedPerTier * 100)}% faster ${SKILL_BY_ID[item.tool.skill].name} actions while equipped.`);
  }
  return lines;
}

export const chanceText = c => c >= 0.1 ? `${Math.round(c * 100)}%` : c >= 0.01 ? `${(c * 100).toFixed(1)}%` : `1 in ${Math.round(1 / c)}`;
export const itemName = id => ITEM_BY_ID[id].name;

// ---------- Combat and gear text ----------
import { STAT_LABELS, FLAT_STATS, GEAR_BY_ID, RARITIES, AFFIX_BY_ID, SETS } from '../data/gear.js';
import { SCHOOL_BY_ID } from '../data/combat.js';

export function statText(stat, value) {
  const label = STAT_LABELS[stat] || stat;
  if (FLAT_STATS.has(stat)) return `+${Math.round(value)} ${label}`;
  const p = value * 100;
  return `+${p >= 10 || Number.isInteger(+p.toFixed(1)) ? Math.round(p * 10) / 10 : p.toFixed(1)}% ${label}`;
}
export const affixLine = a => statText(AFFIX_BY_ID[a.id].stat, a.value);
export const gearName = g => GEAR_BY_ID[g.base].name;
export const rarityOf = g => RARITIES[g.rarity];
export const baseStatLine = base => Object.entries(base.stats).map(([s, v]) => statText(s, v)).join(' · ');
export const setBonusLines = setId => Object.entries(SETS[setId].bonuses).map(([n, effects]) => [+n, effects.map(e => statText(e.stat, e.value)).join(', ')]);
export const AFF_MARK = { weak: '▲', resist: '▼', immune: '✕' };
export const AFF_WORD = { weak: 'weak to', resist: 'resists', immune: 'immune to' };
export const affinityList = monster => Object.entries(monster.aff).map(([school, kind]) => ({ school: SCHOOL_BY_ID[school], kind }));
export const fmtSecs = ms => ms == null || !isFinite(ms) ? '-' : ms >= 60000 ? `${Math.floor(ms / 60000)}m ${Math.round(ms % 60000 / 1000)}s` : `${(ms / 1000).toFixed(1)}s`;
