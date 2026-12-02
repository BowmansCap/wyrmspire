// The battle engine. Event-driven, so 100 ms of live play and 12 hours away run the same code.
// state.combat holds the fight in progress:
//   { monster, mhp, pT, mT, cur, slot, stacks, burn, burnT, chill, curse, respawn, fightMs, dungeon }
// Timers (pT, mT, burnT, respawn, chill, curse) are milliseconds remaining.
import { COMBAT, SCHOOLS } from '../data/combat.js';
import { SPELL_BY_ID } from '../data/spells.js';
import { MONSTER_BY_ID, ZONES, ZONE_BY_ID, zoneMonsters, zoneBoss, DUNGEON_BY_ID } from '../data/monsters.js';
import { ITEM_BY_ID } from '../data/items.js';
import { GEAR_BASES, UNIQUES } from '../data/gear.js';
import { getCombatStats } from './stats.js';
import { getMods } from './mods.js';
import { rollGear, addGear } from './gear.js';
import { addItem, addXp, give, take, tickBuffs, skillLevel } from './core.js';
import { petAttack, petHit, addPetXp } from './pets.js';
import { PETS } from '../data/pets.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const COMBAT_ACTION = { id: '_combat', skill: 'spellcasting' };     // lets potions like Sage's Brew apply to combat XP

// ---------- Unlocks ----------
export const zoneKills = (state, zoneId) => zoneMonsters(zoneId).reduce((n, m) => n + (m.boss ? 0 : state.kills[m.id] || 0), 0);
export function zoneUnlocked(state, zoneId) {
  const z = ZONE_BY_ID[zoneId];
  if (z.asc && (state.ascensions || 0) < z.asc) return false;
  return z.index === 0 || (state.kills[zoneBoss(ZONES[z.index - 1].id).id] || 0) > 0;
}
export const bossUnlocked = (state, zoneId) => zoneKills(state, zoneId) >= COMBAT.bossKillsToUnlock;
export const dungeonUnlocked = (state, dungeonId) => (state.kills[zoneBoss(DUNGEON_BY_ID[dungeonId].zone).id] || 0) > 0;
export const bestiaryRank = (state, monsterId) => COMBAT.bestiary.filter(n => (state.kills[monsterId] || 0) >= n).length;

export function canFight(state, monsterId) {
  const m = MONSTER_BY_ID[monsterId];
  if (!m || m.dboss) return { ok: false, why: 'Unknown monster' };
  if (!zoneUnlocked(state, m.zone)) return { ok: false, why: 'Defeat the previous zone\'s boss first' };
  if (m.boss && !bossUnlocked(state, m.zone)) return { ok: false, why: `Defeat ${COMBAT.bossKillsToUnlock} monsters in this zone first` };
  return { ok: true };
}

// ---------- Spells ----------
export const spellKnown = (state, spellId) => skillLevel(state, 'spellcasting') >= SPELL_BY_ID[spellId].level;
const hasRunes = (state, spell) => spell.runes.every(r => (state.bank[r.item] || 0) >= r.qty);

export function setRotation(state, slot, spellId) {
  if (spellId && !spellKnown(state, spellId)) return false;
  state.rotation[slot] = spellId || null;
  return true;
}

// Choose the next castable spell in the rotation, starting from the current slot.
function pickSpell(state, c) {
  const n = state.rotation.length;
  for (let i = 0; i < n; i++) {
    const slot = (c.slot + i) % n, id = state.rotation[slot];
    if (id && spellKnown(state, id) && hasRunes(state, SPELL_BY_ID[id])) { c.cur = id; c.slot = (slot + 1) % n; return; }
  }
  c.cur = null;                                   // Wand Spark
}
const castMs = (spellId, st) => Math.round((spellId ? SPELL_BY_ID[spellId].cast : COMBAT.spark.cast) * 1000 / (1 + st.haste));

// Average damage of one hit, before the hit roll. Used by the UI and the balance report.
export function expectedHit(state, st, spellId, monster) {
  const s = spellId ? SPELL_BY_ID[spellId] : null;
  const raw = s ? s.base + st.sp * s.coef : COMBAT.spark.base + st.sp * COMBAT.spark.coef;
  const aff = s ? COMBAT.affinity[monster.aff[s.school]] ?? 1 : 1;
  const mult = 1 + st.allDmg + (s ? st.dmg[s.school] : 0) + (monster.boss || monster.dboss ? st.bossDmg : 0)
    + (bestiaryRank(state, monster.id) >= 3 ? COMBAT.bestiaryBonus.dmg : 0);
  return raw * mult * aff * (1 + st.crit * (st.critDmg - 1)) * (COMBAT.dmgRoll[0] + COMBAT.dmgRoll[1]) / 2;
}

