// More: stats, save tools, plus the placeholder screens for later stages.
import { game, replaceState, save } from '../game.js';
import { newState, exportState, importState, wipeState } from '../state.js';
import { totalLevel } from '../engine/actions.js';
import { offlineCapMs } from '../data/formulas.js';
import { h, fmt, fmtTime, sheet, confirmSheet, toast } from './dom.js';

const stat = (label, ref) => h('div.stat', h('span', label), ref);

export const morePage = {
  title: 'More',
  render(root) {
    this.r = { total: h('b'), time: h('b'), actions: h('b'), items: h('b'), gold: h('b') };
    root.append(
      h('h3.group', 'Your wizard'),
      h('div.panel',
        stat('Total level', this.r.total), stat('Time spent training', this.r.time),
        stat('Actions completed', this.r.actions), stat('Items gathered', this.r.items),
        stat('Gold earned', this.r.gold), stat('Offline progress cap', h('b', fmtTime(offlineCapMs(game.state))))),
      h('h3.group', 'Save'),
      h('div.panel',
        h('p.sub', 'Your game saves on this device every 10 seconds. Cloud saves arrive with the online stage.'),
        h('div.row',
          h('button.btn', { onclick: () => { save(); toast('Saved'); } }, 'Save now'),
          h('button.btn', { onclick: () => this.exportSave() }, 'Export'),
          h('button.btn', { onclick: () => this.importSave() }, 'Import')),
        h('button.btn.danger.wide', { onclick: () => confirmSheet('Delete save?', 'This wipes all progress on this device. It cannot be undone.', 'Delete everything', () => { wipeState(); replaceState(newState()); toast('Save deleted'); }, true) }, 'Delete save')),
      h('h3.group', 'About'),
      h('div.panel', h('p.sub', 'Wyrmspire · build stage 2 of 6: eight gathering and crafting skills, mastery, potions, feasts and tools.')));
    this.update();
  },
  update() {
    const s = game.state;
    this.r.total.textContent = totalLevel(s);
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
