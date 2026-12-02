// Quick engine checks: node tools/test-engine.js
import assert from 'node:assert/strict';
import { newState, migrate, exportState, importState } from '../js/state.js';
import { xpForLevel, levelForXp } from '../js/data/formulas.js';
import { ACTIONS, ACTION_BY_ID } from '../js/data/actions.js';
import { ITEM_BY_ID } from '../js/data/items.js';
import { SKILL_BY_ID } from '../js/data/skills.js';
import { startAction, processTime, skillLevel, sellItem, equipBuff, equipTool, spendPool } from '../js/engine/actions.js';
import { getMods, masteryLevel } from '../js/engine/mods.js';
import { MONSTERS, MONSTER_BY_ID, ZONES, DUNGEONS } from '../js/data/monsters.js';
import { SPELLS } from '../js/data/spells.js';
import { startCombat } from '../js/engine/combat.js';
import { getCombatStats } from '../js/engine/stats.js';
import { equipGear, enchantGear, salvageGear } from '../js/engine/gear.js';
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
const produced = new Set([
  ...ACTIONS.flatMap(a => [...a.out, ...a.rare].map(o => o.item)),
  ...MONSTERS.flatMap(m => m.drops.map(d => d.item)), ...ZONES.map(z => z.essence),
]);
for (const a of ACTIONS) for (const c of a.in) assert.ok(produced.has(c.item), `no source for ${c.item}`);
for (const m of MONSTERS) for (const dr of m.drops) assert.ok(ITEM_BY_ID[dr.item], `unknown drop ${dr.item}`);
for (const sp of SPELLS) for (const rn of sp.runes) assert.ok(ITEM_BY_ID[rn.item], `unknown rune ${rn.item}`);
for (const dg of DUNGEONS) for (const id of [...dg.waves, dg.boss]) assert.ok(MONSTER_BY_ID[id], `unknown monster ${id}`);

// Combat: a fresh wizard beats goblins, gains XP and loot, and spends runes
const f = newState(0);
assert.ok(startCombat(f, 'goblin_runt').ok);
assert.equal(startCombat(f, 'grukk').ok, false, 'boss is locked at first');
assert.equal(startCombat(f, 'dire_wolf').ok, false, 'zone 2 is locked at first');
let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const fs1 = processTime(f, 10 * 60_000, rnd);
assert.ok(fs1.kills.goblin_runt > 20, `only ${fs1.kills.goblin_runt} kills`);
assert.ok(f.skills.spellcasting.xp > 0 && f.gold > 0 && (f.bank.arcane_rune || 0) < 300);
assert.equal(fs1.died, null);
// Live ticks and one jump agree for combat too
const g1 = newState(0), g2 = newState(0);
let s1 = 9, s2 = 9; const r1 = () => (s1 = (s1 * 1664525 + 1013904223) >>> 0) / 4294967296, r2 = () => (s2 = (s2 * 1664525 + 1013904223) >>> 0) / 4294967296;
startCombat(g1, 'goblin_runt'); startCombat(g2, 'goblin_runt');
for (let i = 0; i < 3000; i++) processTime(g1, 100, r1, true);
processTime(g2, 300_000, r2);
assert.deepEqual(g1.kills, g2.kills);
assert.equal(g1.skills.spellcasting.xp, g2.skills.spellcasting.xp);
// A naked level 1 wizard dies to a boss and loses nothing
const dz = newState(0); dz.kills.goblin_runt = 50; dz.bank.copper_ore = 5;
startCombat(dz, 'grukk');
const dsum = processTime(dz, 600_000, rnd);
assert.equal(dsum.died?.monster, 'grukk');
assert.equal(dz.active, null); assert.equal(dz.bank.copper_ore, 5);
// Gear: craft, equip, stats, salvage, enchant
const gs = newState(0);
Object.assign(gs.bank, { copper_ore: 100, essence_t1: 100, arcane_rune: 500, cut_gem: 20 });
gs.skills.enchanting.xp = 5000;
assert.ok(startAction(gs, 'craft_t1_staff').ok);
processTime(gs, 60_000, rnd);
assert.ok(gs.bag.length >= 5, 'crafted staves land in the gear bag');
const spBefore = getCombatStats(gs).sp;
assert.ok(equipGear(gs, gs.bag[0].uid).ok);
assert.ok(getCombatStats(gs).sp >= spBefore + 6);
const piece = gs.equip.staff; piece.rarity = 1; piece.affixes = [{ id: 'hp', value: 8 }];
gs.skills.enchanting.xp = 5000;
assert.ok(enchantGear(gs, piece.uid, 'rerollOne', 0, rnd).ok);
assert.notEqual(piece.affixes[0].id, 'hp');
const r0 = piece.rarity; let tries = 0;
while (piece.rarity === r0 && tries++ < 20) enchantGear(gs, piece.uid, 'upgrade', 0, rnd);
assert.equal(piece.rarity, r0 + 1); assert.equal(piece.affixes.length, 2);
const ess = gs.bank.essence_t1; salvageGear(gs, gs.bag[0].uid);
assert.ok(gs.bank.essence_t1 > ess);

