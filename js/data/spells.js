// Spells: six per school. Damage = (base + Spell Power x coef) x school and gear bonuses.
// Each cast spends runes; out of runes means falling back to the free Wand Spark.
import { SCHOOLS } from './combat.js';

// Per-tier numbers shared by every school
const TIERS = [
  { base: 12,  coef: 0.90, runes: 1 },
  { base: 30,  coef: 1.10, runes: 1 },
  { base: 68,  coef: 1.35, runes: 2 },
  { base: 128, coef: 1.60, runes: 2, extra: ['binding_rune', 1] },
  { base: 210, coef: 1.80, runes: 3, extra: ['binding_rune', 1] },
  { base: 330, coef: 2.10, runes: 4, extra: ['chaos_rune', 1] },
];

// cast: seconds per cast. power: damage multiplier (per second it works out as power / cast * 2).
const SCHOOL_SPELLS = {
  arcane: { cast: 1.6, power: 0.78, levels: [1, 12, 26, 41, 56, 72],
    names: ['Arcane Bolt', 'Mana Lance', 'Star Shard', 'Aether Barrage', 'Void Lance', 'Cosmic Ray'] },
  fire:   { cast: 2.4, power: 1.38, levels: [3, 14, 28, 43, 58, 74],
    names: ['Ember', 'Firebolt', 'Flame Wave', 'Fireball', 'Inferno', 'Meteor'] },
  frost:  { cast: 2.2, power: 1.00, levels: [6, 17, 31, 46, 61, 77],
    names: ['Frost Nip', 'Ice Shard', 'Cold Snap', 'Glacial Spike', 'Blizzard', 'Absolute Zero'] },
  nature: { cast: 2.2, power: 1.00, levels: [8, 20, 34, 49, 64, 80],
    names: ['Thorn Flick', 'Vine Lash', 'Stinging Swarm', 'Wrath of the Wild', 'Earthen Maw', "Gaia's Fury"] },
  shadow: { cast: 2.6, power: 1.30, levels: [10, 23, 37, 52, 67, 83],
    names: ['Shade Touch', 'Dark Bolt', 'Hex', 'Soul Drain', 'Night Terror', 'Oblivion'] },
};

export const SPELLS = SCHOOLS.flatMap(s => {
  const d = SCHOOL_SPELLS[s.id];
  return TIERS.map((t, i) => ({
    id: `${s.id}_${i + 1}`,
    name: d.names[i],
    school: s.id,
    tier: i + 1,
    level: d.levels[i],
    cast: d.cast,
    base: Math.round(t.base * d.power),
    coef: +(t.coef * d.power).toFixed(2),
    runes: [{ item: `${s.id}_rune`, qty: t.runes }, ...(t.extra ? [{ item: t.extra[0], qty: t.extra[1] }] : [])],
  }));
}).sort((a, b) => a.level - b.level);

export const SPELL_BY_ID = Object.fromEntries(SPELLS.map(s => [s.id, s]));
