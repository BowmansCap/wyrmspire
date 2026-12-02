// Every permanent bonus in one place, and the player's combat stats built from them.
// Sources: gear, affixes, set bonuses, bestiary, the active pet, talents, Ascension perks,
// the Guild Mark shop and quest rewards. Potions are added where they are used.
import { COMBAT, SCHOOLS } from '../data/combat.js';
import { GEAR_BY_ID, SETS, AFFIX_BY_ID } from '../data/gear.js';
import { ITEM_BY_ID } from '../data/items.js';
import { ZONES, zoneMonsters } from '../data/monsters.js';
import { FAMILIES } from '../data/pets.js';
import { TALENT_BY_ID } from '../data/talents.js';
import { ASC_PERK_BY_ID, SHOP_BY_ID } from '../data/ascension.js';
import { levelForXp } from '../data/formulas.js';

export const equipped = state => Object.values(state.equip).filter(Boolean);

// How many pieces of each set are worn
export function setCounts(state) {
  const n = {};
  for (const g of equipped(state)) { const set = GEAR_BY_ID[g.base].set; if (set) n[set] = (n[set] || 0) + 1; }
  return n;
}

// A zone's bestiary is complete when every monster in it has reached the last kill threshold
export const zoneBestiaryDone = (state, zoneId) =>
  zoneMonsters(zoneId).every(m => (state.kills[m.id] || 0) >= COMBAT.bestiary[2]);

// A pet's form, with a dragon's element filled in.
const cap = s => s[0].toUpperCase() + s.slice(1);
export function petForm(pet) {
  const f = FAMILIES[pet.family].forms[pet.form];
  if (!pet.element) return f;
  return { name: f.name.replace('$', cap(pet.element)), text: f.text,
    effects: f.effects.map(e => ({ ...e, stat: e.stat.replace('$', pet.element) })) };
}
export const activePet = state => (state.activePet && state.pets.find(p => p.uid === state.activePet)) || null;

// Every { stat, value } from gear and bestiary (not potions).
export function gearEffects(state) {
  const out = [];
  for (const g of equipped(state)) {
    const base = GEAR_BY_ID[g.base];
    for (const [stat, value] of Object.entries(base.stats)) out.push({ stat, value });
    for (const a of g.affixes) out.push({ stat: AFFIX_BY_ID[a.id].stat, value: a.value });
    if (base.effects) out.push(...base.effects);
  }
  for (const [set, count] of Object.entries(setCounts(state))) {
    for (const [need, effects] of Object.entries(SETS[set].bonuses)) if (count >= +need) out.push(...effects);
  }
  for (const z of ZONES) if (zoneBestiaryDone(state, z.id)) out.push(...z.bonus.effects);
  return out;
}

const ranked = (out, ranks, table) => {
  for (const [id, rank] of Object.entries(ranks || {})) {
    const def = table[id];
    if (def && rank > 0) for (const e of def.effects) out.push({ ...e, value: e.value * rank });
  }
};

// Everything permanent: { stat, value, on? }. Effects with `on` are skilling bonuses (engine/mods.js);
// the rest are combat stats or special stats read with special().
export function permEffects(state) {
  const out = gearEffects(state);
  const pet = activePet(state);
  if (pet) out.push(...petForm(pet).effects);
  ranked(out, state.talents, TALENT_BY_ID);
  ranked(out, state.ascPerks, ASC_PERK_BY_ID);
  ranked(out, state.shop, SHOP_BY_ID);
  if (state.questPerks) out.push(...state.questPerks);
  return out;
}

// Sum of one special stat (dutySlots, offlineHours, flag_spellweaver, ...)
export function special(state, key) {
  let n = 0;
  for (const e of permEffects(state)) if (e.stat === key && !e.on) n += e.value;
  return n;
}
export const bagSize = state => COMBAT.gearBagSize + special(state, 'bagSpace');

export function getCombatStats(state) {
  const L = levelForXp(state.skills.spellcasting.xp);
  const t = {};
  const add = (stat, v) => { t[stat] = (t[stat] || 0) + v; };
  for (const e of permEffects(state)) if (!e.on) add(e.stat, e.value);
  for (const b of [...state.buffs.potion, ...state.buffs.feast]) {
    if (!b) continue;
    for (const e of ITEM_BY_ID[b.id].buff.effects) if (e.on === 'combat') add(e.stat, e.value);
  }
  const g = k => t[k] || 0;
  return {
    level: L,
    maxHp: Math.round((COMBAT.baseHp + COMBAT.hpPerLevel * L + g('hp')) * (1 + g('hpPct'))),
    sp: g('sp') * (1 + g('spPct')),
    acc: COMBAT.baseAcc + COMBAT.accPerLevel * L + g('acc'),
    eva: COMBAT.baseEva + COMBAT.evaPerLevel * L + g('eva'),
    ward: g('ward') * (1 + g('wardPct')),
    crit: Math.min(0.75, COMBAT.baseCrit + g('crit')),
    critDmg: COMBAT.critDmg + g('critDmg'),
    haste: g('haste'),
    allDmg: g('allDmg'),
    bossDmg: g('bossDmg'),
    dmg: Object.fromEntries(SCHOOLS.map(s => [s.id, g('dmg_' + s.id)])),
    lifesteal: g('lifesteal'),
    runeSave: Math.min(0.75, g('runeSave')),
    gold: g('gold'),
    loot: g('loot'),
    combatXp: g('combatXp'),          // 'xpAll' bonuses reach combat through engine/mods.js
    petDmg: g('petDmg'), petSpeed: g('petSpeed'),
    spellweaver: g('flag_spellweaver') > 0, bonded: g('flag_bonded') > 0,
  };
}
