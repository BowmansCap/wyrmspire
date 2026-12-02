// Quick engine checks: node tools/test-engine.js
import assert from 'node:assert/strict';
import { newState, migrate, exportState, importState } from '../js/state.js';
import { xpForLevel, levelForXp } from '../js/data/formulas.js';
import { ACTIONS, ACTION_BY_ID } from '../js/data/actions.js';
import { ITEM_BY_ID } from '../js/data/items.js';
import { SKILL_BY_ID } from '../js/data/skills.js';
import { startAction, processTime, skillLevel, sellItem } from '../js/engine/actions.js';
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
assert.equal(sum.actions, 12 * 3600 / 3);
assert.equal(sum.overCapMs, 8 * 3600_000);
assert.ok(sum.levels.mining.to > 1 && sum.unlocks.includes('mine_mana_shard'));
assert.equal(applyAway(c, -5000), null);

// Selling and save round trip
const before = c.bank.copper_ore;
assert.equal(sellItem(c, 'copper_ore', 10), 20);
assert.equal(c.bank.copper_ore, before - 10);
assert.deepEqual(importState(exportState(c)), migrate(JSON.parse(JSON.stringify(c))));

// First-unlock pacing: seconds of the level 1 action to reach the level 3 unlock
const secs = Math.ceil(xpForLevel(3) / ACTION_BY_ID.gather_marshleaf.xp) * ACTION_BY_ID.gather_marshleaf.time;
assert.ok(secs < 120, `first unlock takes ${secs}s`);
console.log(`All engine checks passed. First unlock after ${secs}s; 12h of copper gives mining level ${skillLevel(c, 'mining')}.`);
