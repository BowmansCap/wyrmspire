// Gear: slots, tiers, rarities, sets, affixes, uniques and enchanting costs.
// Stat ids used everywhere: sp, hp, ward, acc, eva (flat) and hpPct, wardPct, spPct, crit, critDmg, haste,
// dmg_<school>, allDmg, bossDmg, lifesteal, runeSave, gold, loot, combatXp, skillXp, gatherSpeed (fractions).
export const SLOTS = [
  { id: 'staff',  name: 'Staff',  glyph: '/' },
  { id: 'tome',   name: 'Tome',   glyph: '▤' },
  { id: 'hat',    name: 'Hat',    glyph: '▲' },
  { id: 'robe',   name: 'Robe',   glyph: '♜' },
  { id: 'gloves', name: 'Gloves', glyph: '✋' },
  { id: 'boots',  name: 'Boots',  glyph: '▟' },
  { id: 'amulet', name: 'Amulet', glyph: '◈' },
  { id: 'ring',   name: 'Ring',   glyph: '○' },
];
export const SLOT_BY_ID = Object.fromEntries(SLOTS.map(s => [s.id, s]));

export const RARITIES = [
  { id: 'common',    name: 'Common',    affixes: 0, color: '#c8c8d0' },
  { id: 'magic',     name: 'Magic',     affixes: 1, color: '#5a9af0' },
  { id: 'rare',      name: 'Rare',      affixes: 2, color: '#f0d04a' },
  { id: 'epic',      name: 'Epic',      affixes: 3, color: '#c07af0' },
  { id: 'legendary', name: 'Legendary', affixes: 4, color: '#f0803c' },
];
export const CRAFT_RARITY = [0.60, 0.28, 0.10, 0.02];   // chance of common, magic, rare, epic

// Per-tier base numbers (tier 1..7)
export const TIER_LEVELS = [1, 12, 25, 40, 55, 70, 85];          // Spellcasting level to equip
const SP   = [6, 16, 32, 55, 85, 125, 180];
const ACC  = [5, 12, 22, 35, 50, 70, 95];
const WARD = [3, 7, 13, 20, 29, 40, 54];
const HP   = [10, 25, 45, 70, 100, 140, 190];
export const TIER_MULT = [1, 2.4, 4.6, 7.5, 11, 16, 22];        // scaling for flat affixes

const r = Math.round;
const slotStats = (slot, i) => ({
  staff:  { sp: SP[i] },
  tome:   { sp: r(SP[i] * 0.3), acc: ACC[i] },
  hat:    { ward: WARD[i], hp: HP[i] },
  robe:   { ward: r(WARD[i] * 1.5), hp: r(HP[i] * 1.5) },
  gloves: { ward: r(WARD[i] * 0.75), hp: r(HP[i] * 0.75) },
  boots:  { ward: r(WARD[i] * 0.75), hp: r(HP[i] * 0.75) },
  amulet: { sp: r(SP[i] * 0.15), hp: r(HP[i] * 0.5) },
  ring:   { sp: r(SP[i] * 0.15), acc: r(ACC[i] * 0.4) },
}[slot]);

const E = (stat, value) => ({ stat, value });
// Sets. Crafted sets (t1..t7) have 2 and 4 piece bonuses; dungeon sets (d1..d7) add a 6 piece bonus.
export const SETS = {
  t1: { name: 'Apprentice',  color: '#c4703c', bonuses: { 2: [E('hp', 20)], 4: [E('allDmg', 0.05)] } },
  t2: { name: 'Wildwood',    color: '#6fae4a', bonuses: { 2: [E('dmg_nature', 0.10)], 4: [E('lifesteal', 0.03)] } },
  t3: { name: 'Cryptward',   color: '#a0a0c0', bonuses: { 2: [E('dmg_shadow', 0.10)], 4: [E('wardPct', 0.15)] } },
  t4: { name: 'Frostweave',  color: '#8ac0e0', bonuses: { 2: [E('dmg_frost', 0.12)], 4: [E('hpPct', 0.10)] } },
  t5: { name: 'Emberweave',  color: '#f0703c', bonuses: { 2: [E('dmg_fire', 0.15)], 4: [E('crit', 0.10)] } },
  t6: { name: 'Shadowsilk',  color: '#7a5ab0', bonuses: { 2: [E('dmg_arcane', 0.15)], 4: [E('runeSave', 0.10)] } },
  t7: { name: 'Dragonscale', color: '#3cd0a0', bonuses: { 2: [E('allDmg', 0.10)], 4: [E('hpPct', 0.15), E('wardPct', 0.15)] } },
  d1: { name: 'Warren-Delver', color: '#a0b060', bonuses: { 2: [E('gold', 0.15)], 4: [E('dmg_fire', 0.10)], 6: [E('loot', 0.08)] } },
  d2: { name: 'Thornheart',    color: '#4ab070', bonuses: { 2: [E('hpPct', 0.06)], 4: [E('dmg_nature', 0.15)], 6: [E('lifesteal', 0.05)] } },
  d3: { name: 'Lichbound',     color: '#b0a0e0', bonuses: { 2: [E('dmg_arcane', 0.10)], 4: [E('runeSave', 0.12)], 6: [E('critDmg', 0.30)] } },
  d4: { name: 'Jotunforged',   color: '#a0d8f0', bonuses: { 2: [E('wardPct', 0.10)], 4: [E('dmg_frost', 0.18)], 6: [E('hpPct', 0.15)] } },
  d5: { name: 'Forge-Tyrant',  color: '#f09050', bonuses: { 2: [E('crit', 0.04)], 4: [E('dmg_fire', 0.20)], 6: [E('haste', 0.12)] } },
  d6: { name: 'Hollow Crown',  color: '#9a6ad0', bonuses: { 2: [E('dmg_shadow', 0.12)], 4: [E('bossDmg', 0.20)], 6: [E('allDmg', 0.12)] } },
  d7: { name: 'Ashen Wyrm',    color: '#e05a5a', bonuses: { 2: [E('allDmg', 0.08)], 4: [E('crit', 0.08), E('critDmg', 0.20)], 6: [E('spPct', 0.15)] } },
};

