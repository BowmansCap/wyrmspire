// Headless player. Runs the real engine with a simple greedy policy and reports
// how long each milestone takes:   node tools/sim.js [--targets 10,25,50,75,99] [--no-gear]
//
// Policy: raise every live skill to each target in turn. For a skill, do the action
// with the best XP per second once the time to gather its materials is counted; gather missing materials with the
// best unlocked source (training the source skill first if nothing is unlocked).
// With gear on (default) it also crafts and equips each tool tier and keeps the best
// affordable potion running, so the numbers reflect a player using the systems.
import { newState } from '../js/state.js';
import { SKILLS, isSkillLive } from '../js/data/skills.js';
import { ACTIONS, ACTION_BY_ID, actionsForSkill } from '../js/data/actions.js';
import { ITEM_BY_ID, TOOL_TYPES } from '../js/data/items.js';
import { xpGain } from '../js/data/formulas.js';
import { startAction, processTime, skillLevel, totalLevel, canStart, equipTool, equipBuff } from '../js/engine/actions.js';
import { getMods, actionDurationMs, masteryLevel, poolPct } from '../js/engine/mods.js';

const args = process.argv.slice(2);
const arg = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const TARGETS = arg('--targets', '5,10,25,50,75,99').split(',').map(Number);
const USE_GEAR = !args.includes('--no-gear');
const STEP = 60_000;

// Seeded random so runs are repeatable
let seed = 12345;
const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

const state = newState(0);
let clock = 0;
const spent = {};                       // skill -> ms spent with one of its actions running
const firsts = {};

function run(actionId, until, maxMs = Infinity) {
  if (state.active?.id !== actionId) { if (!startAction(state, actionId).ok) return false; }
  const skill = ACTION_BY_ID[actionId].skill;
  let used = 0;
  while (!until() && used < maxMs) {
    const sum = processTime(state, STEP, rng);
    clock += STEP; used += STEP; spent[skill] = (spent[skill] || 0) + STEP;
    if (sum.unlocks.length && firsts.unlock == null) firsts.unlock = clock;
    if (!state.active) return until();
  }
  return true;
}

const lvl = skill => skillLevel(state, skill);
const xpPerSec = a => xpGain(a, getMods(state, a)) / (actionDurationMs(a, state) / 1000);

// Expected amount of `item` per second from an action
function yieldPerSec(a, item) {
  const o = a.out.find(x => x.item === item), r = a.rare.find(x => x.item === item);
  return ((o ? o.qty : 0) + (r ? r.chance : 0)) / (actionDurationMs(a, state) / 1000);
}
// Seconds needed to get one of an item, counting the time to gather what it is made from
function secondsFor(item, depth = 0) {
  if (depth > 5) return Infinity;
  let best = Infinity;
  for (const s of sourcesOf(item)) {
    if (lvl(s.skill) < s.level) continue;
    const per = (actionDurationMs(s, state) / 1000 + s.in.reduce((n, c) => n + c.qty * secondsFor(c.item, depth + 1), 0));
    const o = s.out.find(x => x.item === item), r = s.rare.find(x => x.item === item);
    best = Math.min(best, per / ((o ? o.qty : 0) + (r ? r.chance : 0)));
  }
  return best;
}
// XP per second of an action once the time to gather its materials is counted
const trueRate = a => xpGain(a, getMods(state, a)) / (actionDurationMs(a, state) / 1000 + a.in.reduce((n, c) => n + c.qty * secondsFor(c.item), 0));
const sourcesOf = item => ACTIONS.filter(a => a.out.some(o => o.item === item) || a.rare.some(r => r.item === item));

function obtain(item, qty, depth = 0) {
  if ((state.bank[item] || 0) >= qty || depth > 6) return;
  const all = sourcesOf(item);
  if (!all.length) throw new Error(`Nothing produces ${item}`);
  let usable = all.filter(a => lvl(a.skill) >= a.level);
  if (!usable.length) {                                   // train towards the easiest source
    const easiest = all.reduce((b, a) => (a.level < b.level ? a : b));
    train(easiest.skill, easiest.level, depth + 1);
    usable = [easiest];
  }
  const src = usable.reduce((b, a) => (yieldPerSec(a, item) > yieldPerSec(b, item) ? a : b));
  while ((state.bank[item] || 0) < qty) {
    for (const c of src.in) obtain(c.item, c.qty * Math.min(200, Math.ceil((qty - (state.bank[item] || 0)) / (src.out[0]?.qty || 1))), depth + 1);
    run(src.id, () => (state.bank[item] || 0) >= qty);
  }
}

