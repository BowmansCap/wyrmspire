// Skill actions.
//   level: skill level needed      time: seconds per action     xp: skill XP per completion
//   out:   items always given      rare: [item, chance] extra rolls
//   in:    items consumed (crafting skills, from stage 2)
const A = (skill, id, name, level, time, xp, out, rare = []) => ({
  id, skill, name, level, time, xp,
  out: out.map(([item, qty]) => ({ item, qty })),
  rare: rare.map(([item, chance]) => ({ item, chance })),
  in: [],
});

export const ACTIONS = [
  // ---------- Herbalism ----------
  A('herbalism', 'gather_marshleaf',     'Marshleaf',      1,  3.0, 10,  [['marshleaf', 1]]),
  A('herbalism', 'gather_cave_mushroom', 'Cave Mushroom',  3,  3.0, 13,  [['cave_mushroom', 1]]),
  A('herbalism', 'gather_wild_garlic',   'Wild Garlic',    5,  3.5, 18,  [['wild_garlic', 1]]),
  A('herbalism', 'gather_thornberry',    'Thornberry',     12, 4.0, 28,  [['thornberry', 1]], [['herb_seed', 1 / 200]]),
  A('herbalism', 'gather_whisperbloom',  'Whisperbloom',   20, 4.5, 42,  [['whisperbloom', 1]], [['herb_seed', 1 / 150]]),
  A('herbalism', 'gather_gravemoss',     'Gravemoss',      30, 5.0, 65,  [['gravemoss', 1]], [['herb_seed', 1 / 120]]),
  A('herbalism', 'gather_frostcap',      'Frostcap',       40, 5.5, 100, [['frostcap', 1]], [['herb_seed', 1 / 100]]),
  A('herbalism', 'gather_emberroot',     'Emberroot',      55, 6.0, 155, [['emberroot', 1]], [['herb_seed', 1 / 80]]),
  A('herbalism', 'gather_nightshade',    'Fen Nightshade', 70, 7.0, 245, [['nightshade', 1]], [['herb_seed', 1 / 60]]),
  A('herbalism', 'gather_dragonthistle', 'Dragonthistle',  85, 8.0, 380, [['dragonthistle', 1]], [['herb_seed', 1 / 40]]),

  // ---------- Mining ----------
  A('mining', 'mine_copper',      'Copper Vein',          1,  3.0, 10,  [['copper_ore', 1]]),
  A('mining', 'mine_mana_shard',  'Mana Shard Cluster',   3,  3.0, 13,  [['mana_shard', 1]]),
  A('mining', 'mine_rough_gem',   'Gem Pocket',           5,  3.5, 18,  [['rough_gem', 1]]),
  A('mining', 'mine_iron',        'Iron Vein',            12, 4.0, 28,  [['iron_ore', 1]], [['rough_gem', 1 / 30]]),
  A('mining', 'mine_mana_crystal','Clear Crystal Geode',  20, 4.5, 42,  [['mana_crystal', 1]]),
  A('mining', 'mine_silver',      'Silver Vein',          25, 5.0, 55,  [['silver_ore', 1]], [['star_sapphire', 1 / 500]]),
  A('mining', 'mine_frostiron',   'Frostiron Vein',       40, 5.5, 100, [['frostiron_ore', 1]], [['star_sapphire', 1 / 400]]),
  A('mining', 'mine_radiant',     'Radiant Geode',        50, 6.0, 135, [['radiant_crystal', 1]]),
  A('mining', 'mine_emberite',    'Emberite Vein',        55, 6.0, 155, [['emberite_ore', 1]], [['star_sapphire', 1 / 300]]),
  A('mining', 'mine_shadowsteel', 'Shadowsteel Vein',     70, 7.0, 245, [['shadowsteel_ore', 1]], [['star_sapphire', 1 / 250]]),
  A('mining', 'mine_prismatic',   'Prismatic Geode',      80, 7.5, 320, [['prismatic_crystal', 1]]),
  A('mining', 'mine_dragonglass', 'Dragonglass Seam',     85, 8.0, 380, [['dragonglass', 1]], [['star_sapphire', 1 / 150]]),
];

export const ACTION_BY_ID = Object.fromEntries(ACTIONS.map(a => [a.id, a]));
export const actionsForSkill = skillId => ACTIONS.filter(a => a.skill === skillId);
