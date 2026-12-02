// Everything that talks to Supabase: sign-in, cloud saves, profiles, leaderboards, trades,
// the guild boss and the feed. The game never needs this module to play: every call fails soft.
import { SUPABASE, NET } from './config.js';
import { game, replaceState, save } from '../game.js';
import { migrate } from '../state.js';
import { SPELLS } from '../data/spells.js';
import { ITEM_BY_ID } from '../data/items.js';
import { MONSTER_BY_ID } from '../data/monsters.js';
import { SKILL_BY_ID } from '../data/skills.js';
import { GEAR_BY_ID } from '../data/gear.js';
import { totalLevel, addItem, skillLevel } from '../engine/core.js';
import { getCombatStats, activePet } from '../engine/stats.js';
import { expectedHit } from '../engine/combat.js';
import { petAttack, petLevel } from '../engine/pets.js';

const LS = { sync: 'wyrmspire.sync', code: 'wyrmspire.recovery', sent: 'wyrmspire.sent' };
const ls = {
  get: (k, d = null) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
};

export const online = {
  get configured() { return !!(SUPABASE.url && SUPABASE.anonKey) || !!globalThis.WYRMSPIRE_FAKE; },
  client: null,
  player: null,             // { id, name } once a name is claimed on this device
  status: 'off',            // off | connecting | signed-out | ready | error
  lastSync: 0,
  lastError: '',
  conflict: null,           // { cloud } when the player must choose between two saves
  onChange: () => {},
};

const MESSAGES = {
  name_taken: 'That name is taken.', bad_name: 'Names are 3 to 16 letters, numbers or underscores.',
  not_enough: 'Your cloud save does not show that many. Wait a moment for it to sync and try again.',
  not_tradable: 'That cannot be traded.', no_such_player: 'No player has that name.', cannot_trade_with_yourself: 'You cannot trade with yourself.',
  daily_limit: 'You have sent 5 trades today. The limit resets at midnight UTC.',
  too_valuable: 'That is worth more than this player can receive at their level.',
  nothing_to_claim: 'That trade is no longer available.', expired: 'That trade has expired.',
  no_attacks_left: 'You have used your 3 attacks for today.', already_dead: 'The guild boss is already dead. A new one arrives next week.',
  no_profile: 'Your profile has not synced yet. Try again in a moment.', locked: 'Too many wrong codes. Try again in an hour.',
  xp_too_fast: 'The server did not accept this progress.', slow_down: 'Too many posts. Try later.',
};
export function explain(error) {
  const msg = error?.message || String(error || '');
  for (const [k, v] of Object.entries(MESSAGES)) if (msg.includes(k)) return v;
  if (/fetch|network|Failed to/i.test(msg)) return 'No connection. The game keeps working offline.';
  return msg || 'Something went wrong.';
}

async function call(fn, params) {
  const { data, error } = await online.client.rpc(fn, params);
  if (error) throw error;
  return data;
}
const changed = () => online.onChange();

// ---------- Start-up ----------
export async function initOnline() {
  if (!online.configured) return;
  online.status = 'connecting'; changed();
  try {
    if (globalThis.WYRMSPIRE_FAKE) online.client = globalThis.WYRMSPIRE_FAKE;
    else {
      const { createClient } = await import(NET.library);
      online.client = createClient(SUPABASE.url, SUPABASE.anonKey);
    }
    const { data } = await online.client.auth.getSession();
    if (data?.session) await loadPlayer();
    online.status = online.player ? 'ready' : 'signed-out';
    if (online.player) await firstSync();
  } catch (e) {
    online.status = 'error'; online.lastError = explain(e);
  }
  changed();
}

async function loadPlayer() {
  const id = await call('my_player');
  if (!id) { online.player = null; return; }
  const { data, error } = await online.client.from('players').select('id, name').eq('id', id).maybeSingle();
  if (error) throw error;
  online.player = data;
}

async function ensureSession() {
  const { data } = await online.client.auth.getSession();
  if (data?.session) return;
  const res = await online.client.auth.signInAnonymously();
  if (res.error) throw res.error;
}

// ---------- Account ----------
export async function goOnline(name) {
  await ensureSession();
  await call('claim_name', { p_name: name });
  await loadPlayer();
  if (!ls.get(LS.code)) ls.set(LS.code, await call('new_recovery_code'));
  online.status = 'ready';
  await firstSync();
  changed();
}

export const recoveryCode = () => ls.get(LS.code);
export async function newRecoveryCode() {
  const code = await call('new_recovery_code');
  ls.set(LS.code, code);
  return code;
}

