// Skill actions.
//   level: skill level needed      time: seconds per action     xp: skill XP per completion
//   out:   [item, qty] always given
//   rare:  [item, chance] extra rolls (chances under 5% count as "rare finds" for luck bonuses)
//   in:    [item, qty] consumed per action (crafting)
//   cat:   heading the action is listed under
//   gear:  id of a gear base (data/gear.js); the action makes one piece with rolled rarity and affixes
import { GEAR_BASES, CRAFT_COST, CRAFT_LEVELS } from './gear.js';
import { FOODS, cookedId, TIER_NAMES, TIER_ORES, TIER_HIDES, TOOL_TYPES, RUNE_SCHOOLS } from './items.js';

const pairs = (list, key) => (list || []).map(([item, v]) => ({ item, [key]: v }));
const A = (skill, id, name, level, time, xp, out, rare, inp, cat = '') => ({
  id, skill, name, level, time, xp, cat,
  out: pairs(out, 'qty'), rare: pairs(rare, 'chance'), in: pairs(inp, 'qty'),
});

// XP per second by level. Gathering is the baseline; crafting pays about double
// because its inputs took time to gather. Change these two lines to shift the whole curve.
export const gatherRate = level => 3.3 + 0.2 * level;
export const craftRate = level => 6 + 0.4 * level;
const cx = (level, time, mult = 1) => Math.round(craftRate(level) * time * mult);

const herbalism = [
  A('herbalism', 'gather_marshleaf',     'Marshleaf',      1,  3.0, 10,  [['marshleaf', 1]]),
  A('herbalism', 'gather_cave_mushroom', 'Cave Mushroom',  3,  3.0, 12,  [['cave_mushroom', 1]]),
  A('herbalism', 'gather_wild_garlic',   'Wild Garlic',    5,  3.5, 15,  [['wild_garlic', 1]]),
  A('herbalism', 'gather_thornberry',    'Thornberry',     12, 4.0, 23,  [['thornberry', 1]],    [['herb_seed', 1 / 200]]),
  A('herbalism', 'gather_whisperbloom',  'Whisperbloom',   20, 4.5, 33,  [['whisperbloom', 1]],  [['herb_seed', 1 / 150]]),
  A('herbalism', 'gather_gravemoss',     'Gravemoss',      30, 5.0, 46,  [['gravemoss', 1]],     [['herb_seed', 1 / 120]]),
  A('herbalism', 'gather_frostcap',      'Frostcap',       40, 5.5, 62,  [['frostcap', 1]],      [['herb_seed', 1 / 100]]),
  A('herbalism', 'gather_emberroot',     'Emberroot',      55, 6.0, 86,  [['emberroot', 1]],     [['herb_seed', 1 / 80]]),
  A('herbalism', 'gather_nightshade',    'Fen Nightshade', 70, 7.0, 121, [['nightshade', 1]],    [['herb_seed', 1 / 60]]),
  A('herbalism', 'gather_dragonthistle', 'Dragonthistle',  85, 8.0, 162, [['dragonthistle', 1]], [['herb_seed', 1 / 40]]),
];

const mining = [
  A('mining', 'mine_copper',       'Copper Vein',         1,  3.0, 10,  [['copper_ore', 1]]),
  A('mining', 'mine_mana_shard',   'Mana Shard Cluster',  3,  3.0, 12,  [['mana_shard', 1]]),
  A('mining', 'mine_rough_gem',    'Gem Pocket',          5,  3.5, 15,  [['rough_gem', 1]]),
  A('mining', 'mine_iron',         'Iron Vein',           12, 4.0, 23,  [['iron_ore', 1]],        [['rough_gem', 1 / 30]]),
  A('mining', 'mine_mana_crystal', 'Clear Crystal Geode', 20, 4.5, 33,  [['mana_crystal', 1]]),
  A('mining', 'mine_silver',       'Silver Vein',         25, 5.0, 42,  [['silver_ore', 1]],      [['star_sapphire', 1 / 500]]),
  A('mining', 'mine_frostiron',    'Frostiron Vein',      40, 5.5, 62,  [['frostiron_ore', 1]],   [['star_sapphire', 1 / 400]]),
  A('mining', 'mine_radiant',      'Radiant Geode',       50, 6.0, 80,  [['radiant_crystal', 1]]),
  A('mining', 'mine_emberite',     'Emberite Vein',       55, 6.0, 86,  [['emberite_ore', 1]],    [['star_sapphire', 1 / 300]]),
  A('mining', 'mine_shadowsteel',  'Shadowsteel Vein',    70, 7.0, 121, [['shadowsteel_ore', 1]], [['star_sapphire', 1 / 250]]),
  A('mining', 'mine_prismatic',    'Prismatic Geode',     80, 7.5, 145, [['prismatic_crystal', 1]]),
  A('mining', 'mine_dragonglass',  'Dragonglass Seam',    85, 8.0, 162, [['dragonglass', 1]],     [['star_sapphire', 1 / 150]]),
];

