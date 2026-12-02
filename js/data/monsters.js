// Zones, monsters and dungeons.
//   aff:   school -> 'weak' | 'resist' | 'immune'
//   drops: [item, chance, min, max] on top of the automatic gold, essence, rune and gear drops
//   hp / hit / speed: multipliers on the level-based stats in data/combat.js
import { COMBAT } from './combat.js';

const TIER_SETS = ['t1', 't2', 't3', 't4', 't5', 't6', 't7'];

export const ZONES = [
  { id: 'warrens', name: 'Goblin Warrens',    level: 1,  color: '#7a8a4a', essence: 'essence_t1', reagent: 'goblin_tooth',
    blurb: 'Damp tunnels under the foothills. Goblins burn easily.',
    bonus: { label: '+2% XP in every skill', effects: [{ stat: 'xpAll', value: 0.02 }] } },
  { id: 'wood',    name: 'Whispering Wood',   level: 12, color: '#4a8a5a', essence: 'essence_t2', reagent: 'spider_silk',
    blurb: 'Old trees and older things. Nature magic does little here.',
    bonus: { label: '+5% chance of double loot', effects: [{ stat: 'loot', value: 0.05 }] } },
  { id: 'crypt',   name: 'Sunken Crypt',      level: 25, color: '#8a8aa0', essence: 'essence_t3', reagent: 'grave_dust',
    blurb: 'The dead do not fear shadow or cold.',
    bonus: { label: '+3% spell damage', effects: [{ stat: 'allDmg', value: 0.03 }] } },
  { id: 'tundra',  name: 'Frostfang Tundra',  level: 40, color: '#8ac0e0', essence: 'essence_t4', reagent: 'yeti_fur',
    blurb: 'Endless white. Bring fire.',
    bonus: { label: '+5% max HP', effects: [{ stat: 'hpPct', value: 0.05 }] } },
  { id: 'wastes',  name: 'Emberforge Wastes', level: 55, color: '#e0703c', essence: 'essence_t5', reagent: 'magma_core',
    blurb: 'Rivers of slag around a dead forge-city. Frost is your friend.',
    bonus: { label: '+5% Ward', effects: [{ stat: 'wardPct', value: 0.05 }] } },
  { id: 'fen',     name: 'Shadowfen',         level: 70, color: '#6a4a8a', essence: 'essence_t6', reagent: 'hag_eye',
    blurb: 'A drowned kingdom. Its court laughs at shadow magic.',
    bonus: { label: '+3% critical chance', effects: [{ stat: 'crit', value: 0.03 }] } },
  { id: 'peaks',   name: 'Dragon Peaks',      level: 85, color: '#c44a4a', essence: 'essence_t7', reagent: 'drake_claw',
    blurb: 'Every dragon here answers to a different element.',
    bonus: { label: '+5% spell damage', effects: [{ stat: 'allDmg', value: 0.05 }] } },
  // Only opens after your first Ascension.
  { id: 'rift',    name: 'Astral Rift',       level: 90, color: '#8a7af0', essence: 'essence_t7', reagent: 'astral_dust', asc: 1,
    blurb: 'A tear in the sky above the peaks. Only the ascended can enter.',
    bonus: { label: '+5% critical chance', effects: [{ stat: 'crit', value: 0.05 }] } },
].map((z, i) => ({ ...z, index: i, tier: i + 1, set: TIER_SETS[i] || 't7' }));
export const ZONE_BY_ID = Object.fromEntries(ZONES.map(z => [z.id, z]));