// On a new device: link it to an existing player. Returns false for a wrong name or code.
export async function recover(name, code) {
  await ensureSession();
  const id = await call('recover_account', { p_name: name, p_code: code });
  if (!id) return false;
  ls.set(LS.code, code.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  ls.set(LS.sync, null);
  await loadPlayer();
  online.status = 'ready';
  await firstSync();
  changed();
  return true;
}

// ---------- Cloud saves ----------
const summary = s => ({ totalLevel: totalLevel(s), playTimeMs: s.playTimeMs, savedAt: s.savedAt, ascensions: s.ascensions || 0 });
export const localSummary = () => summary(game.state);

async function fetchCloud() {
  const { data, error } = await online.client.from('saves').select('data, saved_at').eq('player_id', online.player.id).maybeSingle();
  if (error) throw error;
  return data ? { data: data.data, savedAt: new Date(data.saved_at).getTime() } : null;
}

// Decide what to do with the cloud save when this device comes online.
async function firstSync() {
  const cloud = await fetchCloud(), mark = ls.get(LS.sync), s = game.state;
  if (!cloud) return pushSave();
  if (mark && Math.abs(cloud.savedAt - mark.savedAt) < 1000) return pushSave();        // the cloud copy is the one this device sent
  const untouched = mark ? s.playTimeMs <= (mark.playTimeMs || 0) : s.playTimeMs < 60_000 && totalLevel(s) <= 10;
  if (untouched) return useCloud(cloud);                                                // nothing here to lose: newest wins
  online.conflict = { cloud: { ...summary(migrate(cloud.data)), savedAt: cloud.savedAt }, raw: cloud };
  changed();
}

export function useCloud(cloud = online.conflict?.raw) {
  if (!cloud) return;
  const st = migrate(cloud.data);
  st.savedAt = Date.now();                      // no offline progress for time this device did not play
  replaceState(st);
  ls.set(LS.sync, { savedAt: cloud.savedAt, playTimeMs: st.playTimeMs });
  online.conflict = null;
  changed();
}

export async function keepLocal() {
  online.conflict = null;
  await pushSave();
  changed();
}

export async function pushSave() {
  if (online.status !== 'ready' || online.conflict) return false;
  save();
  const s = game.state, at = new Date(s.savedAt).toISOString();
  const { error } = await online.client.from('saves').upsert(
    { player_id: online.player.id, data: s, saved_at: at, version: s.version, updated_at: new Date().toISOString() }, { onConflict: 'player_id' });
  if (error) throw error;
  ls.set(LS.sync, { savedAt: new Date(at).getTime(), playTimeMs: s.playTimeMs });
  online.lastSync = Date.now();
  return true;
}

// ---------- Profile, records, feed ----------
const DUMMY = { id: '_dummy', aff: {}, boss: false, dboss: false };
export function combatRating(state) {
  const st = getCombatStats(state);
  const best = Math.max(...SPELLS.filter(sp => sp.level <= st.level).map(sp => expectedHit(state, st, sp.id, DUMMY) / sp.cast * (1 + st.haste)));
  const pet = petAttack(state, st);
  return Math.round(best + (pet ? pet.dmg / (pet.ms / 1000) : 0));
}

function profilePayload(s) {
  const pet = activePet(s);
  return {
    xp: Object.fromEntries(Object.entries(s.skills).map(([k, v]) => [k, Math.floor(v.xp)])),
    gear: Object.fromEntries(Object.entries(s.equip).filter(([, g]) => g).map(([slot, g]) => [slot, { base: g.base, rarity: g.rarity }])),
    pet: pet ? { family: pet.family, form: pet.form, element: pet.element || null, level: petLevel(pet) } : null,
    ascensions: s.ascensions || 0,
    rating: combatRating(s),
    stats: { kills: s.stats.kills || 0, playHours: Math.round(s.playTimeMs / 360000) / 10, hatched: s.stats.hatched || 0 },
  };
}

async function pushRecords() {
  const sent = ls.get(LS.sent, {}), s = game.state;
  for (const [id, ms] of Object.entries(s.records)) {
    if (!isFinite(ms) || (sent[id] && sent[id] <= ms)) continue;
    try { await call('submit_boss_time', { p_boss: id, p_ms: Math.round(ms) }); sent[id] = ms; } catch { /* try again next sync */ }
  }
  ls.set(LS.sent, sent);
}

// Called on a timer and when the page is hidden.
export async function syncNow() {
  if (online.status !== 'ready' || online.conflict) return false;
  try {
    await pushSave();
    await call('submit_profile', { p: profilePayload(game.state) });
    await pushRecords();
    while (feedQueue.length) { const [kind, detail] = feedQueue.shift(); try { await call('post_feed', { p_kind: kind, p_detail: detail }); } catch { /* rate limited: drop it */ } }
    online.lastError = '';
  } catch (e) { online.lastError = explain(e); changed(); return false; }
  changed();
  return true;
}

// Things worth telling friends about, queued from the game loop.
const feedQueue = [];
export function noteSummary(sum, state) {
  if (online.status !== 'ready') return;
  for (const id of Object.keys(sum.items)) if (NET.feedItems.includes(id)) feedQueue.push([id.startsWith('dragon_egg') ? 'dragon_egg' : 'rare_drop', `found a ${ITEM_BY_ID[id].name}`]);
  for (const g of sum.gear) if (g.rarity >= 4) feedQueue.push(['rare_drop', `found ${GEAR_BY_ID[g.base].name}`]);
  for (const [id, lv] of Object.entries(sum.levels)) if (lv.to >= 99 && lv.from < 99) feedQueue.push(['level_99', `reached level 99 ${SKILL_BY_ID[id].name}`]);
  for (const id of Object.keys(sum.kills)) { const m = MONSTER_BY_ID[id]; if ((m.boss || m.dboss) && state.kills[id] === 1) feedQueue.push(['boss_kill', `defeated ${m.name}`]); }
  feedQueue.length = Math.min(feedQueue.length, 8);
}
export const noteAscension = n => { if (online.status === 'ready') feedQueue.push(['ascension', `ascended for the ${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'} time`]); };

export async function loadFeed() {
  const { data, error } = await online.client.from('feed').select('name, kind, detail, created_at').order('created_at', { ascending: false }).limit(40);
  if (error) throw error;
  return data;
}

// ---------- Leaderboards and profiles ----------
// board: 'total' | 'ascensions' | 'skill:<id>' | 'boss:<id>'
export async function loadBoard(board) {
  const c = online.client;
  let q;
  if (board === 'total') q = c.from('profiles').select('player_id, name, total_level, ascensions').order('total_level', { ascending: false }).limit(50);
  else if (board === 'ascensions') q = c.from('profiles').select('player_id, name, total_level, ascensions').order('ascensions', { ascending: false }).order('total_level', { ascending: false }).limit(50);
  else if (board.startsWith('skill:')) q = c.from('profiles').select('player_id, name, levels, skill_xp').order(`skill_xp->${board.slice(6)}`, { ascending: false }).limit(50);
  else q = c.from('boss_records').select('player_id, ms, players(name)').eq('boss_id', board.slice(5)).order('ms', { ascending: true }).limit(50);
  const { data, error } = await q;
  if (error) throw error;
  if (board.startsWith('skill:')) { const k = board.slice(6); return data.map(r => ({ id: r.player_id, name: r.name, value: `Lv ${r.levels?.[k] ?? 1}`, sub: `${Number(r.skill_xp?.[k] || 0).toLocaleString('en-GB')} XP` })); }
  if (board.startsWith('boss:')) return data.map(r => ({ id: r.player_id, name: r.players?.name || '?', value: r.ms }));
  if (board === 'ascensions') return data.map(r => ({ id: r.player_id, name: r.name, value: `${r.ascensions}`, sub: `Total level ${r.total_level}` }));
  return data.map(r => ({ id: r.player_id, name: r.name, value: `${r.total_level}`, sub: r.ascensions ? `Ascended ${r.ascensions}×` : '' }));
}

export async function loadProfile(playerId) {
  const { data, error } = await online.client.from('profiles').select('*').eq('player_id', playerId).maybeSingle();
  if (error) throw error;
  return data;
}

// ---------- Trading ----------
export async function loadTrades() {
  const { data, error } = await online.client.from('trades').select('*').in('status', ['pending', 'declined']).order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  const me = online.player.id;
  return { incoming: data.filter(t => t.to_player === me && t.status === 'pending'), outgoing: data.filter(t => t.from_player === me) };
}
export async function tradesLeftToday() {
  const day = new Date().toISOString().slice(0, 10);
  const { data } = await online.client.from('trade_limits').select('sent').eq('player_id', online.player.id).eq('day', day).maybeSingle();
  return 5 - (data?.sent || 0);
}

function receive(item, qty) {
  const s = game.state;
  if (item === 'gold') s.gold += qty; else addItem(s, item, qty);
  game.onChange();
}

export async function sendTrade(toName, item, qty) {
  const s = game.state;
  if ((item === 'gold' ? s.gold : s.bank[item] || 0) < qty) throw new Error('not_enough');
  await pushSave();                                   // the server checks the cloud save, so make it current
  await call('send_trade', { p_to: toName, p_item: item, p_qty: qty });
  if (item === 'gold') s.gold -= qty; else addItem(s, item, -qty);
  game.onChange();
  await pushSave();
}
export async function respondTrade(id, accept) {
  const got = await call('respond_trade', { p_id: id, p_accept: accept });
  if (got) { receive(got.item, got.qty); await pushSave(); }
  return got;
}
export async function reclaimTrade(id) {
  const got = await call('reclaim_trade', { p_id: id });
  if (got) { receive(got.item, got.qty); await pushSave(); }
  return got;
}

// ---------- Guild boss ----------
export const guildState = () => call('guild_state');
export async function guildAttack() {
  await call('submit_profile', { p: profilePayload(game.state) });     // attack with today's strength
  return call('guild_boss_attack');
}
export async function claimGuildRewards() {
  const got = await call('claim_guild_rewards');
  const s = game.state;
  s.marks += got.marks || 0;
  for (const egg of got.eggs || []) if (ITEM_BY_ID[egg]) addItem(s, egg, 1);
  game.onChange();
  if (got.marks || got.eggs?.length) await pushSave();
  return got;
}

export { skillLevel };
