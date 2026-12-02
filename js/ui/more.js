// More: stats, save tools, plus the placeholder screens for later stages.
import { game, replaceState, save } from '../game.js';
import { newState, exportState, importState, wipeState } from '../state.js';
import { totalLevel } from '../engine/actions.js';
import { offlineCapMs } from '../data/formulas.js';
import { special } from '../engine/stats.js';
import { h, tile, fmt, fmtTime, sheet, confirmSheet, toast } from './dom.js';
import { talentsFree } from '../engine/talents.js';
import { questsReady } from '../engine/quests.js';
import { navigate } from './app.js';
import { online } from '../net/online.js';

const stat = (label, ref) => h('div.stat', h('span', label), ref);

export const morePage = {
  title: 'More',
  render(root) {
    this.r = { total: h('b'), time: h('b'), actions: h('b'), items: h('b'), gold: h('b') };
    this.r.talents = h('div.sub'); this.r.quests = h('div.sub'); this.r.asc = h('div.sub'); this.r.online = h('div.sub');
    const link = (page, name, color, glyph, sub) => h('button.card', { onclick: () => navigate(page) }, tile(color, glyph, 'lg'), h('div.grow', h('div.name', name, h('span.lvl', 'Open ›')), sub));
    root.append(
      link('online', 'Online', '#6ac4e0', '◎', this.r.online),
      link('quests', 'Quests', '#f0c04a', '!', this.r.quests),
      link('talents', 'Talents', '#5ac4c0', '✦', this.r.talents),
      link('ascension', 'Ascension', '#b0a0ff', '▲', this.r.asc),
      h('h3.group', 'Your wizard'),
      h('div.panel',
        stat('Total level', this.r.total), stat('Time spent training', this.r.time),
        stat('Actions completed', this.r.actions), stat('Items gathered', this.r.items),
        stat('Gold earned', this.r.gold), stat('Offline progress cap', h('b', fmtTime(offlineCapMs(special(game.state, 'offlineHours')))))),
      h('h3.group', 'Save'),
      h('div.panel',
        h('p.sub', 'Your game saves on this device every 10 seconds. Go online (above) to also keep a cloud save and move between devices.'),
        h('div.row',
          h('button.btn', { onclick: () => { save(); toast('Saved'); } }, 'Save now'),
          h('button.btn', { onclick: () => this.exportSave() }, 'Export'),
          h('button.btn', { onclick: () => this.importSave() }, 'Import')),
        h('button.btn.danger.wide', { onclick: () => confirmSheet('Delete save?', 'This wipes all progress on this device. It cannot be undone.', 'Delete everything', () => { wipeState(); replaceState(newState()); toast('Save deleted'); }, true) }, 'Delete save')),
      h('h3.group', 'About'),
      h('div.panel', h('p.sub', 'Wyrmspire · version 1.0. Every sprite is drawn in code. Works offline once it has loaded.')));
    this.update();
  },
  update() {
    const s = game.state;
    this.r.total.textContent = totalLevel(s);
    const free = talentsFree(s), ready = questsReady(s);
    this.r.online.textContent = !online.configured ? 'Not set up in this copy of the game' : online.status === 'ready' ? `Signed in as ${online.player.name} · ranks, trading, guild boss` : 'Leaderboards, trading with friends, the weekly guild boss';
    this.r.talents.textContent = free > 0 ? `${free} point${free > 1 ? 's' : ''} to spend` : 'Three branches of permanent bonuses';
    this.r.quests.textContent = ready > 0 ? `${ready} reward${ready > 1 ? 's' : ''} to claim · ${fmt(s.marks)} Guild Marks` : `Stories, daily tasks and the guild shop · ${fmt(s.marks)} Guild Marks`;
    this.r.asc.textContent = s.ascensions ? `Ascended ${s.ascensions} time${s.ascensions > 1 ? 's' : ''} · ${s.shards} shards` : 'A fresh start for permanent power, at total level 750';
    this.r.time.textContent = fmtTime(s.playTimeMs);
    this.r.actions.textContent = fmt(s.stats.actions);
    this.r.items.textContent = fmt(s.stats.itemsGathered);
    this.r.gold.textContent = fmt(s.stats.goldEarned);
  },
  exportSave() {
    const txt = exportState(game.state);
    const area = h('textarea.code', { readOnly: true, value: txt, rows: 6 });
    sheet('Export save', [
      h('p.sub', 'Copy this text and keep it somewhere safe.'), area,
      h('button.btn.primary.wide', { onclick: async () => {
        try { await navigator.clipboard.writeText(txt); toast('Copied'); } catch { area.select(); toast('Select and copy the text'); }
      } }, 'Copy'),
    ]);
  },
  importSave() {
    const area = h('textarea.code', { rows: 6, placeholder: 'Paste a save here' });
    const close = sheet('Import save', [
      h('p.sub', 'This replaces the save on this device.'), area,
      h('button.btn.primary.wide', { onclick: () => {
        try { const st = importState(area.value); close(); replaceState(st); toast('Save imported'); }
        catch { toast('That text is not a valid save'); }
      } }, 'Import'),
    ]);
  },
};

export const lockedPage = (title, stage, text) => ({
  title,
  render(root) {
    root.append(h('div.locked-page', h('div.lock-glyph', '🔒'), h('h2', title), h('p', text), h('p.sub', `Arrives in build stage ${stage}.`)));
  },
  update() {},
});
