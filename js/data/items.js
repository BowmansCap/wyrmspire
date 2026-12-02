// Every item in the game.
//   value: sell price in gold      color: placeholder sprite colour until the art stage
//   heal:  HP restored (healing food, used by combat from stage 3)
//   buff:  { slot: 'potion' | 'feast', charges, effects: [{ stat, value, on }] }
//          stat: time (negative = faster), xp, masteryXp, double, preserve, rare, or any combat stat (see data/gear.js)
//          on:   'all' | 'gathering' | 'crafting' | 'combat' | [skill ids]
//   tool:  { skill, tier }  gathering tool, speeds up its skill (see CONFIG.toolSpeedPerTier)
const I = (id, name, value, color, desc, extra = {}) => ({ id, name, value, color, desc, ...extra });
const buff = (slot, charges, ...effects) => ({ buff: { slot, charges, effects: effects.map(([stat, value, on]) => ({ stat, value, on })) } });

export const TIER_NAMES = ['Copper', 'Iron', 'Silver', 'Frostiron', 'Emberite', 'Shadowsteel', 'Dragonglass'];
export const TIER_ORES = ['copper_ore', 'iron_ore', 'silver_ore', 'frostiron_ore', 'emberite_ore', 'shadowsteel_ore', 'dragonglass'];
export const TIER_HIDES = ['rough_hide', 'thick_hide', 'pale_hide', 'frost_pelt', 'ember_scale', 'shadow_hide', 'drake_scale'];
export const TIER_COLORS = ['#c4703c', '#8a8a94', '#d0d8e0', '#8ac0e0', '#f0703c', '#4a3c6a', '#3cd0a0'];
export const TOOL_TYPES = [
  { key: 'sickle',  name: 'Sickle',      skill: 'herbalism' },
  { key: 'pickaxe', name: 'Pickaxe',     skill: 'mining' },
  { key: 'snare',   name: 'Snare',       skill: 'hunting' },
  { key: 'rod',     name: 'Fishing Rod', skill: 'fishing' },
];
export const RUNE_SCHOOLS = [
  { key: 'arcane', name: 'Arcane', color: '#6ac4e0' },
  { key: 'fire',   name: 'Fire',   color: '#e0603c' },
  { key: 'frost',  name: 'Frost',  color: '#9ad8f0' },
  { key: 'nature', name: 'Nature', color: '#6fae4a' },
  { key: 'shadow', name: 'Shadow', color: '#7a5ab0' },
];

// Raw food -> cooked food. [raw id, raw name, cooked name, cooking level, colour]
// Heal and value are worked out from the level below.
export const FOODS = [
  ['raw_minnow',     'Raw Minnow',        'Fried Minnow',       1,  '#9ab0c0'],
  ['raw_rabbit',     'Raw Rabbit',        'Roast Rabbit',       2,  '#c49a7a'],
  ['raw_crayfish',   'Raw Crayfish',      'Boiled Crayfish',    4,  '#c4583c'],
  ['raw_trout',      'Raw Trout',         'Grilled Trout',      6,  '#7ab08a'],
  ['raw_boar',       'Raw Boar',          'Boar Chop',          8,  '#a06a4a'],
  ['raw_pike',       'Raw Pike',          'Baked Pike',         13, '#6a9a6a'],
  ['raw_venison',    'Raw Venison',       'Venison Steak',      15, '#a0483c'],
  ['raw_ghostfish',  'Raw Ghostfish',     'Seared Ghostfish',   26, '#c0c8e0'],
  ['raw_stalker',    'Raw Stalker Meat',  'Stalker Jerky',      28, '#6a5a6a'],
  ['raw_icefin',     'Raw Icefin',        'Smoked Icefin',      41, '#8ad0f0'],
  ['raw_mammoth',    'Raw Mammoth',       'Mammoth Roast',      43, '#8a5a3c'],
  ['raw_lavaeel',    'Raw Lava Eel',      'Charred Lava Eel',   56, '#f0803c'],
  ['raw_salamander', 'Raw Salamander',    'Salamander Skewer',  58, '#e0a03c'],
  ['raw_fenray',     'Raw Fen Ray',       'Braised Fen Ray',    71, '#5a4a8a'],
  ['raw_croc',       'Raw Fen Crocodile', 'Crocodile Steak',    73, '#4a7a4a'],
  ['raw_skysalmon',  'Raw Sky Salmon',    'Glazed Sky Salmon',  86, '#f08aa0'],
  ['raw_wyvern',     'Raw Wyvern',        'Wyvern Roast',       88, '#b03c3c'],
];
export const cookedId = rawId => rawId.replace('raw_', 'cooked_');
export const foodHeal = level => 15 + level * 4;

