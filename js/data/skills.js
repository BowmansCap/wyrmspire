// The 10 skills. `stage` is the build stage that makes the skill playable;
// skills from later stages show as locked until then.
export const SKILLS = [
  { id: 'herbalism',    name: 'Herbalism',     group: 'Gathering', color: '#6fae4a', glyph: 'H', stage: 1, blurb: 'Gather herbs, fungi and roots.' },
  { id: 'mining',       name: 'Mining',        group: 'Gathering', color: '#b08a5a', glyph: 'M', stage: 1, blurb: 'Dig ore, gems and mana crystals.' },
  { id: 'hunting',      name: 'Beast Hunting', group: 'Gathering', color: '#c46a3c', glyph: 'B', stage: 2, blurb: 'Track beasts for hides, meat and eggs.' },
  { id: 'fishing',      name: 'Fishing',       group: 'Gathering', color: '#4a90c4', glyph: 'F', stage: 2, blurb: 'Fish rivers, lakes and stranger waters.' },
  { id: 'alchemy',      name: 'Alchemy',       group: 'Crafting',  color: '#b05ac4', glyph: 'A', stage: 2, blurb: 'Brew potions and tonics.' },
  { id: 'enchanting',   name: 'Enchanting',    group: 'Crafting',  color: '#5ac4c0', glyph: 'E', stage: 2, blurb: 'Craft and enchant gear and tools.' },
  { id: 'runecrafting', name: 'Runecrafting',  group: 'Crafting',  color: '#7a6ae0', glyph: 'R', stage: 2, blurb: 'Carve runes that power your spells.' },
  { id: 'cooking',      name: 'Cooking',       group: 'Crafting',  color: '#e0a03c', glyph: 'C', stage: 2, blurb: 'Cook food, feasts and pet treats.' },
  { id: 'spellcasting', name: 'Spellcasting',  group: 'Combat',    color: '#e04a4a', glyph: 'S', stage: 3, blurb: 'Battle monsters with five schools of magic.' },
  { id: 'taming',       name: 'Beast Taming',  group: 'Companion', color: '#e07ab0', glyph: 'T', stage: 4, blurb: 'Hatch, raise and evolve pets.' },
];

export const CURRENT_STAGE = 4;
export const SKILL_BY_ID = Object.fromEntries(SKILLS.map(s => [s.id, s]));
export const isSkillLive = s => s.stage <= CURRENT_STAGE;