const hunting = [
  A('hunting', 'hunt_rabbit',     'Marsh Rabbit',    1,  3.0, 10,  [['raw_rabbit', 1]],     [['rough_hide', 0.4], ['bones', 0.25]]),
  A('hunting', 'hunt_bat',        'Cave Bat',        3,  3.0, 12,  [['bat_wing', 1]],       [['bones', 0.3]]),
  A('hunting', 'hunt_boar',       'Wild Boar',       5,  3.5, 15,  [['raw_boar', 1]],       [['rough_hide', 0.6], ['bones', 0.3]]),
  A('hunting', 'hunt_stag',       'Forest Stag',     12, 4.0, 23,  [['raw_venison', 1]],    [['thick_hide', 0.5], ['bones', 0.3], ['mottled_egg', 1 / 250]]),
  A('hunting', 'hunt_wolf',       'Dire Wolf',       20, 4.5, 33,  [['beast_fang', 1]],     [['thick_hide', 0.4], ['bones', 0.4]]),
  A('hunting', 'hunt_stalker',    'Barrow Stalker',  25, 5.0, 42,  [['raw_stalker', 1]],    [['pale_hide', 0.5], ['bones', 0.4]]),
  A('hunting', 'hunt_mammoth',    'Tundra Mammoth',  40, 5.5, 62,  [['raw_mammoth', 1]],    [['frost_pelt', 0.5], ['bones', 0.5], ['mottled_egg', 1 / 200]]),
  A('hunting', 'hunt_salamander', 'Ash Salamander',  55, 6.0, 86,  [['raw_salamander', 1]], [['ember_scale', 0.5], ['beast_fang', 0.2]]),
  A('hunting', 'hunt_croc',       'Fen Crocodile',   70, 7.0, 121, [['raw_croc', 1]],       [['shadow_hide', 0.5], ['beast_fang', 0.3]]),
  A('hunting', 'hunt_wyvern',     'Peak Wyvernling', 85, 8.0, 162, [['raw_wyvern', 1]],     [['drake_scale', 0.5], ['mottled_egg', 1 / 120]]),
];

const fishing = [
  A('fishing', 'fish_minnow',    'Marsh Minnow',   1,  3.0, 10,  [['raw_minnow', 1]],    [['fish_scales', 0.15]]),
  A('fishing', 'fish_crayfish',  'Cave Crayfish',  3,  3.0, 12,  [['raw_crayfish', 1]]),
  A('fishing', 'fish_trout',     'Brook Trout',    5,  3.5, 15,  [['raw_trout', 1]],     [['fish_scales', 0.25]]),
  A('fishing', 'fish_pike',      'Wood Pike',      12, 4.0, 23,  [['raw_pike', 1]],      [['fish_scales', 0.3], ['speckled_egg', 1 / 300]]),
  A('fishing', 'fish_oyster',    'Pearl Oysters',  20, 4.5, 33,  [['fish_scales', 1]],   [['pearl', 0.2]]),
  A('fishing', 'fish_ghostfish', 'Ghostfish',      25, 5.0, 42,  [['raw_ghostfish', 1]], [['pearl', 0.03]]),
  A('fishing', 'fish_icefin',    'Icefin',         40, 5.5, 62,  [['raw_icefin', 1]],    [['fish_scales', 0.4], ['speckled_egg', 1 / 220]]),
  A('fishing', 'fish_lavaeel',   'Lava Eel',       55, 6.0, 86,  [['raw_lavaeel', 1]],   [['pearl', 0.05]]),
  A('fishing', 'fish_fenray',    'Fen Ray',        70, 7.0, 121, [['raw_fenray', 1]],    [['fish_scales', 0.5], ['pearl', 0.06]]),
  A('fishing', 'fish_skysalmon', 'Sky Salmon',     85, 8.0, 162, [['raw_skysalmon', 1]], [['pearl', 0.08], ['speckled_egg', 1 / 130]]),
];