const G = ['herbalism', 'mining', 'hunting', 'fishing'];

export const ITEMS = [
  // ---------- Herbalism ----------
  I('marshleaf',     'Marshleaf',      2,   '#6fae4a', 'A common bog herb. The base of simple potions.'),
  I('cave_mushroom', 'Cave Mushroom',  3,   '#b8a27a', 'Pale fungus from goblin tunnels.'),
  I('wild_garlic',   'Wild Garlic',    4,   '#d8d8b0', 'Sharp seasoning. Cooks love it.'),
  I('thornberry',    'Thornberry',     7,   '#b03c5a', 'Tart berries from the Whispering Wood.'),
  I('whisperbloom',  'Whisperbloom',   11,  '#9a8ae0', 'Its petals hum faintly at night.'),
  I('gravemoss',     'Gravemoss',      18,  '#5a8a70', 'Grows only on old stone and older bones.'),
  I('frostcap',      'Frostcap',       30,  '#9ad8f0', 'A mushroom that never thaws.'),
  I('emberroot',     'Emberroot',      50,  '#e0703c', 'Warm to the touch, hot on the tongue.'),
  I('nightshade',    'Fen Nightshade', 85,  '#5a3c8a', 'Deadly, unless brewed exactly right.'),
  I('dragonthistle', 'Dragonthistle',  150, '#e0c04a', 'Sprouts where dragonfire has scorched the rock.'),
  I('herb_seed',     'Strange Seed',   40,  '#8ad05a', 'A rare find. Alchemists prize these.'),

  // ---------- Mining ----------
  I('copper_ore',       'Copper Ore',           2,   '#c4703c', 'Soft, common ore.'),
  I('mana_shard',       'Mana Shard',           3,   '#6ac4e0', 'A sliver of crystallised mana. Runecrafters carve it into runes.'),
  I('rough_gem',        'Rough Gem',            6,   '#c45a8a', 'Uncut and cloudy, but it holds an enchantment.'),
  I('iron_ore',         'Iron Ore',             8,   '#8a8a94', 'Dependable ore for dependable gear.'),
  I('mana_crystal',     'Clear Mana Crystal',   14,  '#4ab0f0', 'Hums with stored power.'),
  I('silver_ore',       'Silver Ore',           20,  '#d0d8e0', 'The undead hate it.'),
  I('frostiron_ore',    'Frostiron Ore',        32,  '#8ac0e0', 'Cold enough to burn bare hands.'),
  I('radiant_crystal',  'Radiant Mana Crystal', 48,  '#f0e07a', 'Bright enough to read by.'),
  I('emberite_ore',     'Emberite Ore',         55,  '#f0703c', 'Glows from within.'),
  I('shadowsteel_ore',  'Shadowsteel Ore',      90,  '#4a3c6a', 'Drinks the light around it.'),
  I('prismatic_crystal','Prismatic Crystal',    130, '#e08af0', 'Every school of magic at once.'),
  I('dragonglass',      'Dragonglass',          160, '#3cd0a0', 'Rock fused by dragonfire.'),
  I('star_sapphire',    'Star Sapphire',        400, '#3c6af0', 'A rare, flawless gem.'),

  // ---------- Beast Hunting ----------
  I('bones',       'Bones',        3,   '#e0dcc8', 'Ground into potions and, later, fed to pets.'),
  I('bat_wing',    'Bat Wing',     5,   '#5a4a6a', 'Leathery. An alchemy reagent.'),
  I('beast_fang',  'Beast Fang',   14,  '#f0e8d0', 'Sharp reagent for stronger potions.'),
  I('rough_hide',  'Rough Hide',   4,   '#a07a5a', 'Tier 1 hide for tools and robes.'),
  I('thick_hide',  'Thick Hide',   12,  '#8a6a4a', 'Tier 2 hide.'),
  I('pale_hide',   'Pale Hide',    26,  '#c8c0b0', 'Tier 3 hide from things that live near crypts.'),
  I('frost_pelt',  'Frost Pelt',   42,  '#b0d8f0', 'Tier 4 hide. Never quite warms up.'),
  I('ember_scale', 'Ember Scale',  70,  '#e0803c', 'Tier 5 hide. Fireproof.'),
  I('shadow_hide', 'Shadow Hide',  110, '#4a3c5a', 'Tier 6 hide.'),
  I('drake_scale', 'Drake Scale',  190, '#3cb090', 'Tier 7 hide, shed by young wyverns.'),
  I('mottled_egg', 'Mottled Egg',  250, '#d0c0a0', 'Something is moving inside. Beast Taming will hatch it.'),

  // ---------- Fishing ----------
  I('fish_scales',  'Fish Scales',   6,   '#a0c8d8', 'Shimmering reagent for oils and inks.'),
  I('pearl',        'Pearl',         45,  '#f0f0f8', 'Used in fine potions and jewellery.'),
  I('speckled_egg', 'Speckled Egg',  250, '#a0c0d0', 'Fished from the shallows. Beast Taming will hatch it.'),

  // ---------- Raw and cooked food (built from FOODS) ----------
  ...FOODS.flatMap(([raw, rawName, cookedName, lvl, color]) => [
    I(raw, rawName, 2 + Math.round(lvl * 1.2), color, 'Needs cooking.'),
    I(cookedId(raw), cookedName, 4 + Math.round(lvl * 2.2), color, `Restores ${foodHeal(lvl)} HP when eaten in combat.`, { heal: foodHeal(lvl) }),
  ]),

  // ---------- Feasts (Cooking) ----------
  I('foragers_stew',    "Forager's Stew",    60,   '#8ab05a', 'A hearty pot for a long day outdoors.',
    buff('feast', 100, ['double', 0.06, 'gathering'])),
  I('hunters_roast',    "Hunter's Roast",    160,  '#b0603c', 'Keeps a tracker sharp.',
    buff('feast', 100, ['time', -0.06, ['hunting', 'fishing']])),
  I('scholars_broth',   "Scholar's Broth",   320,  '#9a8ae0', 'Clears the head at the workbench.',
    buff('feast', 100, ['xp', 0.06, 'crafting'])),
  I('frostfire_banquet','Frostfire Banquet', 900,  '#e0a0d0', 'Hot and cold in the same bite.',
    buff('feast', 100, ['xp', 0.06, 'all'], ['masteryXp', 0.10, 'all'])),
  I('dragon_feast',     'Dragon Feast',      2400, '#f0c04a', 'A meal fit for the peaks.',
    buff('feast', 100, ['time', -0.06, 'all'], ['xp', 0.08, 'all'])),

  // ---------- Potions (Alchemy) ----------
  I('gatherers_tonic', "Gatherer's Tonic", 12,  '#7ad05a', 'A bitter green pick-me-up.',
    buff('potion', 60, ['time', -0.04, 'gathering'])),
  I('sages_brew',      "Sage's Brew",      20,  '#9a7af0', 'Sharpens the mind.',
    buff('potion', 60, ['xp', 0.04, 'all'])),
  I('miners_draught',  "Miner's Draught",  45,  '#b08a5a', 'Tastes of grit. Works anyway.',
    buff('potion', 60, ['double', 0.08, ['mining']])),
  I('anglers_oil',     "Angler's Oil",     60,  '#4a90c4', 'Rub on hooks and snares.',
    buff('potion', 60, ['double', 0.08, ['fishing', 'hunting']])),
  I('haste_potion',    'Potion of Haste',  90,  '#f0e07a', 'Everything takes a little less time.',
    buff('potion', 60, ['time', -0.06, 'all'])),
  I('artisans_elixir', "Artisan's Elixir", 150, '#5ac4c0', 'Steady hands waste less.',
    buff('potion', 60, ['preserve', 0.08, 'crafting'])),
  I('sages_brew_2',    "Greater Sage's Brew", 190, '#b09af0', 'A stronger brew for a sharper mind.',
    buff('potion', 60, ['xp', 0.07, 'all'])),
  I('mastery_draught', 'Mastery Draught',  260, '#e07ab0', 'Practice sinks in faster.',
    buff('potion', 60, ['masteryXp', 0.15, 'all'])),
  I('lucky_philtre',   'Lucky Philtre',    380, '#f0c04a', 'Rare finds turn up more often.',
    buff('potion', 60, ['rare', 0.5, 'gathering'])),
  I('greater_haste',   'Greater Potion of Haste', 600, '#f0f09a', 'Time bends a little further.',
    buff('potion', 60, ['time', -0.10, 'all'])),
  I('dragons_insight', "Dragon's Insight", 1500, '#3c6af0', 'See the pattern in everything.',
    buff('potion', 60, ['xp', 0.12, 'all'])),
  I('runic_ink',       'Runic Ink',        30,  '#3c3c6a', 'Needed to carve the stronger runes.'),
  I('hatching_tonic',  'Hatching Tonic',   50,  '#f0b0c0', 'Warms an egg until it hatches. For Beast Taming.'),

  // ---------- Combat potions (Alchemy). One charge per kill. ----------
  I('wardstone_tonic', 'Wardstone Tonic',   40,   '#a0a0b0', 'Skin like slate.',
    buff('potion', 60, ['wardPct', 0.20, 'combat'])),
  I('firebrand',       'Firebrand Elixir',  70,   '#e0603c', 'Your breath smokes.',
    buff('potion', 60, ['dmg_fire', 0.15, 'combat'])),
  I('starsight',       'Starsight Draught', 110,  '#6ac4e0', 'The air fills with faint lines.',
    buff('potion', 60, ['dmg_arcane', 0.15, 'combat'])),
  I('thornblood',      'Thornblood Tonic',  140,  '#6fae4a', 'Sap in your veins.',
    buff('potion', 60, ['dmg_nature', 0.15, 'combat'])),
  I('rimeheart',       'Rimeheart Philtre', 220,  '#9ad8f0', 'Cold from the inside out.',
    buff('potion', 60, ['dmg_frost', 0.15, 'combat'])),
  I('vitality_elixir', 'Elixir of Vitality',260,  '#e04a6a', 'You feel twice your size.',
    buff('potion', 60, ['hpPct', 0.15, 'combat'])),
  I('nightveil',       'Nightveil Draught', 420,  '#9a6ad0', 'Shadows lean towards you.',
    buff('potion', 60, ['dmg_shadow', 0.15, 'combat'])),
  I('seers_draught',   "Seer's Draught",    700,  '#f0e07a', 'You see the weak point before you look.',
    buff('potion', 60, ['crit', 0.08, 'combat'])),
  I('dragonbane',      'Dragonbane Elixir', 1600, '#3cd0a0', 'Every spell lands harder.',
    buff('potion', 60, ['allDmg', 0.15, 'combat'])),
  I('astral_elixir',   'Astral Elixir',     3200, '#b0a0ff', 'Starlight in a bottle.',
    buff('potion', 60, ['allDmg', 0.20, 'combat'], ['crit', 0.05, 'combat'])),

  // ---------- Monster drops ----------
  I('essence_t1', 'Faint Essence',  5,   '#c4703c', 'Tier 1 essence from the Goblin Warrens. Enchanting binds it into gear.'),
  I('essence_t2', 'Wild Essence',   12,  '#6fae4a', 'Tier 2 essence from the Whispering Wood.'),
  I('essence_t3', 'Grave Essence',  26,  '#a0a0c0', 'Tier 3 essence from the Sunken Crypt.'),
  I('essence_t4', 'Frost Essence',  45,  '#8ac0e0', 'Tier 4 essence from the Frostfang Tundra.'),
  I('essence_t5', 'Ember Essence',  75,  '#f0703c', 'Tier 5 essence from the Emberforge Wastes.'),
  I('essence_t6', 'Shadow Essence', 120, '#7a5ab0', 'Tier 6 essence from the Shadowfen.'),
  I('essence_t7', 'Dragon Essence', 200, '#3cd0a0', 'Tier 7 essence from the Dragon Peaks.'),
  I('goblin_tooth', 'Goblin Tooth', 4,   '#d8d0a0', 'Alchemy reagent from the Goblin Warrens.'),
  I('spider_silk',  'Spider Silk',  10,  '#e8e8f0', 'Alchemy reagent from the Whispering Wood.'),
  I('grave_dust',   'Grave Dust',   22,  '#9a9a8a', 'Alchemy reagent from the Sunken Crypt.'),
  I('yeti_fur',     'Yeti Fur',     40,  '#e0f0f8', 'Alchemy reagent from the Frostfang Tundra.'),
  I('magma_core',   'Magma Core',   65,  '#f0503c', 'Alchemy reagent from the Emberforge Wastes.'),
  I('hag_eye',      "Hag's Eye",    100, '#b0d05a', 'Alchemy reagent from the Shadowfen.'),
  I('drake_claw',   'Drake Claw',   170, '#c44a4a', 'Alchemy reagent from the Dragon Peaks.'),

  I('astral_dust',  'Astral Dust',  320, '#b0a0ff', 'Alchemy reagent from the Astral Rift.'),

  // ---------- Beast Taming ----------
  I('gleaming_egg', 'Gleaming Egg', 1500, '#f0e0a0', 'Warm and faintly bright. Something clever is inside.'),
  ...RUNE_SCHOOLS.map(s => I(`dragon_egg_${s.key}`, `${s.name} Dragon Egg`, 20000, s.color, `A dragon egg, humming with ${s.name} magic. Taken from a boss.`)),
  I('beast_biscuit', 'Beast Biscuit', 15,  '#c49a6a', 'A treat. Feed it to a pet for 150 pet XP.'),
  I('hearty_treat',  'Hearty Treat',  90,  '#b0704a', 'A treat. Feed it to a pet for 1,200 pet XP.'),
  I('royal_treat',   'Royal Treat',   500, '#f0c04a', 'A treat. Feed it to a pet for 8,000 pet XP.'),

  // ---------- Enchanting ----------
  I('cut_gem', 'Cut Gem', 16, '#e07ab0', 'Faceted and ready to hold an enchantment.'),
  ...TOOL_TYPES.flatMap(t => TIER_NAMES.map((tn, i) =>
    I(`${t.key}_t${i + 1}`, `${tn} ${t.name}`, Math.round(30 * Math.pow(2.3, i)), TIER_COLORS[i],
      `Tier ${i + 1} tool. Equip it on the Loadout screen.`, { tool: { skill: t.skill, tier: i + 1 } }))),

  // ---------- Runes (Runecrafting) ----------
  ...RUNE_SCHOOLS.map(s => I(`${s.key}_rune`, `${s.name} Rune`, 3, s.color, `Spent to cast ${s.name} spells.`)),
  I('binding_rune', 'Binding Rune', 25,  '#c0c0d0', 'A utility rune for stronger spells and enchantments.'),
  I('chaos_rune',   'Chaos Rune',   90,  '#e04a8a', 'A volatile utility rune.'),
  I('wyrm_rune',    'Wyrm Rune',    300, '#3cd0a0', 'The highest utility rune, etched in dragonglass.'),
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
export const GATHERING_SKILLS = G;
