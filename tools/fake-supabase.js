// A pretend Supabase client kept in memory, for trying the Online screens without a project.
// Only loads on localhost with ?fake in the address:  http://localhost:8377/?fake
// It imitates the shape of supabase-js calls the game makes; it does not test the real database
// (tools/test-sql.mjs does that).
const me = { id: 'me-1', name: null };
const now = () => new Date().toISOString();
const tables = {
  players: [{ id: 'p2', name: 'Morwen' }, { id: 'p3', name: 'Thistle' }],
  saves: [],
  profiles: [
    { player_id: 'p2', name: 'Morwen', total_level: 412, ascensions: 1, rating: 640, levels: { mining: 61, spellcasting: 58 }, skill_xp: { mining: 320000, spellcasting: 240000 },
      gear: { staff: { base: 't4_staff', rarity: 2 }, robe: { base: 'd3_robe', rarity: 3 } }, pet: { family: 'dragon', form: 'a', element: 'frost', level: 31 }, stats: { kills: 18230, playHours: 96.5, hatched: 7 } },
    { player_id: 'p3', name: 'Thistle', total_level: 188, ascensions: 0, rating: 150, levels: { mining: 30, spellcasting: 27 }, skill_xp: { mining: 14000, spellcasting: 10000 },
      gear: {}, pet: null, stats: { kills: 900, playHours: 11, hatched: 1 } },
  ],
  boss_records: [{ player_id: 'p2', boss_id: 'grukk', ms: 41200, players: { name: 'Morwen' } }],
  trades: [{ id: 1, from_player: 'p2', to_player: 'me-1', from_name: 'Morwen', to_name: 'You', item: 'iron_ore', qty: 40, status: 'pending', created_at: now() }],
  trade_limits: [],
  feed: [{ name: 'Morwen', kind: 'dragon_egg', detail: 'found a Frost Dragon Egg', created_at: now() }, { name: 'Thistle', kind: 'boss_kill', detail: 'defeated Grukk the Warchief', created_at: now() }],
};
const guild = { week: 1, boss: 'frost_wyrm', hp: 250000, max_hp: 400000, attacks: 3, mine: 0, rewards: [] };
let session = null, tradeId = 2;

function query(table) {
  let rows = [...tables[table]], single = false;
  const q = {
    select: () => q,
    eq: (col, v) => { rows = rows.filter(r => r[col] === v); return q; },
    in: (col, list) => { rows = rows.filter(r => list.includes(r[col])); return q; },
    order: (col, { ascending = true } = {}) => {
      const get = r => col.includes('->') ? Number(r[col.split('->')[0]]?.[col.split('->')[1]] || 0) : r[col];
      rows.sort((a, b) => (get(a) > get(b) ? 1 : get(a) < get(b) ? -1 : 0) * (ascending ? 1 : -1)); return q;
    },
    limit: n => { rows = rows.slice(0, n); return q; },
    maybeSingle: () => { single = true; return q; },
    upsert: row => { const i = tables[table].findIndex(r => r.player_id === row.player_id); if (i >= 0) tables[table][i] = row; else tables[table].push(row); return Promise.resolve({ error: null }); },
    then: (ok, bad) => Promise.resolve({ data: single ? rows[0] || null : rows, error: null }).then(ok, bad),
  };
  return q;
}

const fail = msg => ({ data: null, error: { message: msg } });
const rpcs = {
  my_player: () => (me.name ? me.id : null),
  claim_name: ({ p_name }) => {
    if (!/^[A-Za-z0-9_]{3,16}$/.test(p_name)) throw 'bad_name';
    if (tables.players.some(p => p.name.toLowerCase() === p_name.toLowerCase())) throw 'name_taken';
    me.name = p_name; tables.players.push({ id: me.id, name: p_name }); return me.id;
  },
  new_recovery_code: () => 'A1B2C3D4E5F60718',
  recover_account: () => null,
  submit_profile: ({ p }) => {
    const row = { player_id: me.id, name: me.name, total_level: 10, ascensions: p.ascensions, rating: p.rating, levels: {}, skill_xp: p.xp, gear: p.gear, pet: p.pet, stats: p.stats };
    const i = tables.profiles.findIndex(r => r.player_id === me.id); if (i >= 0) tables.profiles[i] = row; else tables.profiles.push(row);
  },
  submit_boss_time: ({ p_boss, p_ms }) => { tables.boss_records.push({ player_id: me.id, boss_id: p_boss, ms: p_ms, players: { name: me.name } }); },
  send_trade: ({ p_to, p_item, p_qty }) => {
    const to = tables.players.find(p => p.name.toLowerCase() === p_to.toLowerCase());
    if (!to) throw 'no_such_player';
    tables.trades.push({ id: tradeId++, from_player: me.id, to_player: to.id, from_name: me.name, to_name: to.name, item: p_item, qty: p_qty, status: 'pending', created_at: now() });
    return tradeId - 1;
  },
  respond_trade: ({ p_id, p_accept }) => { const t = tables.trades.find(x => x.id === p_id); if (!t || t.status !== 'pending') throw 'nothing_to_claim'; t.status = p_accept ? 'claimed' : 'declined'; return p_accept ? { item: t.item, qty: t.qty } : null; },
  reclaim_trade: ({ p_id }) => { const t = tables.trades.find(x => x.id === p_id); if (!t) throw 'nothing_to_claim'; t.status = 'returned'; return { item: t.item, qty: t.qty }; },
  guild_state: () => ({ week: guild.week, boss: guild.boss, hp: guild.hp, max_hp: guild.max_hp, killed: guild.hp <= 0, my_damage: guild.mine, attacks_left: guild.attacks,
    top: [{ name: 'Morwen', damage: 150000 }, ...(guild.mine ? [{ name: me.name, damage: guild.mine }] : [])], rewards: guild.rewards }),
  guild_boss_attack: () => {
    if (guild.attacks <= 0) throw 'no_attacks_left';
    const dmg = Math.min(guild.hp, 90000); guild.hp -= dmg; guild.mine += dmg; guild.attacks--;
    if (guild.hp <= 0) guild.rewards = [{ week: 1, marks: 40, egg: 'dragon_egg_frost' }];
    return { damage: dmg, hp: guild.hp, max_hp: guild.max_hp, killed: guild.hp <= 0, attacks_left: guild.attacks };
  },
  claim_guild_rewards: () => { const r = guild.rewards; guild.rewards = []; return { marks: r.reduce((n, x) => n + x.marks, 0), eggs: r.map(x => x.egg).filter(Boolean) }; },
  post_feed: ({ p_kind, p_detail }) => { tables.feed.unshift({ name: me.name, kind: p_kind, detail: p_detail, created_at: now() }); },
};

globalThis.WYRMSPIRE_FAKE = {
  auth: {
    getSession: async () => ({ data: { session } }),
    signInAnonymously: async () => { session = { user: { id: 'auth-1' } }; return { data: { session }, error: null }; },
  },
  from: query,
  rpc: async (name, params = {}) => { try { return { data: rpcs[name](params) ?? null, error: null }; } catch (e) { return fail(String(e)); } },
  _tables: tables,
};