// ---------- Cooking ----------
const cookTime = level => 3 + level / 30;
const cooking = [
  ...FOODS.map(([raw, , cookedName, lvl]) =>
    A('cooking', `cook_${raw.slice(4)}`, cookedName, lvl, +cookTime(lvl).toFixed(1), cx(lvl, cookTime(lvl)), [[cookedId(raw), 1]], [], [[raw, 1]], 'Food')),
  A('cooking', 'cook_foragers_stew',  "Forager's Stew",    10, 6.0,  cx(10, 6, 2.5),  [['foragers_stew', 1]],     [], [['cooked_rabbit', 2], ['wild_garlic', 2], ['cave_mushroom', 2]], 'Feasts'),
  A('cooking', 'cook_hunters_roast',  "Hunter's Roast",    24, 7.0,  cx(24, 7, 2.5),  [['hunters_roast', 1]],     [], [['cooked_venison', 2], ['thornberry', 2], ['wild_garlic', 2]], 'Feasts'),
  A('cooking', 'cook_scholars_broth', "Scholar's Broth",   36, 8.0,  cx(36, 8, 2.5),  [['scholars_broth', 1]],    [], [['cooked_ghostfish', 2], ['gravemoss', 2]], 'Feasts'),
  A('cooking', 'cook_frostfire',      'Frostfire Banquet', 60, 9.0,  cx(60, 9, 2.5),  [['frostfire_banquet', 1]], [], [['cooked_lavaeel', 2], ['cooked_mammoth', 2], ['emberroot', 2]], 'Feasts'),
  A('cooking', 'cook_beast_biscuit', 'Beast Biscuit', 6,  4.0, cx(6, 4, 1.5),  [['beast_biscuit', 1]], [], [['cooked_rabbit', 1], ['bones', 2]], 'Pet treats'),
  A('cooking', 'cook_hearty_treat',  'Hearty Treat',  32, 6.0, cx(32, 6, 1.5), [['hearty_treat', 1]],  [], [['cooked_stalker', 1], ['bones', 3], ['beast_fang', 1]], 'Pet treats'),
  A('cooking', 'cook_royal_treat',   'Royal Treat',   74, 8.0, cx(74, 8, 1.5), [['royal_treat', 1]],   [], [['cooked_croc', 2], ['beast_fang', 2], ['pearl', 1]], 'Pet treats'),
  A('cooking', 'cook_dragon_feast',   'Dragon Feast',      90, 10.0, cx(90, 10, 2.5), [['dragon_feast', 1]],      [], [['cooked_wyvern', 2], ['cooked_skysalmon', 2], ['dragonthistle', 2]], 'Feasts'),
];

// ---------- Alchemy ----------
const P = (id, item, name, level, time, inp, qty = 1, cat = 'Potions') =>
  A('alchemy', id, name, level, time, cx(level, time, 1.5), [[item, qty]], [], inp, cat);