// ---------- Starting and stopping ----------
function freshFight(dungeon = null) {
  return { monster: null, mhp: 0, pT: 0, mT: 0, cur: null, slot: 0, stacks: 0, burn: null, burnT: 0, chill: 0, curse: 0,
    respawn: COMBAT.startDelayMs, fightMs: 0, casts: 0, petT: PETS.attackMs, dungeon };
}

export function startCombat(state, monsterId) {
  const chk = canFight(state, monsterId);
  if (!chk.ok) return chk;
  state.active = { kind: 'combat' };
  state.combat = { ...freshFight(), target: monsterId };
  state.hp = getCombatStats(state).maxHp;
  return chk;
}

export function startDungeon(state, dungeonId) {
  if (!dungeonUnlocked(state, dungeonId)) return { ok: false, why: 'Defeat this zone\'s boss first' };
  state.active = { kind: 'combat' };
  state.combat = freshFight({ id: dungeonId, wave: 0, ms: 0, foodLeft: COMBAT.dungeonFood, chest: { gold: 0, items: {}, gear: [] } });
  state.hp = getCombatStats(state).maxHp;
  return { ok: true };
}

export function stopCombat(state) {
  state.combat = null;
  if (state.active?.kind === 'combat') state.active = null;
}

function spawn(state, c, st) {
  const d = c.dungeon && DUNGEON_BY_ID[c.dungeon.id];
  const id = d ? (c.dungeon.wave < d.waves.length ? d.waves[c.dungeon.wave] : d.boss) : c.target;
  const m = MONSTER_BY_ID[id];
  Object.assign(c, { monster: id, mhp: m.maxHp, mT: m.speedMs, stacks: 0, burn: null, burnT: 0, chill: 0, curse: 0, fightMs: 0 });
  pickSpell(state, c);
  c.pT = castMs(c.cur, st);
}

// ---------- One player cast ----------
function playerCast(state, c, st, m, rng, sum) {
  let spell = c.cur ? SPELL_BY_ID[c.cur] : null;
  if (spell && !hasRunes(state, spell)) spell = null;
  c.casts = (c.casts || 0) + 1;
  const woven = st.spellweaver && c.casts % 3 === 0;          // Spellweaver: every third cast is free and stronger
  if (spell && !woven && !(st.runeSave > 0 && rng() < st.runeSave)) for (const r of spell.runes) take(state, r.item, r.qty, sum);
  if (spell?.school === 'shadow') state.hp = Math.max(1, state.hp - Math.round(st.maxHp * COMBAT.shadow.hpCost));

  const hitChance = clamp(st.acc / (st.acc + m.eva), 0.05, 0.95);
  if (rng() >= hitChance) {
    sum.hits?.push({ on: 'm', miss: true });
  } else {
    const raw = spell ? spell.base + st.sp * spell.coef : COMBAT.spark.base + st.sp * COMBAT.spark.coef;
    let mult = 1 + st.allDmg + (spell ? st.dmg[spell.school] : 0) + (m.boss || m.dboss ? st.bossDmg : 0)
      + (bestiaryRank(state, m.id) >= 3 ? COMBAT.bestiaryBonus.dmg : 0);
    if (spell?.school === 'arcane') mult *= 1 + c.stacks * COMBAT.arcane.perStack;
    if (c.curse > 0) mult *= 1 + COMBAT.shadow.curse;
    if (woven) mult *= 1.5;
    const aff = spell ? COMBAT.affinity[m.aff[spell.school]] ?? 1 : 1;
    const crit = rng() < st.crit;
    const roll = COMBAT.dmgRoll[0] + (COMBAT.dmgRoll[1] - COMBAT.dmgRoll[0]) * rng();
    const dmg = Math.max(1, Math.round(raw * mult * aff * (crit ? st.critDmg : 1) * roll));
    c.mhp -= dmg;
    sum.hits?.push({ on: 'm', dmg, crit, school: spell?.school, aff: spell ? m.aff[spell.school] : null });

    let heal = dmg * st.lifesteal;
    if (spell?.school === 'fire') {
      const tick = Math.max(1, Math.round(dmg * COMBAT.burn.share));
      if (!c.burn || tick >= c.burn.dmg) { c.burn = { dmg: tick, ticks: COMBAT.burn.ticks }; c.burnT = COMBAT.burn.everyMs; }
    } else if (spell?.school === 'frost') c.chill = COMBAT.chill.ms;
    else if (spell?.school === 'arcane') c.stacks = Math.min(COMBAT.arcane.max, c.stacks + 1);
    else if (spell?.school === 'nature') heal += dmg * COMBAT.nature.heal;
    else if (spell?.school === 'shadow') c.curse = COMBAT.shadow.ms;
    if (heal >= 1) state.hp = Math.min(st.maxHp, state.hp + Math.round(heal));
  }
  pickSpell(state, c);
  c.pT = castMs(c.cur, st);
}

