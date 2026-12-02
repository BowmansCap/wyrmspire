// The player's combat stats: level + gear + affixes + set bonuses + potions + bestiary bonuses.
// Later stages add talents, pets and ascension perks to collectEffects().
import { COMBAT, SCHOOLS } from '../data/combat.js';
import { GEAR_BY_ID, SETS, AFFIX_BY_ID } from '../data/gear.js';
import { ITEM_BY_ID } from '../data/items.js';
import { ZONES, zoneMonsters } from '../data/monsters.js';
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

// Every { stat, value } from gear and permanent account bonuses (not potions).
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

export function getCombatStats(state) {
  const L = levelForXp(state.skills.spellcasting.xp);
  const t = {};
  const add = (stat, v) => { t[stat] = (t[stat] || 0) + v; };
  for (const e of gearEffects(state)) add(e.stat, e.value);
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
  };
}