const W = 'weak', R = 'resist', X = 'immune';
const M = (zone, id, name, off, aff, drops = [], o = {}) => ({ zone, id, name, off, aff, drops, ...o });
const RAW = [
  // Goblin Warrens
  M('warrens', 'goblin_runt',    'Goblin Runt',    0,  { fire: W }, [['bones', 0.3, 1, 1]], { hp: 0.8 }),
  M('warrens', 'cave_rat',       'Cave Rat',       2,  { nature: W, shadow: R }, [['bones', 0.5, 1, 1], ['raw_rabbit', 0.2, 1, 1]], { speed: 0.8, hit: 0.8 }),
  M('warrens', 'goblin_slinger', 'Goblin Slinger', 4,  { fire: W }, [['copper_ore', 0.3, 1, 3]]),
  M('warrens', 'goblin_shaman',  'Goblin Shaman',  7,  { frost: W, fire: R }, [['mana_shard', 0.4, 1, 3]], { hp: 0.9, hit: 1.15 }),
  M('warrens', 'grukk',          'Grukk the Warchief', 9, { fire: W, nature: R }, [['rough_gem', 1, 2, 4]], { boss: true }),
  // Whispering Wood
  M('wood', 'dire_wolf',    'Dire Wolf',    0, { fire: W, frost: R }, [['beast_fang', 0.15, 1, 1], ['thick_hide', 0.2, 1, 1]], { speed: 0.85, hit: 0.9 }),
  M('wood', 'giant_spider', 'Giant Spider', 2, { fire: W, nature: R }, [], { hp: 0.9 }),
  M('wood', 'thornling',    'Thornling',    5, { fire: W, nature: X }, [['thornberry', 0.4, 1, 3]], { hp: 1.2, speed: 1.2 }),
  M('wood', 'wood_wisp',    'Wood Wisp',    8, { shadow: W, arcane: R, nature: R }, [['mana_crystal', 0.2, 1, 1]], { hp: 0.8, hit: 1.2 }),
  M('wood', 'elder_treant', 'The Elder Treant', 11, { fire: W, nature: X, frost: R }, [['herb_seed', 1, 1, 2]], { boss: true, speed: 1.25, hit: 1.2 }),
  // Sunken Crypt
  M('crypt', 'skeleton',  'Skeleton',  0,  { fire: W, arcane: W, shadow: R, frost: R }, [['bones', 0.8, 1, 3]]),
  M('crypt', 'ghoul',     'Ghoul',     3,  { fire: W, shadow: R, nature: R }, [['bones', 0.4, 1, 2]], { hp: 1.2, hit: 0.9 }),
  M('crypt', 'wraith',    'Wraith',    6,  { arcane: W, shadow: X, frost: R }, [['silver_ore', 0.25, 1, 2]], { hp: 0.8, hit: 1.2 }),
  M('crypt', 'bone_mage', 'Bone Mage', 10, { nature: W, fire: R, shadow: R }, [['mana_crystal', 0.3, 1, 2]], { hp: 0.9, hit: 1.25 }),
  M('crypt', 'lich_varnak', 'Lich Varnak', 13, { fire: W, arcane: W, shadow: X, frost: R }, [['pearl', 1, 1, 2]], { boss: true }),
  // Frostfang Tundra
  M('tundra', 'ice_wolf',   'Ice Wolf',   0,  { fire: W, frost: R }, [['frost_pelt', 0.2, 1, 1], ['beast_fang', 0.2, 1, 1]], { speed: 0.85, hit: 0.9 }),
  M('tundra', 'yeti',       'Yeti',       3,  { fire: W, frost: R }, [], { hp: 1.3, speed: 1.15 }),
  M('tundra', 'frost_wisp', 'Frost Wisp', 6,  { shadow: W, frost: X, arcane: R }, [['mana_crystal', 0.35, 1, 3]], { hp: 0.8, hit: 1.2 }),
  M('tundra', 'ice_troll',  'Ice Troll',  10, { fire: W, nature: W, frost: R }, [['frostiron_ore', 0.3, 1, 3]], { hp: 1.4, speed: 1.3, hit: 1.25 }),
  M('tundra', 'hrimgar',    'Jotun Hrimgar', 13, { fire: W, frost: X, nature: R }, [['star_sapphire', 0.25, 1, 1]], { boss: true, speed: 1.2, hit: 1.15 }),
  // Emberforge Wastes
  M('wastes', 'magma_imp',      'Magma Imp',      0,  { frost: W, fire: X }, [], { hp: 0.8, speed: 0.8, hit: 0.85 }),
  M('wastes', 'ash_hound',      'Ash Hound',      3,  { frost: W, fire: R }, [['ember_scale', 0.2, 1, 1]], { speed: 0.85, hit: 0.9 }),
  M('wastes', 'fire_elemental', 'Fire Elemental', 6,  { frost: W, fire: X, nature: R }, [['radiant_crystal', 0.25, 1, 2]], { hit: 1.2 }),
  M('wastes', 'obsidian_golem', 'Obsidian Golem', 10, { arcane: W, fire: R, frost: R, shadow: R }, [['emberite_ore', 0.4, 1, 3]], { hp: 1.5, speed: 1.35, hit: 1.3 }),
  M('wastes', 'forge_tyrant',   'The Forge Tyrant', 13, { frost: W, fire: X, shadow: R }, [['star_sapphire', 0.4, 1, 1]], { boss: true }),
  // Shadowfen
  M('fen', 'bog_hag',      'Bog Hag',      0,  { arcane: W, shadow: R }, [['nightshade', 0.3, 1, 2]], { hp: 0.9, hit: 1.15 }),
  M('fen', 'shade',        'Shade',        3,  { arcane: W, nature: W, shadow: X }, [], { hp: 0.8, speed: 0.85 }),
  M('fen', 'venom_hydra',  'Venom Hydra',  6,  { frost: W, nature: R, shadow: R }, [['shadow_hide', 0.25, 1, 1]], { hp: 1.4, speed: 1.2, hit: 1.2 }),
  M('fen', 'nightstalker', 'Nightstalker', 10, { nature: W, fire: W, shadow: X, arcane: R }, [['beast_fang', 0.4, 1, 2]], { speed: 0.8, hit: 0.95 }),
  M('fen', 'hollow_king',  'The Hollow King', 13, { arcane: W, nature: W, shadow: X, frost: R }, [['prismatic_crystal', 1, 1, 3]], { boss: true }),
  // Dragon Peaks
  M('peaks', 'wyvern',      'Wyvern',      0, { frost: W, fire: R }, [['drake_scale', 0.2, 1, 1]]),
  M('peaks', 'drake_whelp', 'Frost Drake', 3, { fire: W, frost: X }, [['drake_scale', 0.25, 1, 1]], { hp: 1.1 }),
  M('peaks', 'stormwing',   'Stormwing',   6, { nature: W, arcane: X, frost: R }, [['prismatic_crystal', 0.2, 1, 1]], { speed: 0.85, hit: 0.95 }),
  M('peaks', 'elder_drake', 'Elder Shadow Drake', 9, { arcane: W, shadow: X, fire: R }, [['dragonglass', 0.3, 1, 2]], { hp: 1.3, hit: 1.2 }),
  M('peaks', 'vyraxis',     'Vyraxis the Ashen', 12, { frost: W, shadow: W, fire: X, nature: R }, [['star_sapphire', 1, 1, 2]], { boss: true }),
  // Astral Rift (after Ascension)
  M('rift', 'star_wisp',     'Star Wisp',     0,  { shadow: W, arcane: X }, [], { hp: 0.9, speed: 0.85 }),
  M('rift', 'void_stalker',  'Void Stalker',  3,  { arcane: W, fire: W, shadow: X }, [['prismatic_crystal', 0.3, 1, 2]], { hit: 1.15 }),
  M('rift', 'comet_drake',   'Comet Drake',   6,  { frost: W, fire: X, nature: R }, [['drake_scale', 0.4, 1, 2]], { hp: 1.3, hit: 1.2 }),
  M('rift', 'astral_titan',  'Astral Titan',  9,  { nature: W, arcane: R, frost: R }, [['dragonglass', 0.5, 1, 3]], { hp: 1.6, speed: 1.3, hit: 1.35 }),
  M('rift', 'the_unmaker',   'The Unmaker',   12, { nature: W, shadow: W, arcane: X, fire: R }, [['star_sapphire', 1, 2, 4]], { boss: true }),

  // Dungeon bosses (not fought in the open zone)
  M('warrens', 'd_skarn',    'Broodmother Skarn',          11, { fire: W, frost: W, shadow: R }, [], { dboss: true }),
  M('wood',    'd_arachne',  'Arachne, the Weaver',        13, { fire: W, nature: X, arcane: R }, [], { dboss: true }),
  M('crypt',   'd_colossus', 'The Bone Colossus',          15, { arcane: W, nature: W, shadow: X, fire: R }, [], { dboss: true }),
  M('tundra',  'd_isvald',   'Isvald the Frost Wyrm',      15, { fire: W, shadow: W, frost: X }, [], { dboss: true }),
  M('wastes',  'd_azmar',    'Cinderlord Azmar',           15, { frost: W, arcane: W, fire: X, nature: R }, [], { dboss: true }),
  M('fen',     'd_queen',    'The Queen of Shades',        15, { arcane: W, fire: W, shadow: X, frost: R }, [], { dboss: true }),
  M('peaks',   'd_kaldrath', 'Kaldrath the World-Burner',  14, { frost: W, nature: W, fire: X, shadow: R }, [], { dboss: true }),
  M('rift',    'd_eclipse',  'Eclipse, the Last Star',     15, { frost: W, shadow: W, arcane: X, fire: X }, [], { dboss: true }),
];

