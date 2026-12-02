// Loadout: potion slots, feast slot and gathering tools.
import { game } from '../game.js';
import { ITEMS, ITEM_BY_ID, TOOL_TYPES } from '../data/items.js';
import { SKILL_BY_ID } from '../data/skills.js';
import { equipBuff, unequipBuff, equipTool, unequipTool } from '../engine/actions.js';
import { trimPotionSlots } from '../engine/talents.js';
import { h, itemTile, skillTile, tile, fmt, sheet, toast } from './dom.js';
import { describeItem } from './text.js';

export const loadoutPage = {
  title: 'Loadout',
  back: 'skills',
  render(root) {
    this.root = root;
    this.draw();
  },
  update() { this.draw(); },
  draw() {
    const s = game.state;
    trimPotionSlots(s);                          // talents and perks can add potion slots
    // Rebuild only when what is equipped changes; charge counts are updated in place
    // so a redraw never swallows a tap.
    const sig = JSON.stringify([s.buffs.potion.map(b => b?.id), s.buffs.feast.map(b => b?.id), s.tools]);
    if (sig === this.sig && this.root.childElementCount) {
      for (const [slot, i, el] of this.chargeEls) { const b = s.buffs[slot][i]; if (b) el.textContent = `${b.charges} left`; }
      return;
    }
    this.sig = sig;
    this.chargeEls = [];
    const kids = [h('p.sub', 'Potions and feasts are used up one charge per action, and only by actions they help. Spare ones in your bank are drunk automatically.')];
    for (const [slot, label] of [['potion', 'Potions'], ['feast', 'Feast']]) {
      kids.push(h('h3.group', label));
      s.buffs[slot].forEach((b, i) => {
        const it = b && ITEM_BY_ID[b.id];
        const left = h('span.lvl', it ? `${b.charges} left` : 'Choose ›');
        if (it) this.chargeEls.push([slot, i, left]);
        kids.push(h('button.card', { onclick: () => this.pickBuff(slot, i) },
          it ? itemTile(b.id, 'lg') : h('span.tile.lg.empty-slot', '+'),
          h('div.grow',
            h('div.name', it ? it.name : 'Empty slot', left),
            h('div.sub', it ? describeItem(it)[0] + ` · ${fmt(s.bank[b.id] || 0)} spare` : `Tap to pick a ${slot}`))));
      });
    }
    kids.push(h('h3.group', 'Tools'));
    for (const t of TOOL_TYPES) {
      const id = s.tools[t.skill], it = id && ITEM_BY_ID[id], sk = SKILL_BY_ID[t.skill];
      kids.push(h('button.card', { onclick: () => this.pickTool(t) },
        it ? itemTile(id, 'lg') : skillTile(sk, 'lg'),
        h('div.grow',
          h('div.name', it ? it.name : `No ${t.name.toLowerCase()}`, h('span.lvl', it ? 'Change ›' : 'Choose ›')),
          h('div.sub', it ? describeItem(it)[0] : `Enchanting crafts tools for ${sk.name}`))));
    }
    this.root.replaceChildren(...kids);
  },
  pickBuff(slot, index) {
    const s = game.state, cur = s.buffs[slot][index];
    const options = ITEMS.filter(i => i.buff?.slot === slot && s.bank[i.id] > 0);
    const done = fn => () => { fn(); close(); game.onChange(); };
    const close = sheet(slot === 'feast' ? 'Choose a feast' : 'Choose a potion', [
      !options.length && h('p.sub', slot === 'feast' ? 'No feasts in your bank. Cooking makes them.' : 'No potions in your bank. Alchemy brews them.'),
      ...options.map(it => h('button.card', {
        onclick: done(() => { if (!equipBuff(s, it.id, index)) toast('That is already in another slot'); }),
      }, itemTile(it.id, 'lg'), h('div.grow', h('div.name', it.name, h('span.lvl', `×${fmt(s.bank[it.id])}`)), ...describeItem(it).map(l => h('div.sub', l))))),
      cur && h('button.btn.danger.wide', { onclick: done(() => unequipBuff(s, slot, index)) },
        cur.charges >= ITEM_BY_ID[cur.id].buff.charges ? 'Remove (returns to bank)' : 'Remove (the rest is poured away)'),
    ]);
  },
  pickTool(t) {
    const s = game.state, cur = s.tools[t.skill];
    const options = ITEMS.filter(i => i.tool?.skill === t.skill && s.bank[i.id] > 0);
    const done = fn => () => { fn(); close(); game.onChange(); };
    const close = sheet(`Choose a ${t.name.toLowerCase()}`, [
      !options.length && h('p.sub', `No spare ${t.name.toLowerCase()} in your bank. Enchanting crafts them from ore and hide.`),
      ...options.map(it => h('button.card', { onclick: done(() => equipTool(s, it.id)) },
        itemTile(it.id, 'lg'), h('div.grow', h('div.name', it.name), ...describeItem(it).map(l => h('div.sub', l))))),
      cur && h('button.btn.wide', { onclick: done(() => unequipTool(s, t.skill)) }, 'Unequip (returns to bank)'),
    ]);
  },
};