// Can every input be gathered with what is unlocked right now?
const supplyable = (a, depth = 0) => depth < 5 && a.in.every(c => sourcesOf(c.item).some(s => lvl(s.skill) >= s.level && supplyable(s, depth + 1)));

function gearUp() {
  if (!USE_GEAR) return;
  for (const t of TOOL_TYPES) {
    const cur = state.tools[t.skill] ? ITEM_BY_ID[state.tools[t.skill]].tool.tier : 0;
    const best = actionsForSkill('enchanting')
      .filter(a => ITEM_BY_ID[a.out[0]?.item]?.tool?.skill === t.skill && lvl('enchanting') >= a.level && supplyable(a))
      .map(a => ({ a, tier: ITEM_BY_ID[a.out[0].item].tool.tier })).filter(x => x.tier > cur).sort((x, y) => y.tier - x.tier)[0];
    if (!best) continue;
    for (const c of best.a.in) obtain(c.item, c.qty);
    run(best.a.id, () => (state.bank[best.a.out[0].item] || 0) >= 1);
    equipTool(state, best.a.out[0].item);
  }
}

function keepPotion() {
  if (!USE_GEAR) return;
  // Keep a Sage's Brew style XP potion topped up if any are in the bank (the sim does not farm potions).
  state.buffs.potion.forEach((b, i) => {
    if (b) return;
    const pick = Object.keys(state.bank).find(id => ITEM_BY_ID[id].buff?.slot === 'potion' && !state.buffs.potion.some(x => x?.id === id));
    if (pick) equipBuff(state, pick, i);
  });
}

function train(skill, target, depth = 0) {
  while (lvl(skill) < target) {
    const open = actionsForSkill(skill).filter(a => lvl(skill) >= a.level);
    const ok = open.filter(a => supplyable(a));
    const pool = ok.length ? ok : [open.reduce((b, a) => (a.level < b.level ? a : b))];
    const best = pool.reduce((b, a) => (trueRate(a) > trueRate(b) ? a : b));
    const before = lvl(skill);
    if (best.in.length) {
      for (const c of best.in) obtain(c.item, c.qty * 150, depth);
    }
    keepPotion();
    run(best.id, () => lvl(skill) > before || lvl(skill) >= target, best.in.length ? Infinity : 30 * 60_000);
  }
}

const hours = ms => (ms / 3600_000).toFixed(1).padStart(7);
const live = SKILLS.filter(s => isSkillLive(s) && actionsForSkill(s.id).length);
console.log(`Wyrmspire simulator · gear ${USE_GEAR ? 'on' : 'off'} · ${live.length} skills\n`);
console.log('Target  ' + live.map(s => s.name.slice(0, 7).padStart(8)).join('') + '   total h');
const t0 = Date.now();
for (const target of TARGETS) {
  for (const s of live) {
    if (s.id === 'enchanting' || lvl('enchanting') >= target) gearUp();
    train(s.id, target);
  }
  gearUp();
  const row = live.map(s => hours(spent[s.id] || 0).padStart(8));
  console.log(`Lv ${String(target).padEnd(4)} ${row.join('')}   ${hours(clock)}`);
}
console.log('\n(each row: hours spent in each skill by the time EVERY skill reached that level; gathering');
console.log(' columns include time spent gathering materials for the crafting skills)');
console.log(`First new action unlocked after ${(firsts.unlock / 1000).toFixed(0)}s`);
console.log(`Total level ${totalLevel(state)} · ${state.stats.actions.toLocaleString()} actions · sim took ${((Date.now() - t0) / 1000).toFixed(1)}s`);

// Mastery snapshot
const m = live.map(s => {
  const acts = actionsForSkill(s.id), lv = acts.map(a => masteryLevel(state, a.id));
  return `${s.name}: best mastery ${Math.max(...lv)}, pool ${(poolPct(state, s.id) * 100).toFixed(0)}%`;
});
console.log('\nMastery at the end\n  ' + m.join('\n  '));
console.log('\nTools: ' + (Object.values(state.tools).map(id => ITEM_BY_ID[id].name).join(', ') || 'none'));
