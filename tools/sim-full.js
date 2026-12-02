// Whole-game simulator:   node tools/sim-full.js [--zones 7] [--quiet]
// A headless player works through the zones the way a sensible person would and the report
// shows how many hours of play each milestone takes. It runs the real engine.
//
// For each zone the player:
//   1. fights in the zone (or the one before) to collect that tier's essence,
//   2. trains Enchanting, gathers ore and hide, crafts the tier's eight gear pieces and wears the best,
//   3. keeps runes for the best spell and cooked food stocked (training the skills that make them),
//   4. kills 50 monsters, levels up on the strongest monster it can beat, then takes the boss.
// Talent points go into Archmage first; eggs are hatched and the first pet fights alongside.
import { newState } from '../js/state.js';
import { ACTIONS, ACTION_BY_ID, actionsForSkill } from '../js/data/actions.js';
import { ITEM_BY_ID, FOODS, cookedId, TOOL_TYPES } from '../js/data/items.js';
import { ZONES, zoneMonsters, zoneBoss } from '../js/data/monsters.js';
import { SPELLS, SPELL_BY_ID } from '../js/data/spells.js';
import { GEAR_BY_ID, SLOTS, CRAFT_LEVELS } from '../js/data/gear.js';
import { EGGS } from '../js/data/pets.js';
import { BRANCHES } from '../js/data/talents.js';
import { COMBAT } from '../js/data/combat.js';
import { xpGain, xpForLevel } from '../js/data/formulas.js';
import { startAction, processTime, skillLevel, totalLevel, equipTool } from '../js/engine/actions.js';
import { getMods, actionDurationMs } from '../js/engine/mods.js';
import { startCombat, expectedHit, zoneKills, zoneUnlocked } from '../js/engine/combat.js';
import { getCombatStats } from '../js/engine/stats.js';
import { equipGear, salvageUpTo } from '../js/engine/gear.js';
import { incubate } from '../js/engine/pets.js';
import { learn } from '../js/engine/talents.js';
import { questView, claimQuest } from '../js/engine/quests.js';

const args = process.argv.slice(2);
const MAX_ZONES = args.includes('--zones') ? +args[args.indexOf('--zones') + 1] : 7;
const QUIET = args.includes('--quiet');
const STEP = 60_000;
let seed = 4242;
const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

const state = newState(0);
let clock = 0, deaths = 0;
const spent = { combat: 0, skilling: 0 };
const lvl = skill => skillLevel(state, skill);
const have = item => state.bank[item] || 0;
const hrs = ms => (ms / 3600_000).toFixed(1);

function housekeeping() {
  for (const b of BRANCHES) for (const row of b.rows) for (const n of row) while (learn(state, n.id).ok);
  for (const egg of Object.keys(EGGS)) while (have(egg) > 0 && incubate(state, egg).ok);
  for (const q of questView(state)) if (q.ready) claimQuest(state, q.chain.id);
  if (state.bag.length > 40) salvageUpTo(state, 0);
}

const bySkill = {};
function tick(kind) {
  const key = state.active?.kind === 'combat' ? 'spellcasting' : ACTION_BY_ID[state.active?.id]?.skill || 'idle';
  bySkill[key] = (bySkill[key] || 0) + STEP;
  const sum = processTime(state, STEP, rng);
  clock += STEP; spent[kind] += STEP;
  housekeeping();
  return sum;
}

// ---------- Skilling (same greedy policy as tools/sim.js) ----------
const sourcesOf = item => ACTIONS.filter(a => a.out.some(o => o.item === item) || a.rare.some(r => r.item === item && r.chance >= 0.05));
const perAction = (a, item) => (a.out.find(x => x.item === item)?.qty || 0) + (a.rare.find(x => x.item === item)?.chance || 0);
const yieldPerSec = (a, item) => perAction(a, item) / (actionDurationMs(a, state) / 1000);
const supplyable = (a, depth = 0) => depth < 5 && a.in.every(c => sourcesOf(c.item).some(s => lvl(s.skill) >= s.level && supplyable(s, depth + 1)));
function secondsFor(item, depth = 0) {
  if (depth > 5) return Infinity;
  let best = Infinity;
  for (const s of sourcesOf(item)) {
    if (lvl(s.skill) < s.level) continue;
    const per = actionDurationMs(s, state) / 1000 + s.in.reduce((n, c) => n + c.qty * secondsFor(c.item, depth + 1), 0);
    best = Math.min(best, per / perAction(s, item));
  }
  return best;
}
const trueRate = a => xpGain(a, getMods(state, a)) / (actionDurationMs(a, state) / 1000 + a.in.reduce((n, c) => n + c.qty * secondsFor(c.item), 0));