// Eggs. Gleaming eggs turn up anywhere past the first zone; dragon eggs only come from bosses.
const DRAGON_EGGS = {
  hrimgar: ['frost', 1 / 50], forge_tyrant: ['fire', 1 / 50], hollow_king: ['shadow', 1 / 50], vyraxis: ['arcane', 1 / 40], the_unmaker: ['arcane', 1 / 20],
  d_arachne: ['nature', 1 / 30], d_isvald: ['frost', 1 / 15], d_azmar: ['fire', 1 / 15], d_queen: ['shadow', 1 / 15], d_kaldrath: ['nature', 1 / 12], d_eclipse: ['arcane', 1 / 8],
};
for (const m of RAW) {
  if (m.zone !== 'warrens') m.drops.push(['gleaming_egg', m.boss || m.dboss ? 1 / 20 : 1 / 500, 1, 1]);
  else if (!m.dboss) m.drops.push(['mottled_egg', m.boss ? 0.25 : 1 / 200, 1, 1]);
  const egg = DRAGON_EGGS[m.id];
  if (egg) m.drops.push([`dragon_egg_${egg[0]}`, egg[1], 1, 1]);
}

export const MONSTERS = RAW.map(m => {
  const z = ZONE_BY_ID[m.zone], L = z.level + m.off, C = COMBAT.monster;
  const k = m.dboss ? COMBAT.dungeonBoss : m.boss ? COMBAT.boss : { hp: 1, hit: 1, xp: 1, gold: 1 };
  return {
    id: m.id, name: m.name, zone: m.zone, level: L, boss: !!m.boss, dboss: !!m.dboss, aff: m.aff,
    drops: [...m.drops.map(([item, chance, min, max]) => ({ item, chance, min, max })),
      ...(m.dboss ? [] : [{ item: z.reagent, chance: m.boss ? 1 : 0.18, min: 1, max: m.boss ? 4 : 1 }])],
    maxHp: Math.round(C.hp(L) * (m.hp || 1) * k.hp),
    maxHit: Math.round(C.hit(L) * (m.hit || 1) * k.hit),
    speedMs: Math.round(C.speed * (m.speed || 1) * 1000),
    acc: Math.round(C.acc(L)), eva: Math.round(C.eva(L)),
    xp: Math.round(C.xp(L) * (m.hp || 1) * k.xp),
    gold: Math.round(C.gold(L) * k.gold),
    color: z.color,
  };
});
export const MONSTER_BY_ID = Object.fromEntries(MONSTERS.map(m => [m.id, m]));
export const zoneMonsters = zoneId => MONSTERS.filter(m => m.zone === zoneId && !m.dboss);
export const zoneBoss = zoneId => MONSTERS.find(m => m.zone === zoneId && m.boss);

