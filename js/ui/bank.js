// Bank: item grid, tap an item for details and selling.
import { game } from '../game.js';
import { ITEMS, ITEM_BY_ID } from '../data/items.js';
import { sellItem, equipBuff, equipTool } from '../engine/actions.js';
import { h, itemTile, fmt, sheet, toast } from './dom.js';
import { describeItem } from './text.js';
import { navigate } from './app.js';

export const bankPage = {
  title: 'Bank',
  render(root) {
    this.sig = '';
    this.value = h('div.big');
    this.count = h('div.big');
    root.append(h('div.banner',
      h('div', h('div.label', 'Item stacks'), this.count),
      h('div.right', h('div.label', 'Sell value'), this.value)));
    this.grid = h('div.grid');
    this.empty = h('p.empty', 'Your bank is empty. Start gathering on the Skills tab.');
    root.append(this.grid, this.empty);
    this.cells = {};
    this.update();
  },
  update() {
    const bank = game.state.bank;
    const ids = ITEMS.map(i => i.id).filter(id => bank[id] > 0);
    const sig = ids.join(',');
    if (sig !== this.sig) {             // only rebuild when the set of items changes
      this.sig = sig;
      this.grid.replaceChildren();
      this.cells = {};
      for (const id of ids) {
        const qty = h('span.qty');
        this.cells[id] = qty;
        this.grid.append(h('button.cell', { onclick: () => this.open(id), 'aria-label': ITEM_BY_ID[id].name }, itemTile(id, 'lg'), qty));
      }
    }
    let total = 0;
    for (const id of ids) { this.cells[id].textContent = fmt(bank[id]); total += bank[id] * ITEM_BY_ID[id].value; }
    this.count.textContent = ids.length;
    this.value.textContent = fmt(total) + ' g';
    this.empty.hidden = ids.length > 0;
  },
  open(id) {
    const it = ITEM_BY_ID[id], s = game.state;
    const have = h('b', fmt(s.bank[id] || 0));
    const sell = n => {
      const g = sellItem(s, id, n);
      if (g) toast(`Sold for ${fmt(g)} gold`, 'gold');
      game.onChange();
      if (!s.bank[id]) close(); else have.textContent = fmt(s.bank[id]);
    };
    const equip = () => {
      if (it.tool) { equipTool(s, id); toast(`${it.name} equipped`); }
      else {
        const slots = s.buffs[it.buff.slot];
        if (slots.some(b => b?.id === id)) { toast('Already in your loadout. Spares are used automatically.'); return; }
        const free = slots.findIndex(b => !b);
        if (free < 0) { close(); navigate('loadout'); toast('No free slot. Pick one to replace.'); return; }
        equipBuff(s, id, free); toast(`${it.name} added to your loadout`);
      }
      game.onChange();
      if (!s.bank[id]) close(); else have.textContent = fmt(s.bank[id]);
    };
    const close = sheet(it.name, [
      h('div.row', itemTile(id, 'xl'), h('div.grow', h('p', it.desc), ...describeItem(it).map(l => h('p.up', l)), h('p.sub', 'You have ', have, ` · worth ${fmt(it.value)} gold each`))),
      (it.tool || it.buff) && h('button.btn.primary.wide', { onclick: equip }, it.tool ? 'Equip' : 'Add to loadout'),
      h('div.row',
        h('button.btn', { onclick: () => sell(1) }, 'Sell 1'),
        h('button.btn', { onclick: () => sell(Math.ceil((s.bank[id] || 0) / 2)) }, 'Sell half'),
        h('button.btn.primary', { onclick: () => sell(s.bank[id] || 0) }, 'Sell all')),
    ]);
  },
};
