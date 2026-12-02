// Beast Taming: eggs and incubators, pet levels, evolution, the active companion and gather duty.
// A pet is { uid, family, form, element?, xp }.
// state.incubators: [{ egg, leftMs, totalMs }]   state.duty: [{ pet, action, progressMs }]
import { PETS, EGGS, TREATS, FAMILIES, formStage, nextForms } from '../data/pets.js';
import { ACTION_BY_ID } from '../data/actions.js';
import { SKILL_BY_ID } from '../data/skills.js';
import { ITEM_BY_ID } from '../data/items.js';
import { COMBAT } from '../data/combat.js';
import { xpForLevel, levelForXp, durationMs, xpGain } from '../data/formulas.js';
import { skillLevel, addItem, addXp, give, hasItems } from './core.js';
import { getMods } from './mods.js';
import { special, petForm, activePet } from './stats.js';

export { petForm, activePet };

// ---------- Levels ----------
export const petLevel = pet => Math.min(PETS.maxLevel, levelForXp(pet.xp / PETS.xpScale));
export const petXpFor = level => xpForLevel(level) * PETS.xpScale;
export function petProgress(pet) {
  const L = petLevel(pet);
  if (L >= PETS.maxLevel) return 1;
  return (pet.xp - petXpFor(L)) / (petXpFor(L + 1) - petXpFor(L));
}
export const findPet = (state, uid) => state.pets.find(p => p.uid === uid);
export const onDuty = (state, uid) => state.duty.find(d => d.pet === uid);

export function addPetXp(state, pet, amount, sum) {
  const before = petLevel(pet);
  amount *= 1 + special(state, 'petXp');
  pet.xp = Math.min(petXpFor(PETS.maxLevel), pet.xp + amount);
  addXp(state, 'taming', Math.max(1, Math.round(amount * PETS.tamingXpShare)), sum);
  const after = petLevel(pet);
  if (after > before && sum) (sum.petLevels ||= {})[pet.uid] = after;
}

// ---------- Capacity ----------
export const stableSize = state => PETS.stable(skillLevel(state, 'taming'));
export const incubatorCount = state => PETS.baseIncubators + special(state, 'incubators');
export const dutySlots = state => PETS.baseDutySlots + special(state, 'dutySlots');

// ---------- Eggs ----------
export function canIncubate(state, eggId) {
  const egg = EGGS[eggId];
  if (!egg || !(state.bank[eggId] > 0)) return { ok: false, why: 'You do not have that egg' };
  if (skillLevel(state, 'taming') < egg.level) return { ok: false, why: `Needs Beast Taming level ${egg.level}` };
  if (state.incubators.length >= incubatorCount(state)) return { ok: false, why: 'Every incubator is in use' };
  if (state.pets.length + state.incubators.length >= stableSize(state)) return { ok: false, why: 'Your stable is full. Release a pet or raise Beast Taming.' };
  return { ok: true };
}

export function incubate(state, eggId) {
  const chk = canIncubate(state, eggId);
  if (!chk.ok) return chk;
  addItem(state, eggId, -1);
  const ms = EGGS[eggId].minutes * 60000;
  state.incubators.push({ egg: eggId, leftMs: ms, totalMs: ms });
  return chk;
}

// A Hatching Tonic takes a fixed slice off the time left.
export function useTonic(state, index) {
  const inc = state.incubators[index];
  if (!inc || !(state.bank.hatching_tonic > 0)) return false;
  addItem(state, 'hatching_tonic', -1);
  inc.leftMs = Math.max(0, inc.leftMs - PETS.tonicMs);
  return true;
}

function hatch(state, inc, rng, sum) {
  const egg = EGGS[inc.egg];
  const family = egg.families[Math.floor(rng() * egg.families.length)];
  const pet = { uid: state.nextUid++, family, form: 'base', xp: 0 };
  if (egg.element) pet.element = egg.element;
  state.pets.push(pet);
  state.stats.hatched = (state.stats.hatched || 0) + 1;
  addXp(state, 'taming', egg.xp, sum);
  (sum.hatched ||= []).push(pet.uid);
  if (!state.activePet) state.activePet = pet.uid;       // the first pet walks beside you straight away
}

// ---------- Managing pets ----------
export function setActivePet(state, uid) {
  if (uid && (!findPet(state, uid) || onDuty(state, uid))) return false;
  state.activePet = uid || null;
  return true;
}

export function canDuty(state, uid, actionId) {
  const a = ACTION_BY_ID[actionId];
  if (!a || SKILL_BY_ID[a.skill].group !== 'Gathering') return { ok: false, why: 'Pets can only gather' };
  if (skillLevel(state, a.skill) < a.level) return { ok: false, why: `Needs ${SKILL_BY_ID[a.skill].name} level ${a.level}` };
  if (!onDuty(state, uid) && state.duty.length >= dutySlots(state)) return { ok: false, why: 'Every gather duty slot is in use' };
  return { ok: true };
}