const SLOT_NOUN = { staff: 'Staff', tome: 'Tome', hat: 'Hat', robe: 'Robe', gloves: 'Gloves', boots: 'Boots', amulet: 'Amulet', ring: 'Ring' };
const mult = (stats, k) => Object.fromEntries(Object.entries(stats).map(([s, v]) => [s, r(v * k)]));

// Legendary uniques: boss-only, a fixed special effect plus four random affixes.
const U = (id, name, slot, tier, effects, text) => ({ id, name, slot, tier, set: null, unique: true, level: TIER_LEVELS[tier - 1],
  stats: mult(slotStats(slot, tier - 1), 1.3), color: '#f0803c', effects, text });
export const UNIQUES = [
  U('u_bonecrown',  "Grukk's Bonecrown",      'hat',    1, [E('gold', 0.25), E('hp', 40)], 'The warchief took it from someone bigger.'),
  U('u_heartwood',  'Heartwood Staff',        'staff',  2, [E('dmg_nature', 0.20), E('lifesteal', 0.04)], 'Still growing.'),
  U('u_phylactery', "Varnak's Phylactery",    'amulet', 3, [E('runeSave', 0.20), E('dmg_shadow', 0.15)], 'Something inside is counting.'),
  U('u_jotunheart', 'Heart of the Jotun',     'tome',   4, [E('dmg_frost', 0.25), E('hpPct', 0.10)], 'Frozen mid-beat.'),
  U('u_tyrantseal', "The Tyrant's Seal",      'ring',   5, [E('dmg_fire', 0.25), E('crit', 0.06)], 'It brands whatever it touches.'),
  U('u_hollowcrown','Crown of the Hollow King','hat',   6, [E('allDmg', 0.12), E('bossDmg', 0.15)], 'Heavier than it looks.'),
  U('u_ashenfang',  'Fang of Vyraxis',        'staff',  7, [E('spPct', 0.15), E('critDmg', 0.40)], 'Warm, and getting warmer.'),
];

export const GEAR_BASES = [
  ...Object.keys(SETS).flatMap(setId => {
    const tier = +setId[1], dungeon = setId[0] === 'd', set = SETS[setId];
    return SLOTS.map(s => ({
      id: `${setId}_${s.id}`, name: `${set.name} ${SLOT_NOUN[s.id]}`, slot: s.id, tier, set: setId, dungeon,
      level: TIER_LEVELS[tier - 1] + (dungeon ? 4 : 0),
      stats: mult(slotStats(s.id, tier - 1), dungeon ? 1.2 : 1), color: set.color,
    }));
  }),
  ...UNIQUES,
];
export const GEAR_BY_ID = Object.fromEntries(GEAR_BASES.map(g => [g.id, g]));