function run(actionId, until, maxMs = Infinity) {
  if (state.active?.id !== actionId && !startAction(state, actionId).ok) return false;
  let used = 0;
  while (!until() && used < maxMs) { tick('skilling'); used += STEP; if (!state.active) return until(); }
  return true;
}

function obtain(item, qty, depth = 0) {
  if (have(item) >= qty || depth > 6) return;
  const all = sourcesOf(item);
  if (!all.length) { fightFor(item, qty); return; }               // monster drops: essence and reagents
  let usable = all.filter(a => lvl(a.skill) >= a.level);
  if (!usable.length) {
    const easiest = all.reduce((b, a) => (a.level < b.level ? a : b));
    train(easiest.skill, easiest.level, depth + 1);
    usable = [easiest];
  }
  const src = usable.reduce((b, a) => (yieldPerSec(a, item) > yieldPerSec(b, item) ? a : b));
  let guard = 0;
  while (have(item) < qty && guard++ < 200) {
    const batches = Math.min(200, Math.ceil((qty - have(item)) / Math.max(perAction(src, item), 0.05)));
    for (const c of src.in) obtain(c.item, c.qty * batches, depth + 1);
    run(src.id, () => have(item) >= qty);
  }
}

function train(skill, target, depth = 0) {
  let guard = 0;
  while (lvl(skill) < target && guard++ < 2000) {
    const open = actionsForSkill(skill).filter(a => lvl(skill) >= a.level && !a.gear);
    const ok = open.filter(a => supplyable(a));
    const pool = ok.length ? ok : [open.reduce((b, a) => (a.level < b.level ? a : b))];
    const best = pool.reduce((b, a) => (trueRate(a) > trueRate(b) ? a : b));
    const before = lvl(skill);
    const toNext = Math.ceil((xpForLevel(before + 1) - state.skills[skill].xp) / Math.max(1, xpGain(best, getMods(state, best))));
    for (const c of best.in) obtain(c.item, c.qty * Math.min(150, toNext), depth);
    run(best.id, () => lvl(skill) > before || lvl(skill) >= target, best.in.length ? Infinity : 30 * 60_000);
  }
}

function tools() {
  for (const t of TOOL_TYPES) {
    const cur = state.tools[t.skill] ? ITEM_BY_ID[state.tools[t.skill]].tool.tier : 0;
    const best = actionsForSkill('enchanting')
      .filter(a => ITEM_BY_ID[a.out[0]?.item]?.tool?.skill === t.skill && lvl('enchanting') >= a.level && supplyable(a))
      .map(a => ({ a, tier: ITEM_BY_ID[a.out[0].item].tool.tier })).filter(x => x.tier > cur).sort((x, y) => y.tier - x.tier)[0];
    if (!best) continue;
    for (const c of best.a.in) obtain(c.item, c.qty);
    run(best.a.id, () => have(best.a.out[0].item) >= 1);
    equipTool(state, best.a.out[0].item);
  }
}

// ---------- Combat ----------
function bestSpell(monster) {
  const st = getCombatStats(state);
  return SPELLS.filter(sp => sp.level <= st.level)
    .map(sp => ({ sp, dps: expectedHit(state, st, sp.id, monster) / sp.cast }))
    .sort((a, b) => b.dps - a.dps)[0].sp;
}

function supplies(monster) {
  const spell = bestSpell(monster);
  const L = lvl('spellcasting');
  for (const r of spell.runes) if (have(r.item) < r.qty * 60) obtain(r.item, r.qty * (500 + 40 * L));
  state.rotation = [spell.id, null, null];
  // best food the player can make without training for it
  const cookable = FOODS.filter(f => lvl('cooking') >= f[3] && sourcesOf(f[0]).some(s => lvl(s.skill) >= s.level));
  const food = cookable.length ? cookable[cookable.length - 1] : FOODS[0];
  const id = cookedId(food[0]);
  if (state.foodId && have(state.foodId) >= 10) return;       // finish what is in the bag before cooking something better
  obtain(id, 80 + 4 * L);
  state.foodId = id;
}

