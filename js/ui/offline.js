// "While you were gone" summary.
import { SKILL_BY_ID } from '../data/skills.js';
import { ITEM_BY_ID } from '../data/items.js';
import { ACTION_BY_ID } from '../data/actions.js';
import { MONSTER_BY_ID } from '../data/monsters.js';
import { h, tile, itemTile, monsterTile, gearTile, fmt, fmtTime, sheet } from './dom.js';
import { gearName, rarityOf } from './text.js';

export function showAwaySummary(sum) {
  const rows = [];
  rows.push(h('p', 'You were away for ', h('b', fmtTime(sum.awayMs)), '.'));
  if (sum.overCapMs > 0) rows.push(h('p.warn', `Offline progress is capped at ${fmtTime(sum.capMs)}, so ${fmtTime(sum.overCapMs)} did not count.`));
  if (sum.idle) {
    rows.push(h('p.sub', 'Nothing was running, so nothing was gained. Start an action or a fight before you leave next time.'));
  } else {
    rows.push(h('p.sub', !sum.actionName ? 'You were not doing anything yourself, but your pets kept working.' : sum.wasCombat ? sum.actionName : `${sum.actionName} × ${fmt(sum.actions)}`));
    if (sum.hatched?.length) rows.push(h('p.up', `${sum.hatched.length} egg${sum.hatched.length > 1 ? 's' : ''} hatched! Visit the Pets tab.`));
    if (sum.died) rows.push(h('p.warn', `You were defeated by ${MONSTER_BY_ID[sum.died.monster].name}, which ended the fighting early. You lost nothing${sum.died.dungeon ? ' except that run\'s chest' : ''}.`));
    if (sum.noRunes) rows.push(h('p.warn', 'You ran out of runes and fell back to Wand Spark, so kills were slow. Runecrafting makes more.'));
    if (sum.dungeonClears) rows.push(h('p.up', `Dungeon cleared ${sum.dungeonClears} time${sum.dungeonClears > 1 ? 's' : ''}.`));
    for (const [id, n] of Object.entries(sum.kills)) {
      rows.push(h('div.gain', monsterTile(MONSTER_BY_ID[id]), h('span.grow', MONSTER_BY_ID[id].name), h('b', `${fmt(n)} defeated`)));
    }
    for (const [id, xp] of Object.entries(sum.xp)) {
      const sk = SKILL_BY_ID[id], lv = sum.levels[id];
      rows.push(h('div.gain', tile(sk.color, sk.glyph), h('span.grow', sk.name, lv ? h('span.up', ` Lv ${lv.from} → ${lv.to}`) : ''), h('b', `+${fmt(xp)} XP`)));
    }
    if (sum.gold) rows.push(h('div.gain', h('span.coin.big-coin'), h('span.grow', 'Gold'), h('b', `+${fmt(sum.gold)}`)));
    for (const g of sum.gear.slice(0, 12)) {
      rows.push(h('div.gain', gearTile(g), h('span.grow', { style: `color:${rarityOf(g).color}` }, gearName(g)), h('b', rarityOf(g).name)));
    }
    if (sum.gear.length > 12) rows.push(h('p.sub', `…and ${sum.gear.length - 12} more pieces of gear.`));
    if (sum.salvaged) rows.push(h('p.sub', `${sum.salvaged} piece${sum.salvaged > 1 ? 's' : ''} of gear salvaged automatically.`));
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
