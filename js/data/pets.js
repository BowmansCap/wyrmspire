// Beast Taming data: eggs, pet families, evolution paths and tuning.
// A pet's form is a key: 'base' -> 'a' or 'b' (at level 20) -> 'a1' / 'a2' or 'b1' / 'b2' (at level 45).
// Effects use the same shape as everywhere else: { stat, value, on? }.
//   no `on`  : a combat stat (see data/gear.js), active while the pet is your companion
//   with `on`: a skilling bonus, same rules as potions ('all' | 'gathering' | 'crafting' | [skill ids])
const E = (stat, value, on) => (on ? { stat, value, on } : { stat, value });

export const PETS = {
  maxLevel: 60,
  xpScale: 0.5,               // pet XP curve = skill XP curve x this
  evolveLevels: [20, 45],
  attackMs: 3000,
  damage: L => 3 + 0.8 * L + 0.03 * L * L,
  formDamage: [1, 1.3, 1.7],  // base, second form, final form
  dragonDamage: 1.5,          // dragons hit harder, and with their element
  killXpShare: 0.5,           // pet XP per kill = monster XP x this
  dutySpeed: 0.2,             // a pet on gather duty works at this share of your speed
  dutySkillXp: 0.25,          // and earns this share of the skill XP
  dutyPetXp: 0.5,             // pet XP per duty action = action XP x this
  tamingXpShare: 0.2,         // Taming XP = this share of all pet XP earned
  stable: tamingLevel => 4 + Math.floor(tamingLevel / 10),
  tonicMs: 5 * 60000,         // one Hatching Tonic takes this much off an egg's timer
  bondedShare: 0.25,          // Bonded talent: share of Spell Power added to pet attacks
  baseIncubators: 1,
  baseDutySlots: 2,
  evolveCost: [
    [['essence_t2', 15], ['hatching_tonic', 3]],
    [['essence_t5', 30], ['hatching_tonic', 10]],
  ],
  dragonEvolveCost: [
    [['essence_t5', 25], ['hatching_tonic', 10]],
    [['essence_t7', 40], ['hatching_tonic', 25]],
  ],
};

// Eggs: Taming level to hatch, minutes in the incubator, Taming XP, and what can come out.
export const EGGS = {
  mottled_egg:  { level: 1,  minutes: 10,  xp: 60,   families: ['boar', 'wolf', 'serpent'] },
  speckled_egg: { level: 5,  minutes: 20,  xp: 120,  families: ['slime', 'serpent', 'owl'] },
  gleaming_egg: { level: 20, minutes: 60,  xp: 500,  families: ['owl', 'sprite', 'golem'] },
  dragon_egg_fire:   { level: 50, minutes: 480, xp: 5000, families: ['dragon'], element: 'fire' },
  dragon_egg_frost:  { level: 50, minutes: 480, xp: 5000, families: ['dragon'], element: 'frost' },
  dragon_egg_arcane: { level: 50, minutes: 480, xp: 5000, families: ['dragon'], element: 'arcane' },
  dragon_egg_nature: { level: 50, minutes: 480, xp: 5000, families: ['dragon'], element: 'nature' },
  dragon_egg_shadow: { level: 50, minutes: 480, xp: 5000, families: ['dragon'], element: 'shadow' },
};

// Treats (made by Cooking): pet XP when fed to a pet.
export const TREATS = { beast_biscuit: 150, hearty_treat: 1200, royal_treat: 8000 };