function autoEat(state, c, st, sum) {
  const food = state.foodId && ITEM_BY_ID[state.foodId];
  if (!food) return;
  while (state.hp < st.maxHp * state.autoEat && state.bank[state.foodId] > 0 && (!c.dungeon || c.dungeon.foodLeft > 0)) {
    state.hp = Math.min(st.maxHp, state.hp + food.heal);
    take(state, state.foodId, 1, sum);
    if (c.dungeon) c.dungeon.foodLeft--;
  }
}

function monsterAttack(state, c, st, m, rng, sum) {
  const hitChance = clamp(m.acc / (m.acc + st.eva), 0.05, 0.95);
  if (rng() < hitChance) {
    const roll = COMBAT.monsterRoll[0] + (COMBAT.monsterRoll[1] - COMBAT.monsterRoll[0]) * rng();
    const dmg = Math.max(1, Math.round(m.maxHit * roll * 100 / (100 + st.ward)));
    state.hp -= dmg;
    sum.hits?.push({ on: 'p', dmg });
  } else sum.hits?.push({ on: 'p', miss: true });
  c.mT = Math.round(m.speedMs * (c.chill > 0 ? COMBAT.chill.slow : 1));
  if (state.hp > 0) autoEat(state, c, st, sum);
}

// ---------- Loot ----------
const randInt = (min, max, rng) => min + Math.floor(rng() * (max - min + 1));

function rollLoot(state, c, st, m, rng) {
  const z = ZONE_BY_ID[m.zone], loot = { gold: 0, items: {}, gear: [] };
  const dbl = st.loot + (bestiaryRank(state, m.id) >= 3 ? COMBAT.bestiaryBonus.loot : 0);
  const put = (item, qty) => { loot.items[item] = (loot.items[item] || 0) + qty * (rng() < dbl ? 2 : 1); };
  loot.gold = Math.max(1, Math.round(m.gold * (0.5 + rng()) * (1 + st.gold)));
  for (const d of m.drops) if (rng() < d.chance) put(d.item, randInt(d.min, d.max, rng));
  if (m.dboss) return loot;
  if (m.boss) put(z.essence, 3); else if (rng() < COMBAT.essenceChance) put(z.essence, 1);
  if (rng() < COMBAT.runeChance) put(`${SCHOOLS[Math.floor(rng() * SCHOOLS.length)].id}_rune`, randInt(4, 6 + z.tier * 3, rng));
  if (rng() < (m.boss ? COMBAT.bossGearChance : COMBAT.gearChance)) {
    const pool = GEAR_BASES.filter(g => g.set === z.set);
    loot.gear.push(rollGear(state, pool[Math.floor(rng() * pool.length)].id, rng, { minRarity: m.boss ? 1 : 0 }));
  }
  if (m.boss && rng() < COMBAT.legendaryChance) {
    const u = UNIQUES.find(x => x.tier === z.tier);
    if (u) loot.gear.push(rollGear(state, u.id, rng));
  }
  return loot;
}

function bankLoot(state, loot, sum) {
  state.gold += loot.gold; state.stats.goldEarned += loot.gold; sum.gold += loot.gold;
  for (const [item, qty] of Object.entries(loot.items)) give(state, item, qty, sum);
  for (const g of loot.gear) addGear(state, g, sum);
}

function finishDungeon(state, c, rng, sum) {
  const d = DUNGEON_BY_ID[c.dungeon.id], z = ZONE_BY_ID[d.zone], chest = c.dungeon.chest;
  chest.items[z.essence] = (chest.items[z.essence] || 0) + 5 + z.tier;
  if (rng() < 0.35) {
    const pool = GEAR_BASES.filter(g => g.set === d.set);
    chest.gear.push(rollGear(state, pool[Math.floor(rng() * pool.length)].id, rng, { minRarity: 1, bump: 0.3 }));
  }
  bankLoot(state, chest, sum);
  state.dungeonClears[d.id] = (state.dungeonClears[d.id] || 0) + 1;
  state.records[d.id] = Math.min(state.records[d.id] || Infinity, c.dungeon.ms);
  sum.dungeonClears++;
  (sum.dungeons ||= {})[d.id] = (sum.dungeons[d.id] || 0) + 1;
  c.dungeon = { id: d.id, wave: 0, ms: 0, foodLeft: COMBAT.dungeonFood, chest: { gold: 0, items: {}, gear: [] } };   // go again
}

