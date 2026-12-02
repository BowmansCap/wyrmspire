// Quick engine checks: node tools/test-engine.js
import assert from 'node:assert/strict';
import { newState, migrate, exportState, importState } from '../js/state.js';
import { xpForLevel, levelForXp } from '../js/data/formulas.js';
import { ACTIONS, ACTION_BY_ID } from '../js/data/actions.js';
import { ITEM_BY_ID } from '../js/data/items.js';
import { SKILL_BY_ID } from '../js/data/skills.js';
import { startAction, processTime, skillLevel, sellItem, equipBuff, equipTool, spendPool } from '../js/engine/actions.js';
import { getMods, masteryLevel } from '../js/engine/mods.js';
import { applyAway } from '../js/engine/offline.js';

// XP curve
assert.equal(xpForLevel(2), 83);
assert.equal(xpForLevel(99), 13034431);
assert.equal(levelForXp(82), 1);
assert.equal(levelForXp(83), 2);
assert.equal(levelForXp(1e9), 99);

// Data integrity
for (const a of ACTIONS) {
  assert.ok(SKILL_BY_ID[a.skill], `skill for ${a.id}`);
  for (const o of [...a.out, ...a.rare, ...a.in]) assert.ok(ITEM_BY_ID[o.item], `item ${o.item} in ${a.id}`);
}
assert.equal(new Set(ACTIONS.map(a => a.id)).size, ACTIONS.length, 'duplicate action id');

// Live ticks and one big jump give the same result
const rng = () => 0.999;
const a = newState(0), b = newState(0);
startAction(a, 'gather_marshleaf'); startAction(b, 'gather_marshleaf');
for (let i = 0; i < 6000; i++) processTime(a, 100, rng);
processTime(b, 600_000, rng);
assert.deepEqual(a.bank, b.bank);
assert.equal(a.skills.herbalism.xp, b.skills.herbalism.xp);
assert.equal(b.bank.marshleaf, 200);
assert.equal(b.skills.herbalism.xp, 2000);

// Locked actions cannot start
assert.equal(startAction(newState(0), 'mine_dragonglass').ok, false);

// Offline cap
const c = newState(0);
startAction(c, 'mine_copper');
const sum = applyAway(c, 20 * 3600_000, rng);
assert.ok(sum.actions >= 12 * 3600 / 3, 'mastery only ever speeds things up');
assert.equal(sum.overCapMs, 8 * 3600_000);
assert.ok(sum.levels.mining.to > 1 && sum.unlocks.includes('mine_mana_shard'));
assert.equal(applyAway(c, -5000), null);

// Selling and save round trip
const before = c.bank.copper_ore;
assert.equal(sellItem(c, 'copper_ore', 10), 20);
assert.equal(c.bank.copper_ore, before - 10);
assert.deepEqual(importState(exportState(c)), migrate(JSON.parse(JSON.stringify(c))));

// Crafting: uses inputs and stops when they run out
const d = newState(0);
d.bank.marshleaf = 10;
startAction(d, 'brew_gatherers_tonic');
const ds = processTime(d, 3600_000, rng);
assert.equal(d.bank.gatherers_tonic, 3);
assert.equal(d.bank.marshleaf, 1);
assert.equal(d.active, null);
assert.match(ds.stopped, /Marshleaf/);

// Potion: equips, speeds up gathering only, burns one charge per helped action, refills from the bank
assert.ok(equipBuff(d, 'gatherers_tonic', 0));
assert.equal(d.bank.gatherers_tonic, 2);
assert.ok(getMods(d, ACTION_BY_ID.gather_marshleaf).time < 1);
assert.equal(getMods(d, ACTION_BY_ID.brew_gatherers_tonic).time, 1);
startAction(d, 'gather_marshleaf');
processTime(d, 61 * 2880, rng);
assert.equal(d.buffs.potion[0].charges, 59);
assert.equal(d.bank.gatherers_tonic, 1);

// Tool
d.bank.sickle_t2 = 1;
assert.ok(equipTool(d, 'sickle_t2'));
assert.equal(d.tools.herbalism, 'sickle_t2');
assert.ok(Math.abs(getMods(d, ACTION_BY_ID.gather_marshleaf).time - (1 - 0.04 - 0.08)) < 1e-9);

// Mastery pool spend
d.pool.herbalism = 1000;
const ml = masteryLevel(d, 'gather_marshleaf');
assert.ok(spendPool(d, 'gather_marshleaf'));
assert.equal(masteryLevel(d, 'gather_marshleaf'), ml + 1);

// Every crafting input can be produced by something
const produced = new Set(ACTIONS.flatMap(a => [...a.out, ...a.rare].map(o => o.item)));
for (const a of ACTIONS) for (const c of a.in) assert.ok(produced.has(c.item), `no source for ${c.item}`);

// First-unlock pacing: seconds of the level 1 action to reach the level 3 unlock
const secs = Math.ceil(xpForLevel(3) / ACTION_BY_ID.gather_marshleaf.xp) * ACTION_BY_ID.gather_marshleaf.time;
assert.ok(secs < 120, `first unlock takes ${secs}s`);
console.log(`All engine checks passed. First unlock after ${secs}s; 12h of copper gives mining level ${skillLevel(c, 'mining')}.`);