const alchemy = [
  P('brew_gatherers_tonic', 'gatherers_tonic', "Gatherer's Tonic",        1,  4.0, [['marshleaf', 3]]),
  P('brew_sages_brew',      'sages_brew',      "Sage's Brew",             5,  4.0, [['cave_mushroom', 2], ['wild_garlic', 1]]),
  P('brew_miners_draught',  'miners_draught',  "Miner's Draught",         15, 5.0, [['thornberry', 2], ['bat_wing', 1]]),
  P('brew_hatching_tonic',  'hatching_tonic',  'Hatching Tonic',          18, 5.0, [['marshleaf', 4], ['bones', 2]], 1, 'Reagents'),
  P('brew_anglers_oil',     'anglers_oil',     "Angler's Oil",            20, 5.0, [['whisperbloom', 1], ['fish_scales', 2]]),
  P('brew_haste',           'haste_potion',    'Potion of Haste',         28, 6.0, [['whisperbloom', 2], ['beast_fang', 1]]),
  P('brew_runic_ink',       'runic_ink',       'Runic Ink',               30, 5.0, [['gravemoss', 1], ['fish_scales', 1]], 2, 'Reagents'),
  P('brew_artisans',        'artisans_elixir', "Artisan's Elixir",        35, 6.0, [['gravemoss', 2], ['pearl', 1]]),
  P('brew_sages_brew_2',    'sages_brew_2',    "Greater Sage's Brew",     45, 7.0, [['frostcap', 2], ['fish_scales', 2]]),
  P('brew_mastery',         'mastery_draught', 'Mastery Draught',         50, 7.0, [['frostcap', 2], ['herb_seed', 1]]),
  P('brew_lucky',           'lucky_philtre',   'Lucky Philtre',           60, 8.0, [['emberroot', 2], ['pearl', 1]]),
  P('brew_greater_haste',   'greater_haste',   'Greater Potion of Haste', 75, 9.0, [['nightshade', 2], ['beast_fang', 2]]),
  P('brew_wardstone',       'wardstone_tonic', 'Wardstone Tonic',         8,  4.5, [['goblin_tooth', 2], ['bones', 2]], 1, 'Battle potions'),
  P('brew_firebrand',       'firebrand',       'Firebrand Elixir',        16, 5.0, [['spider_silk', 1], ['thornberry', 2]], 1, 'Battle potions'),
  P('brew_starsight',       'starsight',       'Starsight Draught',       26, 5.5, [['grave_dust', 1], ['whisperbloom', 2]], 1, 'Battle potions'),
  P('brew_thornblood',      'thornblood',      'Thornblood Tonic',        32, 6.0, [['spider_silk', 2], ['gravemoss', 2]], 1, 'Battle potions'),
  P('brew_rimeheart',       'rimeheart',       'Rimeheart Philtre',       42, 6.5, [['yeti_fur', 1], ['frostcap', 2]], 1, 'Battle potions'),
  P('brew_vitality',        'vitality_elixir', 'Elixir of Vitality',      48, 7.0, [['yeti_fur', 2], ['gravemoss', 2]], 1, 'Battle potions'),
  P('brew_nightveil',       'nightveil',       'Nightveil Draught',       58, 7.5, [['magma_core', 1], ['emberroot', 2]], 1, 'Battle potions'),
  P('brew_seers',           'seers_draught',   "Seer's Draught",          72, 8.5, [['hag_eye', 1], ['nightshade', 2]], 1, 'Battle potions'),
  P('brew_dragonbane',      'dragonbane',      'Dragonbane Elixir',       88, 10.0, [['drake_claw', 1], ['dragonthistle', 2]], 1, 'Battle potions'),
  P('brew_astral',          'astral_elixir',   'Astral Elixir',           95, 10.0, [['astral_dust', 1], ['dragonthistle', 2]], 1, 'Battle potions'),
  P('brew_dragons_insight', 'dragons_insight', "Dragon's Insight",        90, 10.0, [['dragonthistle', 2], ['star_sapphire', 1]]),
];

