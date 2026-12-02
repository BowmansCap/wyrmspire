// Ascension: an optional reset at high total level for permanent perks and the Astral tier.
// Resets: skill levels, bank, gear, gold, talents (refunded), loadout.
// Keeps:  pets, mastery, bestiary, records, quests, Guild Marks, shop upgrades.
const E = (stat, value, on) => (on ? { stat, value, on } : { stat, value });

export const ASCENSION = {
  minTotalLevel: 750,
  shards: (totalLevel, ascensions) => Math.floor((1 + Math.floor((totalLevel - 750) / 30)) * (1 + 0.25 * ascensions)),
};

// Permanent perks bought with Ascension Shards. cost(rank) is the price of the next rank.
const P = (id, name, max, cost, text, effects) => ({ id, name, max, cost, text, effects });
export const ASC_PERKS = [
  P('wisdom',     'Echo of Wisdom',   10, r => 1 + r,     '+3% XP in every skill', [E('xpAll', 0.03)]),
  P('patience',   'Long Memory',      6,  r => 1 + r,     '+2 hours of offline progress', [E('offlineHours', 2)]),
  P('potential',  'Untapped Potential', 5, r => 2 + r,    '+3 talent points', [E('talentPoints', 3)]),
  P('might',      'Echo of Might',    10, r => 1 + r,     '+3% spell damage', [E('allDmg', 0.03)]),
  P('menagerie',  'Menagerie',        1,  () => 4,        '+1 gather duty slot', [E('dutySlots', 1)]),
  P('bandolier',  'Bandolier',        1,  () => 5,        '+1 potion slot', [E('potionSlots', 1)]),
  P('head_start', 'Head Start',       1,  () => 2,        'Begin each new life with Iron tools in the bank', [E('flag_headstart', 1)]),
  P('heirloom',   'Heirloom',         1,  () => 3,        'Keep the staff you are holding when you ascend', [E('flag_heirloom', 1)]),
];
export const ASC_PERK_BY_ID = Object.fromEntries(ASC_PERKS.map(p => [p.id, p]));

// Guild Mark shop: small permanent upgrades bought with marks from quests and the guild boss.
export const SHOP = [
  { id: 'hourglass', name: 'Hourglass', max: 6, cost: r => 20 * (r + 1), text: '+1 hour of offline progress', effects: [E('offlineHours', 1)] },
  { id: 'saddlebag', name: 'Saddlebag', max: 4, cost: r => 25 * (r + 1), text: '+10 gear bag space', effects: [E('bagSpace', 10)] },
  { id: 'nest',      name: 'Spare Nest', max: 1, cost: () => 60, text: '+1 incubator', effects: [E('incubators', 1)] },
  { id: 'whetstone', name: 'Guild Whetstone', max: 5, cost: r => 30 * (r + 1), text: '+1% spell damage', effects: [E('allDmg', 0.01)] },
];
export const SHOP_BY_ID = Object.fromEntries(SHOP.map(p => [p.id, p]));