function onKill(state, c, st, m, rng, sum) {
  state.kills[m.id] = (state.kills[m.id] || 0) + 1;
  state.stats.kills = (state.stats.kills || 0) + 1;
  sum.kills[m.id] = (sum.kills[m.id] || 0) + 1;
  if (m.boss || m.dboss) state.records[m.id] = Math.min(state.records[m.id] || Infinity, c.fightMs);

  const xpMult = getMods(state, COMBAT_ACTION).xp + st.combatXp;
  addXp(state, 'spellcasting', Math.round(m.xp * xpMult), sum);
  const pet = petAttack(state, st);
  if (pet) addPetXp(state, pet.pet, m.xp * PETS.killXpShare, sum);

  const loot = rollLoot(state, c, st, m, rng);
  if (c.dungeon) {
    const chest = c.dungeon.chest;
    chest.gold += loot.gold;
    for (const [item, qty] of Object.entries(loot.items)) chest.items[item] = (chest.items[item] || 0) + qty;
    chest.gear.push(...loot.gear);
    if (m.dboss) finishDungeon(state, c, rng, sum); else c.dungeon.wave++;
  } else bankLoot(state, loot, sum);

  tickBuffs(state, 'spellcasting', sum);
  c.monster = null;
  c.respawn = COMBAT.respawnMs;
}

function die(state, c, m, sum) {
  sum.died = { monster: m.id, dungeon: c.dungeon?.id || null };
  state.lastDeath = { monster: m.id, dungeon: c.dungeon?.id || null };
  state.stats.deaths = (state.stats.deaths || 0) + 1;
  stopCombat(state);
  state.hp = 0;
}

// ---------- Advancing time ----------
export function processCombat(state, ms, rng, sum) {
  const c = state.combat;
  if (!c) { state.active = null; return 0; }
  let st = getCombatStats(state), left = ms;
  let pet = petAttack(state, st);
  if (c.petT == null) c.petT = PETS.attackMs;
  const regen = (COMBAT.regenFlat + st.maxHp * COMBAT.regenPct) / 1000;   // HP per ms
  if (state.hp > st.maxHp) state.hp = st.maxHp;

  while (left > 0 && state.combat) {
    if (!c.monster) {
      const dt = Math.min(left, c.respawn);
      c.respawn -= dt; left -= dt;
      state.hp = Math.min(st.maxHp, state.hp + regen * dt);
      if (c.dungeon) c.dungeon.ms += dt;
      if (c.respawn <= 0) { st = getCombatStats(state); pet = petAttack(state, st); spawn(state, c, st); }
      continue;
    }
    const m = MONSTER_BY_ID[c.monster];
    const dt = Math.min(left, c.pT, c.mT, c.burn ? c.burnT : Infinity, pet ? c.petT : Infinity);
    left -= dt; c.pT -= dt; c.mT -= dt; c.fightMs += dt;
    if (pet) c.petT -= dt;
    state.hp = Math.min(st.maxHp, state.hp + regen * dt);
    if (c.burn) c.burnT -= dt;
    if (c.chill > 0) c.chill -= dt;
    if (c.curse > 0) c.curse -= dt;
    if (c.dungeon) c.dungeon.ms += dt;

    if (c.burn && c.burnT <= 0) {
      c.mhp -= c.burn.dmg;
      sum.hits?.push({ on: 'm', dmg: c.burn.dmg, burn: true });
      if (--c.burn.ticks <= 0) c.burn = null; else c.burnT = COMBAT.burn.everyMs;
    }
    if (pet && c.petT <= 0) {
      const dmg = petHit(pet, m);
      c.mhp -= dmg; c.petT = pet.ms;
      sum.hits?.push({ on: 'm', dmg, pet: true, school: pet.element });
    }
    if (c.mhp > 0 && c.pT <= 0) playerCast(state, c, st, m, rng, sum);
    if (c.mhp <= 0) { onKill(state, c, st, m, rng, sum); continue; }
    if (c.mT <= 0) {
      monsterAttack(state, c, st, m, rng, sum);
      if (state.hp <= 0) { die(state, c, m, sum); break; }
    }
  }
  return ms - left;
}

// For the UI: what is happening right now
export function combatView(state) {
  const c = state.combat;
  if (!c) return null;
  const d = c.dungeon && DUNGEON_BY_ID[c.dungeon.id];
  const m = c.monster ? MONSTER_BY_ID[c.monster] : null;
  return { c, m, dungeon: d, waves: d ? d.waves.length + 1 : 0 };
}
export { addItem };