// ---------- Runecrafting ----------
// Each school's rune can be carved from four grades of crystal; better crystal gives more runes.
const RUNE_GRADES = [
  { crystal: 'mana_shard',        label: 'Shard',     base: 1,  step: [0, 2, 5, 8, 12], time: 2.5, qty: 8 },
  { crystal: 'mana_crystal',      label: 'Clear',     base: 20, step: [0, 2, 4, 6, 8],  time: 3.5, qty: 20 },
  { crystal: 'radiant_crystal',   label: 'Radiant',   base: 50, step: [0, 2, 4, 6, 8],  time: 5.0, qty: 70, ink: 1 },
  { crystal: 'prismatic_crystal', label: 'Prismatic', base: 80, step: [0, 2, 4, 6, 8],  time: 7.0, qty: 180, ink: 2 },
];
const runecrafting = [
  ...RUNE_GRADES.flatMap(g => RUNE_SCHOOLS.map((s, i) => {
    const lvl = g.base + g.step[i];
    return A('runecrafting', `rune_${s.key}_${g.label.toLowerCase()}`, `${s.name} Rune (${g.label})`, lvl, g.time, cx(lvl, g.time),
      [[`${s.key}_rune`, g.qty]], [], [[g.crystal, 1], ...(g.ink ? [['runic_ink', g.ink]] : [])], `${g.label} runes`);
  })),
  A('runecrafting', 'rune_binding', 'Binding Rune', 25, 5.0, cx(25, 5, 1.5), [['binding_rune', 10]], [], [['mana_crystal', 1], ['rough_gem', 1]], 'Utility runes'),
  A('runecrafting', 'rune_chaos',   'Chaos Rune',   60, 7.0, cx(60, 7, 1.5), [['chaos_rune', 12]],   [], [['radiant_crystal', 1], ['runic_ink', 1], ['cut_gem', 1]], 'Utility runes'),
  A('runecrafting', 'rune_wyrm',    'Wyrm Rune',    85, 9.0, cx(85, 9, 1.5), [['wyrm_rune', 12]],    [], [['prismatic_crystal', 1], ['dragonglass', 1], ['runic_ink', 2]], 'Utility runes'),
];

// ---------- Enchanting ----------
// Gathering tools for now. Staves, robes and jewellery arrive with combat (stage 3).
const TOOL_LEVELS = [1, 10, 22, 38, 52, 68, 84];
const TOOL_ORE = [6, 8, 10, 12, 14, 16, 20];
const enchanting = [
  A('enchanting', 'cut_gem', 'Cut Gem', 5, 3.5, cx(5, 3.5), [['cut_gem', 1]], [], [['rough_gem', 2]], 'Gems'),
  ...TIER_NAMES.flatMap((tn, i) => TOOL_TYPES.map((t, j) => {
    const lvl = TOOL_LEVELS[i] + j, time = 6 + i;
    return A('enchanting', `craft_${t.key}_t${i + 1}`, `${tn} ${t.name}`, lvl, time, cx(lvl, time, 6),
      [[`${t.key}_t${i + 1}`, 1]], [], [[TIER_ORES[i], TOOL_ORE[i]], [TIER_HIDES[i], TOOL_ORE[i] / 2]], `${tn} tools`);
  })),
];

// Staves, robes and jewellery: one recipe per crafted set piece.
const SLOT_OFFSET = { staff: 1, tome: 2, hat: 3, robe: 4, gloves: 5, boots: 6, amulet: 7, ring: 8 };
const gearCraft = GEAR_BASES.filter(g => g.set && !g.dungeon).map(g => {
  const i = g.tier - 1, lvl = Math.min(99, CRAFT_LEVELS[i] + SLOT_OFFSET[g.slot]), time = 6 + i;
  const swap = { ore: TIER_ORES[i], hide: TIER_HIDES[i], essence: `essence_t${g.tier}` };
  const inp = Object.entries(CRAFT_COST[g.slot]).map(([k, n]) => [swap[k] || k, Math.ceil(n * (1 + 0.25 * i))]);
  return { ...A('enchanting', `craft_${g.id}`, g.name, lvl, time, cx(lvl, time, 6), [], [], inp, `${TIER_NAMES[i]} tier gear`), gear: g.id };
});
enchanting.push(...gearCraft);

export const ACTIONS = [...herbalism, ...mining, ...hunting, ...fishing, ...alchemy, ...enchanting, ...runecrafting, ...cooking];

export const ACTION_BY_ID = Object.fromEntries(ACTIONS.map(a => [a.id, a]));
export const actionsForSkill = skillId => ACTIONS.filter(a => a.skill === skillId);