// Affixes. Value is rolled between min and max, then scaled by tier:
// flat affixes use TIER_MULT, percentage ones grow 12% per tier.
const ARMOR = ['hat', 'robe', 'gloves', 'boots'], CASTER = ['staff', 'tome', 'amulet', 'ring'];
const AF = (id, stat, min, max, label, o = {}) => ({ id, stat, min, max, label, ...o });
export const AFFIXES = [
  AF('sp',     'sp',   1, 2,     'Spell Power', { flat: true, slots: CASTER }),
  AF('hp',     'hp',   6, 12,    'HP',          { flat: true }),
  AF('ward',   'ward', 1.5, 3,   'Ward',        { flat: true, slots: ARMOR }),
  AF('acc',    'acc',  2, 5,     'Accuracy',    { flat: true }),
  AF('eva',    'eva',  2, 5,     'Evasion',     { flat: true, slots: ARMOR }),
  AF('hpPct',  'hpPct', 0.02, 0.04, 'max HP'),
  AF('wardPct','wardPct', 0.03, 0.06, 'Ward', { slots: ARMOR }),
  AF('crit',   'crit', 0.01, 0.02, 'critical chance'),
  AF('critDmg','critDmg', 0.05, 0.10, 'critical damage'),
  AF('haste',  'haste', 0.02, 0.04, 'cast speed'),
  AF('fire',   'dmg_fire', 0.04, 0.08, 'Fire damage'),
  AF('frost',  'dmg_frost', 0.04, 0.08, 'Frost damage'),
  AF('arcane', 'dmg_arcane', 0.04, 0.08, 'Arcane damage'),
  AF('nature', 'dmg_nature', 0.04, 0.08, 'Nature damage'),
  AF('shadow', 'dmg_shadow', 0.04, 0.08, 'Shadow damage'),
  AF('allDmg', 'allDmg', 0.02, 0.04, 'spell damage'),
  AF('bossDmg','bossDmg', 0.04, 0.08, 'damage to bosses'),
  AF('lifesteal','lifesteal', 0.005, 0.012, 'of damage healed'),
  AF('runeSave','runeSave', 0.03, 0.06, 'chance to keep runes'),
  AF('gold',   'gold', 0.05, 0.10, 'gold from monsters'),
  AF('loot',   'loot', 0.02, 0.04, 'chance of double loot'),
  AF('combatXp','combatXp', 0.02, 0.04, 'Spellcasting XP'),
  AF('skillXp','skillXp', 0.01, 0.025, 'XP in gathering and crafting'),
  AF('gatherSpeed','gatherSpeed', 0.01, 0.02, 'faster gathering'),
];
export const AFFIX_BY_ID = Object.fromEntries(AFFIXES.map(a => [a.id, a]));
export const affixScale = (affix, tier) => affix.flat ? TIER_MULT[tier - 1] : 1 + 0.12 * (tier - 1);

// Labels for stats shown on gear and in the stat sheet
export const STAT_LABELS = {
  sp: 'Spell Power', hp: 'HP', ward: 'Ward', acc: 'Accuracy', eva: 'Evasion',
  hpPct: 'max HP', wardPct: 'Ward', spPct: 'Spell Power', crit: 'critical chance', critDmg: 'critical damage', haste: 'cast speed',
  dmg_fire: 'Fire damage', dmg_frost: 'Frost damage', dmg_arcane: 'Arcane damage', dmg_nature: 'Nature damage', dmg_shadow: 'Shadow damage',
  allDmg: 'spell damage', bossDmg: 'damage to bosses', lifesteal: 'of damage healed', runeSave: 'chance to keep runes',
  gold: 'gold from monsters', loot: 'chance of double loot', combatXp: 'Spellcasting XP', skillXp: 'XP in gathering and crafting',
  gatherSpeed: 'faster gathering', xpAll: 'XP in every skill',
};
export const FLAT_STATS = new Set(['sp', 'hp', 'ward', 'acc', 'eva']);

// What each slot costs to craft, per tier 1. Scaled up 25% per tier and rounded up.
// 'ore', 'hide' and 'essence' are swapped for that tier's item.
export const CRAFT_COST = {
  staff:  { ore: 6, essence: 4 },
  tome:   { hide: 6, essence: 4 },
  hat:    { hide: 5, essence: 2 },
  robe:   { hide: 10, essence: 4 },
  gloves: { hide: 4, essence: 2 },
  boots:  { hide: 4, essence: 2 },
  amulet: { ore: 3, cut_gem: 2, essence: 3 },
  ring:   { ore: 3, cut_gem: 1, essence: 3 },
};
export const CRAFT_LEVELS = [1, 10, 22, 38, 52, 68, 84];        // Enchanting level for each tier

// Enchanting an existing item. All costs are per item tier.
export const ENCHANT = {
  rerollOne: tier => [[`essence_t${tier}`, 2], ['arcane_rune', 10 * tier]],
  rerollAll: tier => [[`essence_t${tier}`, 3], ['arcane_rune', 15 * tier]],
  upgrade: (tier, rarity) => [[`essence_t${tier}`, [5, 12, 30][rarity]], rarity < 2 ? ['cut_gem', [1, 3][rarity]] : ['star_sapphire', 1]],
  upgradeFail: 0.15,                                             // materials are lost, the item is safe
  xp: tier => 30 * tier * tier,                                  // Enchanting XP per operation
  salvage: (tier, rarity) => [[`essence_t${tier}`, 1 + rarity * 2]],
};