// ---------- Stage 4: pets, talents, quests, Ascension ----------
{
  const { incubate, petLevel, assignDuty, evolvePet, feedPet, findPet, petXpFor, setActivePet } = await import('../js/engine/pets.js');
  const { learn, canLearn, talentsFree, respec, potionSlotCount } = await import('../js/engine/talents.js');
  const { questView, claimQuest, ensureDaily, claimDaily, buyShop } = await import('../js/engine/quests.js');
  const { ascend, canAscend, buyPerk } = await import('../js/engine/ascension.js');
  const { EGGS, FAMILIES, nextForms } = await import('../js/data/pets.js');
  const { QUEST_CHAINS } = await import('../js/data/quests.js');
  const { TALENT_NODES } = await import('../js/data/talents.js');
  const { special } = await import('../js/engine/stats.js');

  // data integrity
  for (const [id, e] of Object.entries(EGGS)) { assert.ok(ITEM_BY_ID[id], `egg item ${id}`); for (const f of e.families) assert.ok(FAMILIES[f], f); }
  for (const c of QUEST_CHAINS) for (const st of c.steps) {
    for (const [item] of st.reward.items || []) assert.ok(ITEM_BY_ID[item], `quest reward ${item}`);
    if (st.type === 'gain') assert.ok(ITEM_BY_ID[st.item], `quest item ${st.item}`);
    if (st.type === 'kill') assert.ok(MONSTER_BY_ID[st.monster], `quest monster ${st.monster}`);
  }
  assert.equal(new Set(TALENT_NODES.map(n => n.id)).size, TALENT_NODES.length);

  // hatch an egg while idle; the first pet becomes the companion
  const p = newState(0); p.bank.mottled_egg = 2;
  assert.ok(incubate(p, 'mottled_egg').ok);
  assert.ok(!incubate(p, 'mottled_egg').ok, 'one incubator to start with');
  const hs = processTime(p, 11 * 60000, rnd);
  assert.equal(p.pets.length, 1); assert.equal(hs.hatched.length, 1); assert.equal(p.activePet, p.pets[0].uid);
  assert.ok(p.skills.taming.xp >= 60);
  // the hatch quest sees it only when it is the current step
  const pet = p.pets[0];
  // pet fights and earns XP
  p.kills.goblin_runt = 0;
  startCombat(p, 'goblin_runt');
  processTime(p, 120_000, rnd);
  assert.ok(pet.xp > 0, 'pet earns XP from kills');
  // gather duty runs in the background, even while fighting
  setActivePet(p, null);
  assert.ok(assignDuty(p, pet.uid, 'gather_marshleaf').ok);
  const before = p.bank.marshleaf || 0;
  processTime(p, 600_000, rnd);
  assert.ok((p.bank.marshleaf || 0) >= before + 30, 'duty pet gathers at a fifth of your speed');
  assert.ok(!setActivePet(p, pet.uid), 'a pet on duty cannot also fight');
  // treats and evolution
  p.bank.royal_treat = 50; feedPet(p, pet.uid, 'royal_treat', 50);
  assert.ok(petLevel(pet) >= 20);
  const form = nextForms(pet.family, 'base')[0];
  assert.ok(!evolvePet(p, pet.uid, form).ok, 'evolving needs materials');
  Object.assign(p.bank, { essence_t2: 15, hatching_tonic: 3 });
  assert.ok(evolvePet(p, pet.uid, form).ok); assert.equal(findPet(p, pet.uid).form, form);
  pet.xp = petXpFor(60) * 2; assert.equal(petLevel(pet), 60);

  // talents: points from total level, row gates, either/or, respec
  const t = newState(0);
  assert.equal(talentsFree(t), 1, 'one point at total level 10');
  for (const k of Object.keys(t.skills)) t.skills[k].xp = xpForLevel(30);
  assert.equal(talentsFree(t), 30);
  assert.ok(!canLearn(t, 'quick_casting').ok, 'row 2 is gated');
  for (let i = 0; i < 5; i++) { assert.ok(learn(t, 'focus').ok); assert.ok(learn(t, 'precision').ok); }
  assert.ok(Math.abs(getCombatStats(t).allDmg - 0.10) < 1e-9);
  assert.ok(learn(t, 'quick_casting').ok);
  for (let i = 0; i < 5; i++) learn(t, 'rune_thrift');
  for (let i = 0; i < 4; i++) learn(t, 'quick_casting');
  assert.ok(learn(t, 'pyromancer').ok); assert.ok(!learn(t, 'cryomancer').ok, 'one school only');
  const speed0 = getMods(t, ACTION_BY_ID.mine_copper).time;
  t.talents = { swift_hands: 5 };
  assert.ok(getMods(t, ACTION_BY_ID.mine_copper).time < speed0);
  t.gold = 0; assert.ok(!respec(t).ok); t.gold = 1e6; assert.ok(respec(t).ok); assert.equal(talentsFree(t), 30);
  t.talents = { brewmaster: 1 }; assert.equal(potionSlotCount(t), 3);

  // quests: progress, claim, perk reward
  const q = newState(0);
  startCombat(q, 'goblin_runt'); q.equip.staff = { uid: 999, base: 't1_staff', rarity: 0, affixes: [] };
  processTime(q, 1200_000, rnd);
  let v = questView(q)[0];
  assert.ok(v.ready, 'ten goblin runts'); const gold0 = q.gold;
  assert.ok(claimQuest(q, 'warrens')); assert.equal(q.gold, gold0 + 50);
  assert.equal(questView(q)[0].index, 1);
  q.quests.warrens = { step: 6, n: 1 };
  assert.ok(claimQuest(q, 'warrens').perk); assert.equal(special(q, 'incubators'), 1);
  assert.ok(questView(q)[0].done);
  // dailies and the shop
  assert.ok(ensureDaily(q, 5 * 86400000)); assert.ok(!ensureDaily(q, 5 * 86400000 + 5));
  assert.equal(q.daily.tasks.length, 3);
  q.daily.tasks[0].have = q.daily.tasks[0].n;
  assert.ok(claimDaily(q, 0)); assert.ok(!claimDaily(q, 0));
  q.marks = 100; assert.ok(buyShop(q, 'hourglass').ok); assert.equal(special(q, 'offlineHours'), 1);

  // Ascension: resets levels and bank, keeps pets and mastery
  const as = newState(0);
  assert.ok(!canAscend(as));
  for (const k of Object.keys(as.skills)) as.skills[k].xp = xpForLevel(80);
  as.pets.push({ uid: 5, family: 'wolf', form: 'base', xp: 100 }); as.mastery.mine_copper = 500; as.bank.copper_ore = 9; as.gold = 77;
  const res = ascend(as);
  assert.ok(res.ok && res.shards >= 2);
  assert.equal(skillLevel(as, 'mining'), 1); assert.equal(as.gold, 0); assert.equal(as.bank.copper_ore, undefined);
  assert.equal(as.pets.length, 1); assert.equal(as.mastery.mine_copper, 500); assert.equal(as.ascensions, 1);
  assert.ok(buyPerk(as, 'wisdom').ok);
  assert.ok(getMods(as, ACTION_BY_ID.mine_copper).xp > 1.02);
  // old saves pick up the new fields
  const old = migrate({ skills: {}, kills: {}, buffs: { potion: [null, null, { id: 'haste_potion', charges: 3 }] } });
  assert.deepEqual(old.pets, []); assert.equal(old.buffs.potion.length, 3);
}

// First-unlock pacing: seconds of the level 1 action to reach the level 3 unlock
const secs = Math.ceil(xpForLevel(3) / ACTION_BY_ID.gather_marshleaf.xp) * ACTION_BY_ID.gather_marshleaf.time;
assert.ok(secs < 120, `first unlock takes ${secs}s`);
console.log(`All engine checks passed. First unlock after ${secs}s; 12h of copper gives mining level ${skillLevel(c, 'mining')}.`);
