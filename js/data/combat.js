// Combat tuning: every number the battle engine uses.
export const SCHOOLS = [
  { id: 'arcane', name: 'Arcane', color: '#6ac4e0', blurb: 'Fast casts. Each hit stacks more damage until the kill.' },
  { id: 'fire',   name: 'Fire',   color: '#e0603c', blurb: 'Hardest hits. Sets the target burning.' },
  { id: 'frost',  name: 'Frost',  color: '#9ad8f0', blurb: 'Chills the target so it attacks more slowly.' },
  { id: 'nature', name: 'Nature', color: '#6fae4a', blurb: 'Heals you for part of the damage dealt.' },
  { id: 'shadow', name: 'Shadow', color: '#9a6ad0', blurb: 'Curses the target to take more damage. Costs a little HP.' },
];
export const SCHOOL_BY_ID = Object.fromEntries(SCHOOLS.map(s => [s.id, s]));

export const COMBAT = {
  // Player base stats
  baseHp: 100, hpPerLevel: 10,
  baseAcc: 50, accPerLevel: 4,
  baseEva: 30, evaPerLevel: 3,
  baseCrit: 0.05, critDmg: 1.5,
  regenFlat: 1, regenPct: 0.005,   // HP per second restored all the time: flat + share of max HP

  respawnMs: 1000,          // pause between monsters
  startDelayMs: 1500,       // pause before the first cast when a fight starts
  dmgRoll: [0.85, 1],       // player damage is rolled in this range
  monsterRoll: [0.5, 1],    // monster hits are rolled in this share of their max hit

  affinity: { weak: 1.5, resist: 0.5, immune: 0.1 },

  // School rider effects
  burn: { share: 0.10, ticks: 3, everyMs: 1000 },   // each tick deals this share of the hit
  chill: { slow: 1.3, ms: 4000 },                   // monster attack interval multiplier
  arcane: { perStack: 0.04, max: 10 },
  nature: { heal: 0.08 },
  shadow: { curse: 0.15, ms: 6000, hpCost: 0.02 },

  spark: { base: 4, coef: 0.3, cast: 2.0 },         // free fallback when out of runes

  bossKillsToUnlock: 50,    // zone kills before its boss can be fought
  bestiary: [10, 100, 1000],                        // kills: weaknesses, drop table, mastery bonus
  bestiaryBonus: { dmg: 0.05, loot: 0.05 },
  dungeonFood: 30,          // pieces of food you can eat in one dungeon run
  autoEatDefault: 0.4,
  gearBagSize: 60,
  rotationSlots: 3,

  // Monster stats from level. Each monster then applies its own multipliers.
  monster: {
    hp:   L => 20 + 14 * L + 0.5 * L * L,
    hit:  L => 4 + 0.75 * L + 0.04 * L * L,
    acc:  L => 40 + 4 * L,
    eva:  L => 30 + 3 * L,
    xp:   L => 6 * (3.3 + 0.2 * L) * (1 + L / 120),   // later zones pay a little extra
    gold: L => 2 + 0.8 * L,
    speed: 2.4,             // seconds between attacks
  },
  boss: { hp: 5, hit: 1.3, xp: 6, gold: 10 },
  dungeonBoss: { hp: 6, hit: 1.3, xp: 10, gold: 25 },

  // Automatic drops every zone monster has, on top of its own table
  essenceChance: 0.25,
  runeChance: 0.10,
  gearChance: 1 / 60,
  bossGearChance: 1 / 6,
  legendaryChance: 1 / 300,
};