// Dungeons: waves of zone monsters, then a boss. Loot waits in a chest until the boss dies.
const D = (zone, id, name, boss, set, waves) => ({ zone, id, name, boss, set, waves });
export const DUNGEONS = [
  D('warrens', 'deep_warren',   'The Deep Warren',     'd_skarn',    'd1', ['goblin_runt', 'cave_rat', 'goblin_slinger', 'goblin_slinger', 'goblin_shaman']),
  D('wood',    'heart_of_wood', 'Heart of the Wood',   'd_arachne',  'd2', ['dire_wolf', 'giant_spider', 'giant_spider', 'thornling', 'wood_wisp', 'giant_spider']),
  D('crypt',   'bone_vault',    'The Bone Vault',      'd_colossus', 'd3', ['skeleton', 'skeleton', 'ghoul', 'wraith', 'bone_mage', 'ghoul']),
  D('tundra',  'hrimgars_hall', "Hrimgar's Hall",      'd_isvald',   'd4', ['ice_wolf', 'ice_wolf', 'yeti', 'frost_wisp', 'ice_troll', 'yeti', 'ice_troll']),
  D('wastes',  'the_crucible',  'The Crucible',        'd_azmar',    'd5', ['magma_imp', 'magma_imp', 'ash_hound', 'fire_elemental', 'obsidian_golem', 'ash_hound', 'fire_elemental', 'obsidian_golem']),
  D('fen',     'drowned_court', 'The Drowned Court',   'd_queen',    'd6', ['bog_hag', 'shade', 'shade', 'venom_hydra', 'nightstalker', 'bog_hag', 'venom_hydra', 'nightstalker', 'shade']),
  D('rift',    'star_forge',    'The Star Forge',      'd_eclipse',  'd7', ['star_wisp', 'void_stalker', 'star_wisp', 'comet_drake', 'astral_titan', 'void_stalker', 'comet_drake', 'astral_titan', 'void_stalker', 'astral_titan']),
  D('peaks',   'ashen_eyrie',   'The Ashen Eyrie',     'd_kaldrath', 'd7', ['wyvern', 'drake_whelp', 'wyvern', 'stormwing', 'elder_drake', 'drake_whelp', 'stormwing', 'elder_drake', 'wyvern', 'elder_drake']),
];
export const DUNGEON_BY_ID = Object.fromEntries(DUNGEONS.map(d => [d.id, d]));
export const zoneDungeon = zoneId => DUNGEONS.find(d => d.zone === zoneId);