// Fight one monster until `until()` is true. Returns false if it killed us twice in a row.
function fight(monster, until, maxMs = Infinity) {
  let died = 0, used = 0;
  supplies(monster);
  startCombat(state, monster.id);
  while (!until() && used < maxMs) {
    const sum = tick('combat'); used += STEP;
    if (sum.died) { deaths++; if (++died >= 2) return false; supplies(monster); startCombat(state, monster.id); }
    else if (!state.combat) startCombat(state, monster.id);
    const sp = SPELL_BY_ID[state.rotation[0]];
    if (used % (10 * STEP) === 0 || sp.runes.some(r => have(r.item) < r.qty * 20) || have(state.foodId) < 10) { supplies(monster); startCombat(state, monster.id); }
  }
  return true;
}

// The strongest ordinary monster we can farm without dying, searching downwards from the newest zone.
function farm(until, maxMs = Infinity) {
  const list = ZONES.filter(z => !z.asc && zoneUnlocked(state, z.id)).flatMap(z => zoneMonsters(z.id).filter(m => !m.boss)).reverse();
  for (const m of list) {
    if (m.level > lvl('spellcasting') + 3) continue;
    if (fight(m, until, maxMs)) return m;
  }
  fight(list[list.length - 1], until, maxMs);
  return list[list.length - 1];
}

function fightFor(item, qty) {
  const z = ZONES.find(zz => zz.essence === item || zz.reagent === item);
  if (!z || !zoneUnlocked(state, z.id)) throw new Error(`Cannot get ${item} yet`);
  for (const m of zoneMonsters(z.id).filter(x => !x.boss)) if (fight(m, () => have(item) >= qty)) return;
  farm(() => lvl('spellcasting') >= z.level + 3);            // too weak for this zone: level up first
  fight(zoneMonsters(z.id)[0], () => have(item) >= qty);
}

function gearUp(zone) {
  const t = zone.tier;
  train('enchanting', Math.min(99, CRAFT_LEVELS[t - 1] + 8));
  tools();
  for (const slot of SLOTS) {
    const a = ACTION_BY_ID[`craft_t${t}_${slot.id}`], cur = state.equip[slot.id];
    if (cur && GEAR_BY_ID[cur.base].tier >= t) continue;
    for (const c of a.in) obtain(c.item, c.qty);
    const n = state.bag.length;
    run(a.id, () => state.bag.length > n);
    const made = state.bag.filter(g => g.base === `t${t}_${slot.id}`).sort((x, y) => y.rarity - x.rarity)[0];
    if (made && lvl('spellcasting') >= GEAR_BY_ID[made.base].level) equipGear(state, made.uid);
  }
}

// ---------- The run ----------
console.log('Wyrmspire whole-game simulator\n');
console.log('milestone                               hours   Spellcasting  total lvl  deaths  hours fighting / skilling');
const line = name => console.log(`${name.padEnd(38)} ${hrs(clock).padStart(6)} ${String(lvl('spellcasting')).padStart(14)} ${String(totalLevel(state)).padStart(10)} ${String(deaths).padStart(7)}   ${hrs(spent.combat)} / ${hrs(spent.skilling)}`);
const t0 = Date.now();

for (const zone of ZONES.filter(z => !z.asc).slice(0, MAX_ZONES)) {
  if (zone.index > 0) line(`${zone.name} opens`);
  if (lvl('spellcasting') < zone.level) farm(() => lvl('spellcasting') >= zone.level);
  gearUp(zone);
  if (!QUIET) line(`  ${zone.name}: tier ${zone.tier} gear worn`);
  const boss = zoneBoss(zone.id);
  let tries = 0;
  while (!(state.kills[boss.id] > 0) && tries++ < 40) {
    const need = Math.min(99, boss.level - 2 + tries * 2);
    farm(() => zoneKills(state, zone.id) >= COMBAT.bossKillsToUnlock && lvl('spellcasting') >= need);
    if (zoneKills(state, zone.id) < COMBAT.bossKillsToUnlock) fight(zoneMonsters(zone.id)[0], () => zoneKills(state, zone.id) >= COMBAT.bossKillsToUnlock);
    fight(boss, () => state.kills[boss.id] > 0, 20 * STEP);
  }
  if (!QUIET) line(`  ${boss.name} defeated`);
}
line('All seven bosses defeated');
console.log(`\nPets hatched: ${state.pets.length} · talents spent: ${Object.values(state.talents).reduce((a, b) => a + b, 0)} · quest steps claimed: ${Object.values(state.quests).reduce((a, q) => a + q.step, 0)}`);
console.log('Skill levels: ' + Object.keys(state.skills).map(k => `${k} ${lvl(k)}`).join(', '));
console.log('Hours by skill: ' + Object.entries(bySkill).map(([k, v]) => `${k} ${hrs(v)}`).join(', '));
console.log(`(sim took ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
