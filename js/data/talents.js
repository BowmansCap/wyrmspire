// Talent tree. One point per 10 total levels; three branches of 45 points each, so you cannot take everything.
// A row opens once you have spent 8 points per earlier row in that branch.
// Nodes in the same `choice` group are either/or.
// Effects are per rank: { stat, value, on? } (see data/pets.js for the rules), or a special stat:
//   petDmg, petXp, petSpeed, dutySpeed, dutySlots, dutyDouble, incubators, hatchSpeed,
//   potionSlots, offlineHours, rarityBump, flag_spellweaver, flag_masterwork, flag_bonded
const N = (id, name, max, text, effects, choice) => ({ id, name, max, text, effects, choice });
const E = (stat, value, on) => (on ? { stat, value, on } : { stat, value });
const NON_COMBAT = ['herbalism', 'mining', 'hunting', 'fishing', 'alchemy', 'enchanting', 'runecrafting', 'cooking', 'taming'];

export const TALENTS = {
  pointsPerLevels: 10,
  rowCost: 8,
  respecBase: 250,            // gold = base x points spent x (1 + respecs so far, capped at 5)
  respecCap: 5,
};

export const BRANCHES = [
  { id: 'archmage', name: 'Archmage', color: '#e04a4a', blurb: 'Combat: harder, faster, cheaper spells.', rows: [
    [N('focus', 'Focus', 5, '+2% spell damage', [E('allDmg', 0.02)]),
     N('precision', 'Precision', 5, '+1% critical chance', [E('crit', 0.01)])],
    [N('quick_casting', 'Quick Casting', 5, '+2% cast speed', [E('haste', 0.02)]),
     N('rune_thrift', 'Rune Thrift', 5, '+3% chance to keep runes', [E('runeSave', 0.03)])],
    [N('pyromancer', 'Pyromancer', 5, '+4% Fire damage', [E('dmg_fire', 0.04)], 'school'),
     N('cryomancer', 'Cryomancer', 5, '+4% Frost damage', [E('dmg_frost', 0.04)], 'school'),
     N('arcanist', 'Arcanist', 5, '+4% Arcane damage', [E('dmg_arcane', 0.04)], 'school'),
     N('druid', 'Druid', 5, '+4% Nature damage', [E('dmg_nature', 0.04)], 'school'),
     N('warlock', 'Warlock', 5, '+4% Shadow damage', [E('dmg_shadow', 0.04)], 'school'),
     N('executioner', 'Executioner', 5, '+4% damage to bosses', [E('bossDmg', 0.04)])],
    [N('battle_trance', 'Battle Trance', 5, '+6% critical damage', [E('critDmg', 0.06)]),
     N('arcane_shield', 'Arcane Shield', 5, '+3% Ward', [E('wardPct', 0.03)])],
    [N('vitality', 'Vitality', 4, '+2% max HP', [E('hpPct', 0.02)]),
     N('spellweaver', 'Spellweaver', 1, 'Every third cast costs no runes and deals +50% damage', [E('flag_spellweaver', 1)])],
  ] },
  { id: 'artificer', name: 'Artificer', color: '#5ac4c0', blurb: 'Gathering and crafting: faster, thriftier, better gear.', rows: [
    [N('swift_hands', 'Swift Hands', 5, '1% faster gathering and crafting', [E('time', -0.01, NON_COMBAT)]),
     N('scholar', 'Scholar', 5, '+1% XP in gathering and crafting', [E('xp', 0.01, NON_COMBAT)])],
    [N('frugal', 'Frugal', 5, '+2% chance to keep materials when crafting', [E('preserve', 0.02, 'crafting')]),
     N('bountiful', 'Bountiful', 5, '+2% chance of double yield when gathering', [E('double', 0.02, 'gathering')])],
    [N('master_enchanter', 'Master Enchanter', 5, '+3% chance for crafted gear to come out one rarity higher', [E('rarityBump', 0.03)]),
     N('prospector', 'Prospector', 5, '+10% rare finds when gathering', [E('rare', 0.10, 'gathering')])],
    [N('deep_study', 'Deep Study', 5, '+3% mastery XP', [E('masteryXp', 0.03, 'all')]),
     N('brewmaster', 'Brewmaster', 1, '+1 potion slot', [E('potionSlots', 1)]),
     N('long_rest', 'Long Rest', 4, '+1 hour of offline progress', [E('offlineHours', 1)])],
    [N('efficient', 'Efficient', 4, 'A further 1% faster gathering and crafting', [E('time', -0.01, NON_COMBAT)]),
     N('masterwork', 'Masterwork', 1, 'Gear you craft rolls 20% stronger enchantments', [E('flag_masterwork', 1)])],
  ] },
  { id: 'beastmaster', name: 'Beastmaster', color: '#e07ab0', blurb: 'Pets: stronger companions, busier stables.', rows: [
    [N('sharp_claws', 'Sharp Claws', 5, '+6% pet damage', [E('petDmg', 0.06)]),
     N('fast_learner', 'Fast Learner', 5, '+5% pet XP', [E('petXp', 0.05)])],
    [N('trailblazer', 'Trailblazer', 5, 'Pets on gather duty work 5% faster', [E('dutySpeed', 0.05)]),
     N('thick_hide', 'Thick Hide', 5, '+2% max HP', [E('hpPct', 0.02)])],
    [N('kennel', 'Kennel', 2, '+1 gather duty slot', [E('dutySlots', 1)]),
     N('incubator', 'Second Nest', 1, '+1 incubator', [E('incubators', 1)]),
     N('hatchery', 'Warm Hands', 5, 'Eggs hatch 8% faster', [E('hatchSpeed', 0.08)]),
     N('beast_lore', 'Beast Lore', 2, '+2% chance of double loot', [E('loot', 0.02)])],
    [N('pack_tactics', 'Pack Tactics', 5, '+3% spell damage', [E('allDmg', 0.03)]),
     N('feral_speed', 'Feral Speed', 5, 'Your pet attacks 5% faster', [E('petSpeed', 0.05)])],
    [N('forager', 'Forager', 4, 'Pets on gather duty have +5% chance of double yield', [E('dutyDouble', 0.05)]),
     N('bonded', 'Bonded', 1, 'Your pet adds 25% of your Spell Power to every attack', [E('flag_bonded', 1)])],
  ] },
];

export const TALENT_NODES = BRANCHES.flatMap(b => b.rows.flatMap((row, r) => row.map(n => ({ ...n, branch: b.id, row: r }))));
export const TALENT_BY_ID = Object.fromEntries(TALENT_NODES.map(n => [n.id, n]));
