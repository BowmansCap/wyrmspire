// "While you were gone" summary.
import { SKILL_BY_ID } from '../data/skills.js';
import { ITEM_BY_ID } from '../data/items.js';
import { ACTION_BY_ID } from '../data/actions.js';
import { h, tile, itemTile, fmt, fmtTime, sheet } from './dom.js';

export function showAwaySummary(sum) {
  const rows = [];
  rows.push(h('p', 'You were away for ', h('b', fmtTime(sum.awayMs)), '.'));
  if (sum.overCapMs > 0) rows.push(h('p.warn', `Offline progress is capped at ${fmtTime(sum.capMs)}, so ${fmtTime(sum.overCapMs)} did not count.`));
  if (sum.idle) {
    rows.push(h('p.sub', 'No action was running, so nothing was gained. Start one before you leave next time.'));
  } else {
    rows.push(h('p.sub', `${sum.actionName} × ${fmt(sum.actions)}`));
    for (const [id, xp] of Object.entries(sum.xp)) {
      const sk = SKILL_BY_ID[id], lv = sum.levels[id];
      rows.push(h('div.gain', tile(sk.color, sk.glyph), h('span.grow', sk.name, lv ? h('span.up', ` Lv ${lv.from} → ${lv.to}`) : ''), h('b', `+${fmt(xp)} XP`)));
    }
    for (const [id, qty] of Object.entries(sum.items)) {
      rows.push(h('div.gain', itemTile(id), h('span.grow', ITEM_BY_ID[id].name), h('b', `+${fmt(qty)}`)));
    }
    for (const [id, qty] of Object.entries(sum.used)) {
      rows.push(h('div.gain.used', itemTile(id), h('span.grow', ITEM_BY_ID[id].name), h('b', `−${fmt(qty)}`)));
    }
    const mups = Object.entries(sum.masteryUps);
    if (mups.length) rows.push(h('p.up', mups.map(([id, lv]) => `${ACTION_BY_ID[id].name} mastery ${lv}`).join(', ')));
    if (sum.buffsOut?.length) rows.push(h('p.warn', 'Ran out: ' + sum.buffsOut.map(id => ITEM_BY_ID[id].name).join(', ')));
    if (sum.unlocks.length) rows.push(h('p.up', 'Unlocked: ' + sum.unlocks.map(id => ACTION_BY_ID[id].name).join(', ')));
    if (sum.stopped) rows.push(h('p.warn', `Stopped early: ${sum.stopped}.`));
  }
  const close = sheet('While you were gone', [...rows, h('button.btn.primary.wide', { onclick: () => close() }, 'Continue')]);
}
