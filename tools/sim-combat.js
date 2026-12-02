// Combat balance report:   node tools/sim-combat.js [--minutes 30]
// For each zone, a wizard at the zone's level in a full Common set of that tier fights every
// monster with the best spell they know, with runes and food supplied. Shows how each fight goes.
import { newState } from '../js/state.js';
import { ZONES, zoneMonsters, zoneDungeon, MONSTER_BY_ID } from '../js/data/monsters.js';
import { SPELLS } from '../js/data/spells.js';
import { SLOTS } from '../js/data/gear.js';
import { FOODS, cookedId, ITEMS } from '../js/data/items.js';
import { xpForLevel } from '../js/data/formulas.js';
import { processTime } from '../js/engine/actions.js';
import { startCombat, startDungeon, expectedHit } from '../js/engine/combat.js';
import { getCombatStats } from '../js/engine/stats.js';

const args = process.argv.slice(2);
const MINUTES = +(args[args.indexOf('--minutes') + 1] || 30);
let seed = 777;
const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

function wizard(zone, gearTier = zone.tier, levelBonus = 0) {
  const s = newState(0); s.ascensions = 1;
  s.skills.spellcasting.xp = xpForLevel(Math.min(99, zone.level + levelBonus));
  for (const slot of SLOTS) s.equip[slot.id] = { uid: s.nextUid++, base: `t${Math.min(7, gearTier)}_${slot.id}`, rarity: 0, affixes: [] };
  for (const it of ITEMS) if (it.id.endsWith('_rune')) s.bank[it.id] = 1e9;
  for (const zz of ZONES) { const ms = zoneMonsters(zz.id); s.kills[ms[0].id] = 50; s.kills[ms.find(m => m.boss).id] = 1; }   // everything unlocked
  const food = [...FOODS].reverse().find(f => f[3] <= zone.level + levelBonus) || FOODS[0];
  s.foodId = cookedId(food[0]);
  s.bank[s.foodId] = 1e9;
  return s;
}

function bestSpells(s, monster) {
  const st = getCombatStats(s);
  return SPELLS.filter(sp => sp.level <= st.level)
    .map(sp => ({ id: sp.id, dps: expectedHit(s, st, sp.id, monster) / sp.cast }))
    .sort((a, b) => b.dps - a.dps);
}

function fight(zone, monster, gearTier, levelBonus = 0) {
  const s = wizard(zone, gearTier, levelBonus);
  s.rotation = [bestSpells(s, monster)[0].id, null, null];
  const food0 = s.bank[s.foodId];
  let kills = 0, deaths = 0, xp = 0, ms = 0;
  const total = MINUTES * 60_000;
  startCombat(s, monster.id);
  while (ms < total) {
    const sum = processTime(s, 60_000, rng);
    ms += 60_000;
    kills += sum.kills[monster.id] || 0;
    xp += sum.xp.spellcasting || 0;
    if (sum.died) { deaths++; startCombat(s, monster.id); }
  }
  const h = total / 3600_000;
  return { kills, deaths, xpH: xp / h, foodH: (food0 - s.bank[s.foodId]) / h, killS: kills ? total / 1000 / kills : Infinity, spell: s.rotation[0] };
}

const pad = (v, n) => String(v).padStart(n);
console.log(`Combat balance · ${MINUTES} min per fight · full Common set of the zone's tier, level = zone level, best spell\n`);
for (const z of ZONES) {
  const s0 = wizard(z), st = getCombatStats(s0);
  console.log(`${z.name} (level ${z.level}) · HP ${st.maxHp} · Spell Power ${Math.round(st.sp)} · Ward ${Math.round(st.ward)}`);
  console.log('  monster                   lvl     hp  maxhit  spell       s/kill  xp/h   food/h deaths | in last tier\'s gear: s/kill deaths');
  for (const m of zoneMonsters(z.id)) {
    // unlock everything for the test wizard
    const run = (tier, lb) => { const r = fight(z, m, tier, lb); return r; };
    const a = run(z.tier, m.boss ? 8 : 0), b = z.tier > 1 ? run(z.tier - 1, m.boss ? 8 : 0) : null;
    console.log(`  ${(m.name + (m.boss ? ' *' : '')).padEnd(24)} ${pad(m.level, 4)} ${pad(m.maxHp, 6)} ${pad(m.maxHit, 7)}  ${a.spell.padEnd(10)} ${pad(a.killS.toFixed(1), 7)} ${pad(Math.round(a.xpH), 6)} ${pad(Math.round(a.foodH), 7)} ${pad(a.deaths, 6)} | ${b ? pad(b.killS.toFixed(1), 22) + pad(b.deaths, 7) : ''}`);
  }
  // Dungeon: same wizard, a few levels up, 20 runs' worth of time
  const d = zoneDungeon(z.id), s = wizard(z, z.tier, 10);
  s.kills[zoneMonsters(z.id).find(m => m.boss).id] = 1;
  s.rotation = [bestSpells(s, MONSTER_BY_ID[d.boss])[0].id, bestSpells(s, MONSTER_BY_ID[d.waves[0]])[0].id, null];
  let clears = 0, deaths = 0, ms = 0;
  startDungeon(s, d.id);
  while (ms < 4 * 3600_000) {
    const sum = processTime(s, 60_000, rng); ms += 60_000;
    clears += sum.dungeonClears;
    if (sum.died) { deaths++; startDungeon(s, d.id); }
  }
  console.log(`  Dungeon ${d.name} at level ${z.level + 10}: ${clears} clears, ${deaths} deaths in 4h, best run ${s.records[d.id] ? (s.records[d.id] / 1000).toFixed(0) + 's' : '-'}\n`);
}
console.log('* boss, fought 8 levels above the zone level');
