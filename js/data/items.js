// Every item in the game. `value` is the sell price in gold.
// `color` is the placeholder sprite colour until the art stage.
const I = (id, name, value, color, desc) => ({ id, name, value, color, desc });

export const ITEMS = [
  // Herbalism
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
  I('herb_seed',     'Strange Seed',   40,  '#8ad05a', 'A rare find. Tamers and alchemists both want these.'),

  // Mining
  I('copper_ore',      'Copper Ore',          2,   '#c4703c', 'Soft, common ore.'),
  I('mana_shard',      'Mana Shard',          3,   '#6ac4e0', 'A sliver of crystallised mana.'),
  I('rough_gem',       'Rough Gem',           6,   '#c45a8a', 'Uncut and cloudy, but it holds an enchantment.'),
  I('iron_ore',        'Iron Ore',            8,   '#8a8a94', 'Dependable ore for dependable gear.'),
  I('mana_crystal',    'Clear Mana Crystal',  14,  '#4ab0f0', 'Hums with stored power.'),
  I('silver_ore',      'Silver Ore',          20,  '#d0d8e0', 'The undead hate it.'),
  I('frostiron_ore',   'Frostiron Ore',       32,  '#8ac0e0', 'Cold enough to burn bare hands.'),
  I('radiant_crystal', 'Radiant Mana Crystal',48,  '#f0e07a', 'Bright enough to read by.'),
  I('emberite_ore',    'Emberite Ore',        55,  '#f0703c', 'Glows from within.'),
  I('shadowsteel_ore', 'Shadowsteel Ore',     90,  '#4a3c6a', 'Drinks the light around it.'),
  I('prismatic_crystal','Prismatic Crystal',  130, '#e08af0', 'Every school of magic at once.'),
  I('dragonglass',     'Dragonglass',         160, '#3cd0a0', 'Rock fused by dragonfire.'),
  I('star_sapphire',   'Star Sapphire',       400, '#3c6af0', 'A rare, flawless gem.'),
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
