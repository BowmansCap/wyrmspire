// Gear instances: rolling, equipping, salvaging and enchanting.
// An instance is { uid, base, rarity (index into RARITIES), affixes: [{ id, value }] }.
import { GEAR_BY_ID, GEAR_BASES, RARITIES, CRAFT_RARITY, AFFIXES, AFFIX_BY_ID, affixScale, ENCHANT, CRAFT_LEVELS } from '../data/gear.js';
import { COMBAT } from '../data/combat.js';
import { addItem, hasItems, skillLevel, addXp, newSummary } from './core.js';
import { bagSize } from './stats.js';

const eligible = (base, taken) => AFFIXES.filter(a => (!a.slots || a.slots.includes(base.slot)) && !taken.includes(a.id));

function rollAffix(base, taken, rng, power = 1) {
  const pool = eligible(base, taken);
  const a = pool[Math.floor(rng() * pool.length)];
  const raw = (a.min + (a.max - a.min) * rng()) * affixScale(a, base.tier) * power;
  return { id: a.id, value: a.flat ? Math.max(1, Math.round(raw)) : Math.round(raw * 1000) / 1000 };
}

// bump: extra chance (0..1) to come out one rarity higher. minRarity: floor for boss and dungeon loot.
export function rollGear(state, baseId, rng, { bump = 0, minRarity = 0, power = 1 } = {}) {
  const base = GEAR_BY_ID[baseId];
  let rarity;
  if (base.unique) rarity = 4;
  else {
    const x = rng();
    let acc = 0;
    rarity = CRAFT_RARITY.findIndex(p => (acc += p) > x);
    if (rarity < 0) rarity = CRAFT_RARITY.length - 1;
    if (bump > 0 && rng() < bump) rarity++;
    rarity = Math.min(3, Math.max(minRarity, rarity));
  }
  const affixes = [];
  for (let i = 0; i < RARITIES[rarity].affixes; i++) affixes.push(rollAffix(base, affixes.map(a => a.id), rng, power));
  return { uid: state.nextUid++, base: baseId, rarity, affixes };
}

export const salvageYield = g => ENCHANT.salvage(GEAR_BY_ID[g.base].tier, g.rarity);

// Put a new piece in the bag, or salvage it if the auto-salvage setting says so or the bag is full.
export function addGear(state, g, sum) {
  if (g.rarity <= state.autoSalvage || state.bag.length >= bagSize(state)) {
    for (const [item, qty] of salvageYield(g)) { addItem(state, item, qty); if (sum) sum.items[item] = (sum.items[item] || 0) + qty; }
    if (sum) sum.salvaged++;
    return false;
  }
  state.bag.push(g);
  if (sum) sum.gear.push(g);
  return true;
}

export const findGear = (state, uid) => state.bag.find(g => g.uid === uid) || Object.values(state.equip).find(g => g?.uid === uid);
export const isEquipped = (state, uid) => Object.values(state.equip).some(g => g?.uid === uid);
export const inDungeon = state => !!state.combat?.dungeon;

export function canEquip(state, g) {
  const base = GEAR_BY_ID[g.base];
  if (inDungeon(state)) return { ok: false, why: 'You cannot change gear inside a dungeon' };
  if (skillLevel(state, 'spellcasting') < base.level) return { ok: false, why: `Needs Spellcasting level ${base.level}` };
  return { ok: true };
}

export function equipGear(state, uid) {
  const i = state.bag.findIndex(g => g.uid === uid);
  if (i < 0) return { ok: false, why: 'Not in your bag' };
  const g = state.bag[i], chk = canEquip(state, g);
  if (!chk.ok) return chk;
  const slot = GEAR_BY_ID[g.base].slot, old = state.equip[slot];
  state.bag.splice(i, 1);
  if (old) state.bag.push(old);
  state.equip[slot] = g;
  return { ok: true };
}

export function unequipGear(state, slot) {
  const g = state.equip[slot];
  if (!g) return { ok: false };
  if (inDungeon(state)) return { ok: false, why: 'You cannot change gear inside a dungeon' };
  if (state.bag.length >= bagSize(state)) return { ok: false, why: 'Your gear bag is full' };
  state.equip[slot] = null;
  state.bag.push(g);
  return { ok: true };
}

export function salvageGear(state, uid) {
  const i = state.bag.findIndex(g => g.uid === uid);
  if (i < 0) return null;
  const [g] = state.bag.splice(i, 1), got = salvageYield(g);
  for (const [item, qty] of got) addItem(state, item, qty);
  return got;
}

// Salvage everything in the bag at or below a rarity. Returns how many pieces went.
export function salvageUpTo(state, rarity) {
  const go = state.bag.filter(g => g.rarity <= rarity);
  for (const g of go) salvageGear(state, g.uid);
  return go.length;
}

// ---------- Enchanting an existing piece ----------
export function enchantCost(g, op) {
  const tier = GEAR_BY_ID[g.base].tier;
  if (op === 'rerollOne') return ENCHANT.rerollOne(tier);
  if (op === 'rerollAll') return ENCHANT.rerollAll(tier);
  if (op === 'upgrade') return g.rarity < 3 ? ENCHANT.upgrade(tier, g.rarity) : null;
  return null;
}

export function canEnchant(state, g, op) {
  const base = GEAR_BY_ID[g.base], cost = enchantCost(g, op);
  if (!cost) return { ok: false, why: 'Cannot be upgraded further' };
  if ((op === 'rerollOne' || op === 'rerollAll') && !g.affixes.length) return { ok: false, why: 'No enchantments to reroll' };
  const need = CRAFT_LEVELS[base.tier - 1];
  if (skillLevel(state, 'enchanting') < need) return { ok: false, why: `Needs Enchanting level ${need}` };
  if (!hasItems(state, cost)) return { ok: false, why: 'Not enough materials' };
  return { ok: true, cost };
}

// op: 'rerollOne' (index = which affix), 'rerollAll', 'upgrade'. Returns { ok, failed?, sum }.
export function enchantGear(state, uid, op, index = 0, rng = Math.random) {
  const g = findGear(state, uid);
  if (!g) return { ok: false, why: 'Item not found' };
  const chk = canEnchant(state, g, op);
  if (!chk.ok) return chk;
  const base = GEAR_BY_ID[g.base], sum = newSummary();
  for (const [item, qty] of chk.cost) addItem(state, item, -qty);
  addXp(state, 'enchanting', ENCHANT.xp(base.tier), sum);
  let failed = false;
  if (op === 'rerollOne') {
    const others = g.affixes.filter((_, i) => i !== index).map(a => a.id);
    g.affixes[index] = rollAffix(base, [...others, g.affixes[index].id], rng);
  } else if (op === 'rerollAll') {
    const fresh = [];
    for (let i = 0; i < g.affixes.length; i++) fresh.push(rollAffix(base, fresh.map(a => a.id), rng));
    g.affixes = fresh;
  } else if (rng() < ENCHANT.upgradeFail) {
    failed = true;
  } else {
    g.rarity++;
    g.affixes.push(rollAffix(base, g.affixes.map(a => a.id), rng));
  }
  return { ok: true, failed, sum };
}

export const basesFor = pred => GEAR_BASES.filter(pred);
export const affixText = a => AFFIX_BY_ID[a.id];
