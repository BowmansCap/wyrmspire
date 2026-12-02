// Online screen: account, leaderboards, trading, the weekly guild boss and the activity feed.
import { game } from '../game.js';
import { SKILLS } from '../data/skills.js';
import { ITEMS, ITEM_BY_ID } from '../data/items.js';
import { MONSTERS, DUNGEONS } from '../data/monsters.js';
import { GEAR_BY_ID, RARITIES, SLOTS } from '../data/gear.js';
import { online, explain, goOnline, recover, recoveryCode, newRecoveryCode, syncNow, loadBoard, loadProfile, loadTrades, tradesLeftToday,
  sendTrade, respondTrade, reclaimTrade, guildState, guildAttack, claimGuildRewards, loadFeed, localSummary, useCloud, keepLocal } from '../net/online.js';
import { petForm } from '../engine/stats.js';
import { h, tile, itemTile, shapeTile, petTile, fmt, fmtTime, toast, sheet } from './dom.js';
import { fmtSecs } from './text.js';

const TABS = [['account', 'Account'], ['ranks', 'Ranks'], ['trade', 'Trade'], ['guild', 'Guild boss'], ['feed', 'Feed']];
const GUILD_NAMES = { fire_wyrm: 'Pyraxis, the Fire Wyrm', frost_wyrm: 'Glacivar, the Frost Wyrm', arcane_wyrm: 'Aetherion, the Arcane Wyrm', nature_wyrm: 'Verdantha, the Nature Wyrm', shadow_wyrm: 'Umbrath, the Shadow Wyrm' };
const GUILD_COLORS = { fire: '#e0603c', frost: '#9ad8f0', arcane: '#6ac4e0', nature: '#6fae4a', shadow: '#9a6ad0' };
const ago = t => { const m = Math.max(0, Date.now() - new Date(t).getTime()); return m < 60000 ? 'just now' : `${fmtTime(m)} ago`; };
const itemLabel = (item, qty) => item === 'gold' ? `${fmt(qty)} gold` : `${fmt(qty)} ${ITEM_BY_ID[item]?.name || item}`;
const tradeTile = item => item === 'gold' || !ITEM_BY_ID[item] ? itemTile('gold', 'lg') : itemTile(item, 'lg');

let tab = 'account', board = 'total';

