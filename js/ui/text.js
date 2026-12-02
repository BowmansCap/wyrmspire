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