export function assignDuty(state, uid, actionId) {
  const chk = canDuty(state, uid, actionId);
  if (!chk.ok || !findPet(state, uid)) return chk;
  if (state.activePet === uid) state.activePet = null;
  const cur = onDuty(state, uid);
  if (cur) { cur.action = actionId; cur.progressMs = 0; }
  else state.duty.push({ pet: uid, action: actionId, progressMs: 0 });
  return chk;
}

export function endDuty(state, uid) {
  state.duty = state.duty.filter(d => d.pet !== uid);
}

export function feedPet(state, uid, treatId, qty = 1) {
  const pet = findPet(state, uid), xp = TREATS[treatId];
  qty = Math.min(qty, state.bank[treatId] || 0);
  if (!pet || !xp || qty <= 0 || petLevel(pet) >= PETS.maxLevel) return 0;
  addItem(state, treatId, -qty);
  const sum = { xp: {}, levels: {}, unlocks: [] };
  addPetXp(state, pet, xp * qty, sum);
  return qty;
}

export function evolveCost(pet) {
  const stage = formStage(pet.form);
  return (FAMILIES[pet.family].dragon ? PETS.dragonEvolveCost : PETS.evolveCost)[stage] || null;
}

export function canEvolve(state, pet, form) {
  const stage = formStage(pet.form);
  if (!nextForms(pet.family, pet.form).includes(form)) return { ok: false, why: 'It cannot become that' };
  if (petLevel(pet) < PETS.evolveLevels[stage]) return { ok: false, why: `Needs pet level ${PETS.evolveLevels[stage]}` };
  if (!hasItems(state, evolveCost(pet))) return { ok: false, why: 'Not enough materials' };
  return { ok: true };
}

export function evolvePet(state, uid, form) {
  const pet = findPet(state, uid);
  if (!pet) return { ok: false, why: 'No such pet' };
  const chk = canEvolve(state, pet, form);
  if (!chk.ok) return chk;
  for (const [item, qty] of evolveCost(pet)) addItem(state, item, -qty);
  pet.form = form;
  return chk;
}

export function releasePet(state, uid) {
  endDuty(state, uid);
  if (state.activePet === uid) state.activePet = null;
  state.pets = state.pets.filter(p => p.uid !== uid);
}

// ---------- The active pet in combat ----------
// Returns null with no companion, else what one pet attack does.
export function petAttack(state, st) {
  const pet = activePet(state);
  if (!pet) return null;
  const fam = FAMILIES[pet.family];
  const base = PETS.damage(petLevel(pet)) * PETS.formDamage[formStage(pet.form)] * (fam.dragon ? PETS.dragonDamage : 1);
  return {
    pet, element: pet.element || null,
    dmg: base * (1 + st.petDmg) + (st.bonded ? PETS.bondedShare * st.sp : 0),
    ms: Math.round(PETS.attackMs / (1 + st.petSpeed)),
  };
}
export const petHit = (atk, monster) => Math.max(1, Math.round(atk.dmg * (atk.element ? COMBAT.affinity[monster.aff[atk.element]] ?? 1 : 1)));

// ---------- Background time: incubators and gather duty run whatever you are doing ----------
export function processBackground(state, ms, rng, sum) {
  if (state.incubators.length) {
    const speed = 1 + special(state, 'hatchSpeed');
    for (const inc of state.incubators) inc.leftMs -= ms * speed;
    const done = state.incubators.filter(i => i.leftMs <= 0);
    if (done.length) {
      state.incubators = state.incubators.filter(i => i.leftMs > 0);
      for (const inc of done) hatch(state, inc, rng, sum);
      sum.background = true;
    }
  }
  if (!state.duty.length) return;
  const rate = PETS.dutySpeed * (1 + special(state, 'dutySpeed'));
  const dbl = special(state, 'dutyDouble');
  for (const d of [...state.duty]) {
    const pet = findPet(state, d.pet), a = ACTION_BY_ID[d.action];
    if (!pet || !a || skillLevel(state, a.skill) < a.level) { endDuty(state, d.pet); continue; }
    const mods = getMods(state, a);
    const need = durationMs(a, mods) / rate;
    d.progressMs += ms;
    const n = Math.floor(d.progressMs / need);
    if (!n) continue;
    d.progressMs -= n * need;
    sum.background = true;
    let qty = 0;
    for (let i = 0; i < n; i++) {
      qty += 1 + (rng() < mods.double + dbl ? 1 : 0);
      for (const r of a.rare) if (rng() < (r.chance < 0.05 ? r.chance * mods.rare : r.chance)) give(state, r.item, 1, sum);
    }
    for (const o of a.out) give(state, o.item, o.qty * qty, sum);
    addXp(state, a.skill, Math.round(xpGain(a, mods) * PETS.dutySkillXp * n), sum);
    addPetXp(state, pet, a.xp * PETS.dutyPetXp * n, sum);
    (sum.duty ||= {})[d.pet] = ((sum.duty[d.pet]) || 0) + n;
  }
}

export const eggName = id => ITEM_BY_ID[id].name;