export const onlinePage = {
  title: 'Online', back: 'more',
  render(root) {
    this.root = root;
    this.body = h('div.col');
    this.tabs = h('div.row.wrap', TABS.map(([id, label]) => h('button.btn.small', { dataset: { t: id }, onclick: () => { tab = id; this.draw(); } }, label)));
    root.append(this.tabs, this.body);
    this.draw();
  },
  update() { if (tab === 'account' && this.sig !== this.accountSig()) this.draw(); },
  accountSig() { return [online.status, online.player?.name, online.lastSync, online.lastError, !!online.conflict].join(); },
  draw() {
    for (const b of this.tabs.children) b.classList.toggle('primary', b.dataset.t === tab);
    this.sig = this.accountSig();
    const ready = online.status === 'ready';
    if (!online.configured) return this.body.replaceChildren(h('div.panel',
      h('p', 'Online features are switched off in this copy of the game.'),
      h('p.sub', 'Whoever hosts the game needs to create a free Supabase project and paste its URL and anon key into js/net/config.js. The README has the steps. Everything else works offline.')));
    if (!ready || tab === 'account') return this.account();
    this.token = {};                                   // ignore answers that arrive after the tab changed
    const token = this.token;
    this.body.replaceChildren(h('p.sub', 'Loading…'));
    const done = fn => async (...a) => { try { const kids = await fn(...a); if (this.token === token) this.body.replaceChildren(...[kids].flat().filter(Boolean)); } catch (e) { if (this.token === token) this.body.replaceChildren(h('p.warn', explain(e))); } };
    ({ ranks: done(() => this.ranks()), trade: done(() => this.trade()), guild: done(() => this.guild()), feed: done(() => this.feed()) })[tab]();
  },

  // ----- Account -----
  account() {
    const kids = [];
    if (online.status === 'connecting') kids.push(h('p.sub', 'Connecting…'));
    else if (online.status === 'error') kids.push(h('div.panel', h('p.warn', online.lastError || 'Could not connect.'), h('p.sub', 'The game keeps working offline and will try again next time you open it.')));
    else if (online.status === 'signed-out') {
      const name = h('input.field', { placeholder: 'Wizard name', maxLength: 16, autocapitalize: 'off', autocomplete: 'off' });
      const rname = h('input.field', { placeholder: 'Wizard name', maxLength: 16, autocapitalize: 'off', autocomplete: 'off' });
      const rcode = h('input.field', { placeholder: 'Recovery code', maxLength: 24, autocapitalize: 'characters', autocomplete: 'off' });
      const busy = fn => async e => { const b = e.currentTarget; b.disabled = true; try { await fn(); } catch (err) { toast(explain(err)); } b.disabled = false; this.draw(); };
      kids.push(
        h('div.panel', h('h3', 'Go online'),
          h('p.sub', 'Pick a name to appear on leaderboards, trade with friends and fight the guild boss. No email or password. Names are 3 to 16 letters, numbers or underscores.'),
          name, h('button.btn.primary.wide', { onclick: busy(async () => { await goOnline(name.value.trim()); toast('You are online', 'level'); }) }, 'Go online')),
        h('div.panel', h('h3', 'Already have a wizard?'),
          h('p.sub', 'Enter the name and the recovery code from your other device to carry on here.'),
          rname, rcode, h('button.btn.wide', { onclick: busy(async () => { if (!await recover(rname.value.trim(), rcode.value.trim())) toast('Wrong name or code'); else toast('Welcome back', 'level'); }) }, 'Recover')));
    } else {
      const code = recoveryCode();
      kids.push(
        h('div.panel', h('div.label', 'Signed in as'), h('div.big', online.player.name),
          h('p.sub', online.lastSync ? `Cloud save sent ${ago(online.lastSync)}. It is sent every two minutes and when you leave.` : 'Cloud save not sent yet.'),
          online.lastError && h('p.warn', online.lastError),
          h('button.btn.wide', { onclick: async e => { e.currentTarget.disabled = true; toast(await syncNow() ? 'Synced' : online.lastError || 'Could not sync'); this.draw(); } }, 'Sync now')),
        h('div.panel', h('h3', 'Recovery code'),
          h('p.sub', 'Write this down. With your name and this code you can move to a new phone or get your wizard back after clearing your browser.'),
          h('div.code-box', code ? code.replace(/(.{4})/g, '$1 ').trim() : 'Not stored on this device'),
          h('div.row',
            code && h('button.btn', { onclick: async () => { try { await navigator.clipboard.writeText(code); toast('Copied'); } catch { toast('Copy it by hand'); } } }, 'Copy'),
            h('button.btn', { onclick: async () => { try { await newRecoveryCode(); toast('New code made. The old one no longer works.'); } catch (e) { toast(explain(e)); } this.draw(); } }, 'Make a new code'))));
    }
    this.body.replaceChildren(...kids.filter(Boolean));
  },

  // ----- Leaderboards -----
  async ranks() {
    const bosses = [...MONSTERS.filter(m => m.boss || m.dboss).map(m => [m.id, m.name]), ...DUNGEONS.map(d => [d.id, d.name])];
    const pick = h('select.field', { onchange: e => { board = e.target.value; this.draw(); } },
      h('option', { value: 'total' }, 'Total level'), h('option', { value: 'ascensions' }, 'Ascensions'),
      h('optgroup', { label: 'Skills' }, SKILLS.map(s => h('option', { value: 'skill:' + s.id }, s.name))),
      h('optgroup', { label: 'Fastest kills and clears' }, bosses.map(([id, name]) => h('option', { value: 'boss:' + id }, name))));
    pick.value = board;
    const rows = await loadBoard(board);
    return [pick,
      !rows.length && h('p.sub', 'Nobody is on this board yet.'),
      ...rows.map((r, i) => h('button.card' + (r.id === online.player.id ? '.active' : ''), { onclick: () => this.profile(r.id) },
        tile(i < 3 ? '#f0c04a' : '#4a4460', i + 1, 'lg'),
        h('div.grow', h('div.name', r.name, h('span.lvl', board.startsWith('boss:') ? fmtSecs(r.value) : r.value)), r.sub && h('div.sub', r.sub))))];
  },
  async profile(id) {
    const body = h('div.col', h('p.sub', 'Loading…'));
    sheet('Wizard', body);
    try {
      const p = await loadProfile(id);
      if (!p) return body.replaceChildren(h('p.sub', 'This wizard has not shared a profile yet.'));
      const pet = p.pet && { family: p.pet.family, form: p.pet.form, element: p.pet.element || undefined };
      body.replaceChildren(...[
        h('div.big', p.name), h('p.sub', `Total level ${p.total_level} · combat rating ${fmt(p.rating)}${p.ascensions ? ` · ascended ${p.ascensions}×` : ''}`),
        h('p.sub', `${fmt(p.stats?.kills || 0)} kills · ${p.stats?.playHours || 0} hours played · ${p.stats?.hatched || 0} eggs hatched`),
        h('h3.group', 'Skills'),
        h('div.statgrid', SKILLS.map(s => h('div.stat', h('span', s.name), h('b', p.levels?.[s.id] ?? 1)))),
        h('h3.group', 'Companion'),
        pet ? h('div.row', petTile(pet, 'lg'), h('div', h('div.name', petForm(pet).name), h('div.sub', `Level ${p.pet.level}`))) : h('p.sub', 'No companion'),
        h('h3.group', 'Gear'),
        ...SLOTS.map(sl => {
          const g = p.gear?.[sl.id], base = g && GEAR_BY_ID[g.base];
          return h('div.stat', h('span', sl.name), base ? h('b', { style: `color:${RARITIES[g.rarity]?.color || '#fff'}` }, base.name) : h('span.sub', 'Empty'));
        }),
      ]);
    } catch (e) { body.replaceChildren(h('p.warn', explain(e))); }
  },

  // ----- Trading -----
  async trade() {
    const s = game.state, [t, left] = [await loadTrades(), await tradesLeftToday()];
    const act = fn => async e => { e.currentTarget.disabled = true; try { await fn(); } catch (err) { toast(explain(err)); } this.draw(); };
    const to = h('input.field', { placeholder: "Friend's wizard name", maxLength: 16, autocapitalize: 'off', autocomplete: 'off' });
    const item = h('select.field', h('option', { value: 'gold' }, `Gold (${fmt(s.gold)})`),
      ITEMS.filter(i => s.bank[i.id] > 0).map(i => h('option', { value: i.id }, `${i.name} (${fmt(s.bank[i.id])})`)));
    const qty = h('input.field', { type: 'number', min: 1, value: 1, inputMode: 'numeric' });
    return [
      h('div.panel', h('h3', 'Send a gift'),
        h('p.sub', `You can send ${left} more today (5 a day). Items in your bank and gold can be sent; worn gear cannot. How much a friend can receive at once grows with their total level.`),
        to, item, qty,
        h('button.btn.primary.wide', { disabled: left <= 0, onclick: act(async () => { await sendTrade(to.value.trim(), item.value, Math.floor(+qty.value)); toast('Sent', 'level'); }) }, 'Send')),
      h('h3.group', 'Waiting for you'),
      !t.incoming.length && h('p.sub', 'Nothing right now.'),
      ...t.incoming.map(x => h('div.card', tradeTile(x.item), h('div.grow', h('div.name', itemLabel(x.item, x.qty)), h('div.sub', `From ${x.from_name} · ${ago(x.created_at)}`),
        h('div.row', h('button.btn.primary.small', { onclick: act(async () => { const g = await respondTrade(x.id, true); toast(`Received ${itemLabel(g.item, g.qty)}`, 'level'); }) }, 'Accept'),
          h('button.btn.small', { onclick: act(() => respondTrade(x.id, false)) }, 'Decline'))))),
      h('h3.group', 'Sent by you'),
      !t.outgoing.length && h('p.sub', 'Nothing waiting.'),
      ...t.outgoing.map(x => h('div.card', tradeTile(x.item), h('div.grow', h('div.name', itemLabel(x.item, x.qty)),
        h('div.sub', `To ${x.to_name} · ${x.status === 'declined' ? 'declined' : 'not answered yet'} · ${ago(x.created_at)}`),
        h('button.btn.small', { onclick: act(async () => { const g = await reclaimTrade(x.id); toast(`Took back ${itemLabel(g.item, g.qty)}`); }) }, 'Take it back')))),
    ];
  },

  // ----- Guild boss -----
  async guild() {
    const g = await guildState(), element = g.boss.split('_')[0];
    const act = fn => async e => { e.currentTarget.disabled = true; try { await fn(); } catch (err) { toast(explain(err)); } this.draw(); };
    return [
      h('div.panel',
        h('div.row', shapeTile('dragon', GUILD_COLORS[element] || '#c44a4a', 'xl'), h('div.grow', h('div.label', 'This week'), h('div.name', GUILD_NAMES[g.boss] || g.boss),
          h('div.bar.hp.enemy', h('i', { style: `width:${Math.max(0, g.hp / g.max_hp) * 100}%` })),
          h('div.sub', g.killed ? 'Defeated! A new wyrm arrives next week.' : `${fmt(g.hp)} / ${fmt(g.max_hp)} HP`))),
        h('p.sub', 'Everyone shares one boss. You get 3 attacks a day; the server works out the damage from your combat rating. If the group kills it, everyone who helped gets Guild Marks and a chance at a dragon egg, weighted by damage.'),
        h('button.btn.primary.wide', { disabled: g.killed || g.attacks_left <= 0, onclick: act(async () => { const r = await guildAttack(); toast(r.killed ? `Killing blow! ${fmt(r.damage)} damage` : `You hit for ${fmt(r.damage)}`, 'level'); }) },
          g.killed ? 'Defeated' : `Attack (${g.attacks_left} left today)`),
        h('p.sub', `Your damage this week: ${fmt(g.my_damage)}`)),
      g.rewards.length ? h('div.panel', h('h3', 'Rewards waiting'),
        h('p.sub', g.rewards.map(r => `${r.marks} Guild Marks${r.egg ? ` and a ${ITEM_BY_ID[r.egg]?.name || 'dragon egg'}` : ''}`).join(' · ')),
        h('button.btn.primary.wide', { onclick: act(async () => { const r = await claimGuildRewards(); toast(`+${r.marks} Guild Marks${r.eggs?.length ? ' and a dragon egg!' : ''}`, 'level'); }) }, 'Collect')) : null,
      h('h3.group', 'Top raiders'),
      !g.top.length && h('p.sub', 'Nobody has attacked yet this week.'),
      ...g.top.map((r, i) => h('div.stat', h('span', `${i + 1}. ${r.name}`), h('b', fmt(r.damage)))),
    ];
  },

  // ----- Feed -----
  async feed() {
    const rows = await loadFeed();
    const glyph = { rare_drop: '✦', level_99: '99', ascension: '▲', boss_kill: '☠', dragon_egg: '◉' };
    return [!rows.length && h('p.sub', 'Nothing yet. Rare drops, level 99s, boss kills and ascensions show up here.'),
      ...rows.map(r => h('div.card', tile('#4a4460', glyph[r.kind] || '•', 'lg'), h('div.grow', h('div.name', r.name), h('div.sub', `${r.detail} · ${ago(r.created_at)}`))))];
  },
};

// Two saves disagree: let the player choose. Cannot be dismissed.
export function showConflict() {
  if (!online.conflict || document.querySelector('.conflict')) return;
  const mine = localSummary(), cloud = online.conflict.cloud;
  const card = (title, s, onclick, primary) => h('button.card', { onclick },
    tile(primary ? '#5ac4c0' : '#9a7af0', title[0], 'lg'),
    h('div.grow', h('div.name', title), h('div.sub', `Total level ${s.totalLevel} · ${fmtTime(s.playTimeMs)} played${s.ascensions ? ` · ascended ${s.ascensions}×` : ''}`),
      h('div.sub', `Last played ${new Date(s.savedAt).toLocaleString('en-GB')}`)));
  const close = sheet('Two different saves', h('div.col.conflict',
    h('p', 'The save in the cloud and the save on this device have both moved on. Which one do you want to keep?'),
    h('p.warn', 'The other one is replaced and cannot be brought back.'),
    card('This device', mine, async () => { close(); try { await keepLocal(); toast('Kept this device\'s save'); } catch (e) { toast(explain(e)); } }, true),
    card('Cloud save', cloud, () => { close(); useCloud(); toast('Loaded the cloud save'); })), { dismissable: false });
}