const F = (name, text, effects) => ({ name, text, effects });
export const FAMILIES = {
  wolf: { name: 'Wolf', color: '#9aa0b0', forms: {
    base: F('Wolf Pup', 'A keen nose for weak points.', [E('crit', 0.03)]),
    a:  F('Frostfang', 'Its bite leaves frost.', [E('dmg_frost', 0.10), E('crit', 0.03)]),
    a1: F('Fenrir', 'Winter given teeth.', [E('dmg_frost', 0.18), E('crit', 0.06)]),
    a2: F('Winter Stalker', 'Hunts the biggest thing in the room.', [E('dmg_frost', 0.12), E('bossDmg', 0.12)]),
    b:  F('Packleader', 'Other pets work harder around it.', [E('dutySpeed', 0.15)]),
    b1: F('Alpha', 'The whole stable follows its lead.', [E('dutySpeed', 0.30)]),
    b2: F('Warg', 'Half foreman, half war-beast.', [E('allDmg', 0.08), E('dutySpeed', 0.10)]),
  } },
  owl: { name: 'Owl', color: '#c4a070', forms: {
    base: F('Owlet', 'Watches everything you do.', [E('xpAll', 0.03)]),
    a:  F('Sage Owl', 'You learn faster with it on your shoulder.', [E('xpAll', 0.06)]),
    a1: F('Archivist', 'Remembers what you forget.', [E('xpAll', 0.10)]),
    a2: F('Stargazer', 'Reads the sky for you.', [E('xpAll', 0.06), E('dmg_arcane', 0.12)]),
    b:  F('Night Hunter', 'Finds what monsters drop in the dark.', [E('loot', 0.05)]),
    b1: F('Hoarder', 'Nothing shiny escapes it.', [E('loot', 0.10), E('gold', 0.15)]),
    b2: F('Omen', 'Bad luck for whatever you are fighting.', [E('loot', 0.06), E('crit', 0.05)]),
  } },
  slime: { name: 'Slime', color: '#7ad0a0', forms: {
    base: F('Slimelet', 'Soaks up a little of every hit.', [E('hpPct', 0.04)]),
    a:  F('Ooze Guardian', 'Wraps around you when things get rough.', [E('hpPct', 0.08), E('wardPct', 0.08)]),
    a1: F('Bulwark Ooze', 'A wall that follows you about.', [E('hpPct', 0.15), E('wardPct', 0.15)]),
    a2: F('Mending Jelly', 'Seals your wounds as you fight.', [E('hpPct', 0.10), E('lifesteal', 0.02)]),
    b:  F('Alchemical Slime', 'Eats your spills and gives them back.', [E('preserve', 0.05, 'crafting')]),
    b1: F("Philosopher's Jelly", 'Wastes nothing.', [E('preserve', 0.10, 'crafting')]),
    b2: F('Catalyst', 'Everything at the workbench goes quicker.', [E('time', -0.10, 'crafting')]),
  } },
  boar: { name: 'Boar', color: '#a06a4a', forms: {
    base: F('Piglet', 'Roots about and helps you forage.', [E('time', -0.03, 'gathering')]),
    a:  F('Truffle Boar', 'Sniffs out the good herbs.', [E('double', 0.10, ['herbalism'])]),
    a1: F('Golden Truffler', 'Finds rare things other noses miss.', [E('double', 0.20, ['herbalism']), E('rare', 0.5, 'gathering')]),
    a2: F('Root-Tusk', 'Clears the way wherever you gather.', [E('time', -0.08, 'gathering')]),
    b:  F('War Boar', 'Stands between you and trouble.', [E('wardPct', 0.10)]),
    b1: F('Ironhide', 'Nothing gets through that hide.', [E('wardPct', 0.20)]),
    b2: F('Rampager', 'Its charge sets your pace.', [E('allDmg', 0.08), E('haste', 0.05)]),
  } },
  serpent: { name: 'Serpent', color: '#6ab06a', forms: {
    base: F('Hatchling Snake', 'A drop of venom in every spell.', [E('dmg_nature', 0.04)]),
    a:  F('Viper', 'Patient, then very fast.', [E('dmg_nature', 0.10)]),
    a1: F('Basilisk', 'Its stare finds the soft places.', [E('dmg_nature', 0.18), E('crit', 0.04)]),
    a2: F('Hydra Spawn', 'What it bites, it drinks.', [E('dmg_nature', 0.12), E('lifesteal', 0.02)]),
    b:  F('Sea Serpent', 'Drives the fish towards you.', [E('time', -0.10, ['fishing'])]),
    b1: F('Leviathan Fry', 'The shoals come to it.', [E('time', -0.18, ['fishing']), E('double', 0.10, ['fishing'])]),
    b2: F('Tide Caller', 'Brings the cold water with it.', [E('dmg_frost', 0.12), E('time', -0.10, ['fishing'])]),
  } },
  sprite: { name: 'Sprite', color: '#e0a0e0', forms: {
    base: F('Wisp Sprite', 'Catches runes before they burn out.', [E('runeSave', 0.03)]),
    a:  F('Rune Sprite', 'Hands your runes back, mostly.', [E('runeSave', 0.08)]),
    a1: F('Glyph Keeper', 'Your runes last and last.', [E('runeSave', 0.15)]),
    a2: F('Spellweaver Sprite', 'Finishes your sentences.', [E('haste', 0.08), E('runeSave', 0.06)]),
    b:  F('Ember Sprite', 'Fans every flame.', [E('dmg_fire', 0.10)]),
    b1: F('Phoenix Chick', 'Burns, and keeps you from burning out.', [E('dmg_fire', 0.18), E('hpPct', 0.05)]),
    b2: F('Wildfire', 'When it catches, it really catches.', [E('dmg_fire', 0.12), E('critDmg', 0.20)]),
  } },
  golem: { name: 'Golem', color: '#8a8a9a', forms: {
    base: F('Pebble Golem', 'Carries the heavy rocks.', [E('time', -0.03, ['mining'])]),
    a:  F('Ore Golem', 'Knows where the seam runs.', [E('double', 0.10, ['mining'])]),
    a1: F('Mithril Golem', 'Mines beside you, stroke for stroke.', [E('double', 0.20, ['mining']), E('time', -0.08, ['mining'])]),
    a2: F('Gem Golem', 'Has an eye for sapphires.', [E('rare', 1.0, ['mining']), E('double', 0.10, ['mining'])]),
    b:  F('Stone Guardian', 'A wall with opinions.', [E('wardPct', 0.10)]),
    b1: F('Obsidian Colossus', 'Monsters break on it.', [E('wardPct', 0.18), E('hpPct', 0.08)]),
    b2: F('Runic Golem', 'Its carvings hum with your spells.', [E('dmg_arcane', 0.15), E('wardPct', 0.08)]),
  } },
  // Dragons follow one path. '$' in a stat is replaced by the dragon's element.
  dragon: { name: 'Dragon', color: '#e05a5a', dragon: true, forms: {
    base: F('$ Whelp', 'Small, proud and already dangerous.', [E('dmg_$', 0.08)]),
    a:  F('$ Drake', 'Its breath joins your spells.', [E('dmg_$', 0.15)]),
    a1: F('Elder $ Dragon', 'The peaks themselves fight beside you.', [E('dmg_$', 0.25), E('allDmg', 0.05)]),
  } },
};

export const formStage = form => (form === 'base' ? 0 : form.length === 1 ? 1 : 2);
export function nextForms(family, form) {
  const forms = FAMILIES[family].forms;
  const options = form === 'base' ? ['a', 'b'] : form.length === 1 ? [form + '1', form + '2'] : [];
  return options.filter(f => forms[f]);
}
