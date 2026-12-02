// Quests: one story chain per zone, plus three daily tasks.
// Step types:
//   { type: 'kill', monster, n }      defeat a specific monster
//   { type: 'kills', zone, n }        defeat anything in a zone
//   { type: 'gain', item, n }         gather, craft or loot an item
//   { type: 'level', skill, n }       reach a skill level
//   { type: 'hatch', n }              hatch eggs
//   { type: 'dungeon', id, n }        clear a dungeon
// Rewards: { gold, marks, items: [[id, qty]], perk: { stat, value }, text }
import { ZONES, zoneBoss, zoneDungeon } from './monsters.js';

const S = (text, goal, reward) => ({ text, ...goal, reward });

// The first chain is written by hand as a gentle tutorial.
const warrens = [
  S('Defeat 10 Goblin Runts', { type: 'kill', monster: 'goblin_runt', n: 10 }, { gold: 50, items: [['arcane_rune', 150]] }),
  S('Mine 20 Mana Shards', { type: 'gain', item: 'mana_shard', n: 20 }, { gold: 60, items: [['mana_shard', 20]] }),
  S('Carve 40 Fire Runes', { type: 'gain', item: 'fire_rune', n: 40 }, { gold: 80, items: [['copper_ore', 20], ['rough_hide', 10]] }),
  S('Cook 10 Fried Minnows', { type: 'gain', item: 'cooked_minnow', n: 10 }, { gold: 100, items: [['essence_t1', 10], ['mottled_egg', 1]] }),
  S('Hatch your first egg', { type: 'hatch', n: 1 }, { gold: 150, items: [['beast_biscuit', 5]] }),
  S('Defeat Grukk the Warchief', { type: 'kill', monster: 'grukk', n: 1 }, { gold: 500, marks: 10 }),
  S('Clear The Deep Warren', { type: 'dungeon', id: 'deep_warren', n: 1 }, { gold: 800, marks: 15, perk: { stat: 'incubators', value: 1 }, text: '+1 incubator' }),
];

// Later zones follow a shared pattern, scaled by tier.
const PERKS = [null,
  { stat: 'dutySlots', value: 1, text: '+1 gather duty slot' },
  { items: [['gleaming_egg', 1]] },
  { stat: 'offlineHours', value: 1, text: '+1 hour of offline progress' },
  { stat: 'allDmg', value: 0.03, text: '+3% spell damage' },
  { stat: 'xpAll', value: 0.03, text: '+3% XP in every skill' },
  { stat: 'hpPct', value: 0.05, text: '+5% max HP' },
  { stat: 'allDmg', value: 0.05, text: '+5% spell damage' },
];
function chain(z) {
  const t = z.tier, boss = zoneBoss(z.id), d = zoneDungeon(z.id), extra = PERKS[z.index] || {};
  return [
    S(`Defeat 40 monsters in ${z.name}`, { type: 'kills', zone: z.id, n: 40 }, { gold: 150 * t * t }),
    S(`Collect 12 ${z.name} essence`, { type: 'gain', item: z.essence, n: 12 }, { gold: 200 * t * t, items: [['hatching_tonic', 2 + t]] }),
    S(`Reach Spellcasting level ${z.level + 6}`, { type: 'level', skill: 'spellcasting', n: z.level + 6 }, { gold: 250 * t * t, items: [['binding_rune', 10 * t]] }),
    S(`Defeat ${boss.name}`, { type: 'kill', monster: boss.id, n: 1 }, { gold: 600 * t * t, marks: 10 }),
    S(`Clear ${d.name}`, { type: 'dungeon', id: d.id, n: 1 }, { gold: 1000 * t * t, marks: 15, items: extra.items,
      perk: extra.stat ? { stat: extra.stat, value: extra.value } : undefined, text: extra.text }),
  ];
}

export const QUEST_CHAINS = ZONES.map(z => ({ id: z.id, name: z.name, zone: z.id, steps: z.index === 0 ? warrens : chain(z) }));
export const CHAIN_BY_ID = Object.fromEntries(QUEST_CHAINS.map(c => [c.id, c]));

export const DAILY = {
  count: 3,
  marks: 5,
  gold: totalLevel => 100 + totalLevel * 20,
  killCount: 60,
  gatherCount: 150,
  craftCount: 60,
};
