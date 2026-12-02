// Runs supabase/schema.sql in an in-memory Postgres (PGlite) and checks the rules hold.
//   npm install --no-save @electric-sql/pglite     (once; it is only needed for this test)
//   node tools/test-sql.mjs [path to a folder that has node_modules/@electric-sql/pglite]
// Supabase's auth schema and roles are stubbed, so this checks the SQL itself, not a live project.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const base = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
const require = createRequire(path.join(base, 'x.js'));
const { PGlite } = await import(pathToFileURL(require.resolve('@electric-sql/pglite')).href);
const read = f => readFileSync(new URL(`../supabase/${f}`, import.meta.url), 'utf8');

const db = new PGlite();
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
`);
await db.exec(read('schema.sql'));
await db.exec(read('game_data.sql'));
await db.exec(read('schema.sql'));                 // running it twice must be harmless

const U = { a: '00000000-0000-0000-0000-00000000000a', b: '00000000-0000-0000-0000-00000000000b', c: '00000000-0000-0000-0000-00000000000c' };
for (const id of Object.values(U)) await db.query('insert into auth.users values ($1)', [id]);

// Run SQL as a signed-in player
async function as(user, sql, params = []) {
  await db.exec(`reset role; select set_config('test.uid', '${U[user]}', false); set role authenticated;`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); }
}
const one = async (user, sql, params) => Object.values((await as(user, sql, params))[0])[0];
const fails = async (user, sql, params, why) => {
  await assert.rejects(as(user, sql, params), e => { assert.match(e.message, new RegExp(why), `expected ${why}, got: ${e.message}`); return true; });
};
const admin = async (sql, params = []) => (await db.query(sql, params)).rows;

// XP curve matches the game
assert.equal(await one('a', 'select public.xp_for_level(99)'), 13034431);
assert.equal(await one('a', 'select public.xp_for_level(2)'), 83);
assert.equal(await one('a', 'select public.level_for_xp(82)'), 1);
assert.equal(await one('a', 'select public.level_for_xp(83)'), 2);

// Names
const A = await one('a', `select public.claim_name('Alice')`);
await fails('b', `select public.claim_name('alice')`, [], 'name_taken');
await fails('b', `select public.claim_name('x')`, [], 'bad_name');
const B = await one('b', `select public.claim_name('Bob')`);
assert.equal(await one('a', 'select public.my_player()'), A);

// Saves: own row only
const save = bank => JSON.stringify({ gold: 5000, bank });
await as('a', `insert into public.saves (player_id, data, saved_at) values ($1, $2, now())`, [A, save({ marshleaf: 100, dragon_egg_fire: 1 })]);
await fails('a', `insert into public.saves (player_id, data, saved_at) values ($1, $2, now())`, [B, save({})], 'row-level security');
await as('b', `insert into public.saves (player_id, data, saved_at) values ($1, $2, now())`, [B, save({ copper_ore: 10 })]);
assert.equal((await as('a', 'select * from public.saves')).length, 1, 'a player sees only their own save');
assert.equal((await as('b', `update public.saves set data = '{}' where player_id = $1 returning 1`, [A])).length, 0, 'cannot update another save');
await as('a', `update public.saves set data = $2, saved_at = now() where player_id = $1`, [A, save({ marshleaf: 100, dragon_egg_fire: 1 })]);

// Everything else is read-only to players
for (const t of ['profiles', 'boss_records', 'trades', 'guild_boss', 'guild_boss_hits', 'guild_boss_rewards', 'feed', 'players', 'trade_limits', 'game_ids']) {
  await fails('a', `delete from public.${t}`, [], 'permission denied');
}
await fails('a', `insert into public.feed (player_id, name, kind, detail) values ($1, 'x', 'rare_drop', 'x')`, [A], 'permission denied');
await fails('a', 'select * from public.player_secrets', [], 'permission denied');
await fails('a', 'select public.settle_guild_boss(1)', [], 'permission denied');

// Profiles
const xp = n => JSON.stringify({ xp: { mining: n, spellcasting: 40000 }, gear: { staff: { base: 't1_staff', rarity: 2 } }, pet: { family: 'wolf', form: 'a1', level: 30 }, ascensions: 0, rating: 99999, stats: { kills: 12 } });
await as('a', 'select public.submit_profile($1)', [xp(5000)]);
let prof = (await as('b', 'select * from public.profiles where player_id = $1', [A]))[0];
assert.equal(prof.levels.mining, 20); assert.equal(prof.total_level, 20 + 40 + 8);
assert.equal(prof.rating, 20 + Math.trunc(0.3 * 40 * 40), 'rating capped by Spellcasting level');
await fails('a', 'select public.submit_profile($1)', [xp(9000000)], 'xp_too_fast');
await fails('a', 'select public.submit_profile($1)', [JSON.stringify({ xp: {}, gear: { staff: { base: 'sword_of_cheating' } } })], 'bad_gear');
await as('b', 'select public.submit_profile($1)', [JSON.stringify({ xp: { spellcasting: 2000 }, rating: 50 })]);

// Boss records only improve
await as('a', `select public.submit_boss_time('grukk', 60000)`);
await as('a', `select public.submit_boss_time('grukk', 90000)`);
assert.equal((await as('b', `select ms from public.boss_records where boss_id = 'grukk'`))[0].ms, 60000);
await fails('a', `select public.submit_boss_time('grukk', 5)`, [], 'bad_time');
await fails('a', `select public.submit_boss_time('nobody', 60000)`, [], 'bad_boss');

// Trading
await fails('a', `select public.send_trade('Bob', 'marshleaf', 500)`, [], 'not_enough');
await fails('a', `select public.send_trade('Bob', 'made_up_item', 1)`, [], 'not_tradable');
await fails('a', `select public.send_trade('Alice', 'marshleaf', 1)`, [], 'yourself');
await fails('a', `select public.send_trade('Bob', 'dragon_egg_fire', 1)`, [], 'too_valuable');
const t1 = await one('a', `select public.send_trade('Bob', 'marshleaf', 50)`);
assert.equal((await as('c', 'select * from public.trades')).length, 0, 'outsiders cannot see a trade');
await fails('a', 'select public.respond_trade($1, true)', [t1], 'nothing_to_claim');
assert.deepEqual(await one('b', 'select public.respond_trade($1, true)', [t1]), { item: 'marshleaf', qty: 50 });
await fails('b', 'select public.respond_trade($1, true)', [t1], 'nothing_to_claim');
await fails('a', 'select public.reclaim_trade($1)', [t1], 'nothing_to_claim');
const t2 = await one('a', `select public.send_trade('bob', 'gold', 100)`);
await as('b', 'select public.respond_trade($1, false)', [t2]);
assert.deepEqual(await one('a', 'select public.reclaim_trade($1)', [t2]), { item: 'gold', qty: 100 });
await fails('a', 'select public.reclaim_trade($1)', [t2], 'nothing_to_claim');
for (let i = 0; i < 3; i++) await as('a', `select public.send_trade('Bob', 'marshleaf', 1)`);
await fails('a', `select public.send_trade('Bob', 'marshleaf', 1)`, [], 'daily_limit');

// Guild boss
let g = await one('a', 'select public.guild_state()');
assert.equal(g.attacks_left, 3); assert.equal(g.hp, 30000);
const hit = await one('a', 'select public.guild_boss_attack()');
assert.ok(hit.damage >= 500 * 60 * 0.8 && hit.damage <= 500 * 60 * 1.2, `damage ${hit.damage} comes from the capped rating`);
if (!hit.killed) await as('a', 'select public.guild_boss_attack()');   // two hits of about 30,000 kill a 30,000 HP boss
g = await one('b', 'select public.guild_state()');
assert.ok(g.killed, 'boss is dead');
await fails('b', 'select public.guild_boss_attack()', [], 'already_dead');
const rew = await one('a', 'select public.claim_guild_rewards()');
assert.equal(rew.marks, 65, 'sole attacker gets 15 + 50 marks');
assert.equal((await one('a', 'select public.claim_guild_rewards()')).marks, 0, 'rewards are paid once');
// three attacks a day
await admin(`update public.guild_boss set hp = 100000000, max_hp = 100000000, killed_at = null, settled = false`);
await as('b', 'select public.guild_boss_attack()'); await as('b', 'select public.guild_boss_attack()'); await as('b', 'select public.guild_boss_attack()');
await fails('b', 'select public.guild_boss_attack()', [], 'no_attacks_left');
await fails('c', 'select public.guild_boss_attack()', [], 'no_player');

// Feed
await as('a', `select public.post_feed('rare_drop', 'found a Star Sapphire')`);
await fails('a', `select public.post_feed('spam', 'x')`, [], 'bad_kind');
for (let i = 0; i < 9; i++) await as('a', `select public.post_feed('rare_drop', 'x')`);
await fails('a', `select public.post_feed('rare_drop', 'x')`, [], 'slow_down');
assert.equal((await as('b', 'select * from public.feed')).length, 10);

// Recovery: device c takes over Alice with the code; wrong codes lock it
const code = await one('a', 'select public.new_recovery_code()');
assert.match(code, /^[0-9A-F]{16}$/);
for (let i = 0; i < 5; i++) assert.equal(await one('c', `select public.recover_account('Alice', 'WRONG')`), null);
await fails('c', `select public.recover_account('alice', $1)`, [code], 'locked');
await admin('update public.player_secrets set locked_until = null');
assert.equal(await one('c', `select public.recover_account('alice', $1)`, [code.toLowerCase().replace(/(.{4})/g, '$1-')]), A);
assert.equal(await one('c', 'select public.my_player()'), A);
assert.equal((await as('c', 'select * from public.saves')).length, 1, 'the recovered device can read the save');

console.log('All database checks passed.');
