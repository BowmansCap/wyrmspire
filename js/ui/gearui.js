// Gear screen: what you are wearing, your bag, and enchanting.
import { game } from '../game.js';
import { COMBAT } from '../data/combat.js';
import { SLOTS, GEAR_BY_ID, RARITIES, SETS, STAT_LABELS } from '../data/gear.js';
import { ITEM_BY_ID } from '../data/items.js';
import { getCombatStats, setCounts, bagSize } from '../engine/stats.js';
import { equipGear, unequipGear, salvageGear, salvageUpTo, salvageYield, enchantGear, canEnchant, enchantCost, findGear, isEquipped } from '../engine/gear.js';
import { h, gearTile, fmt, toast, sheet, confirmSheet } from './dom.js';
import { affixLine, baseStatLine, gearName, rarityOf, setBonusLines, statText } from './text.js';

const costText = cost => cost.map(([item, qty]) => `${qty} ${ITEM_BY_ID[item].name}`).join(' + ');
const haveText = (s, cost) => cost.map(([item, qty]) => `${fmt(s.bank[item] || 0)}/${qty}`).join(', ');
const SALVAGE_LABELS = ['Off', 'Common', 'Magic and below', 'Rare and below'];

function gearCard(g, onclick, extra) {
  const base = GEAR_BY_ID[g.base], r = rarityOf(g);
  return h('button.card', { onclick }, gearTile(g, 'lg'),
    h('div.grow',
      h('div.name', h('span', { style: `color:${r.color}` }, base.name), extra),
      h('div.sub', baseStatLine(base)),
      g.affixes.length ? h('div.sub.up', g.affixes.map(affixLine).join(' · ')) : null));
}

export const gearPage = {
  title: 'Gear',
  back: 'combat',
  render(root) { this.root = root; this.build(); },
  sig() { const s = game.state; return JSON.stringify([s.equip, s.bag, s.autoSalvage]); },
  update() { if (this.sig() !== this.lastSig) this.build(); },
  build() {
    const s = game.state, st = getCombatStats(s), root = this.root;
    this.lastSig = this.sig();
    const kids = [
      h('button.banner.col', { onclick: () => this.allStats() },
        h('div.row.between', h('div.label', 'Your stats'), h('span.lvl', 'All ›')),
        h('div.statgrid',
          ...[['HP', fmt(st.maxHp)], ['Spell Power', Math.round(st.sp)], ['Ward', Math.round(st.ward)], ['Accuracy', Math.round(st.acc)],
            ['Crit', Math.round(st.crit * 100) + '%'], ['Cast speed', '+' + Math.round(st.haste * 100) + '%']]
            .map(([k, v]) => h('div', h('div.label', k), h('b', v))))),
      h('h3.group', 'Wearing'),
    ];
    for (const slot of SLOTS) {
      const g = s.equip[slot.id];
      kids.push(g ? gearCard(g, () => this.open(g.uid), h('span.lvl', slot.name))
        : h('div.card.locked', h('span.tile.lg.empty-slot', slot.glyph), h('div.grow', h('div.name', `No ${slot.name.toLowerCase()}`), h('div.sub', 'Enchanting crafts gear; monsters sometimes drop it'))));
    }
    const sets = Object.entries(setCounts(s));
    if (sets.length) {
      kids.push(h('h3.group', 'Set bonuses'));
      for (const [id, n] of sets) {
        kids.push(h('div.panel', h('div.name', { style: `color:${SETS[id].color}` }, `${SETS[id].name} (${n} worn)`),
          ...setBonusLines(id).map(([need, text]) => h('div.perk' + (n >= need ? '.on' : ''), h('span.pill', need), h('span.grow', text)))));
      }
    }
    kids.push(h('h3.group', `Bag (${s.bag.length}/${bagSize(s)})`),
      h('div.row',
        h('button.btn', { onclick: () => { s.autoSalvage = s.autoSalvage >= 2 ? -1 : s.autoSalvage + 1; game.onChange(); } }, `Auto-salvage: ${SALVAGE_LABELS[s.autoSalvage + 1]}`),
        h('button.btn', { onclick: () => {
          const n = s.bag.filter(g => g.rarity === 0).length;
          if (!n) { toast('No Common gear in your bag'); return; }
          confirmSheet('Salvage Common gear?', `${n} Common piece${n > 1 ? 's' : ''} will be broken down into essence.`, 'Salvage', () => { salvageUpTo(s, 0); game.onChange(); });
        } }, 'Salvage Commons')));
    if (!s.bag.length) kids.push(h('p.empty', 'Your bag is empty.'));
    const sorted = [...s.bag].sort((a, b) => GEAR_BY_ID[b.base].tier - GEAR_BY_ID[a.base].tier || b.rarity - a.rarity);
    for (const g of sorted) kids.push(gearCard(g, () => this.open(g.uid), h('span.lvl', `T${GEAR_BY_ID[g.base].tier}`)));
    root.replaceChildren(...kids);
  },
  allStats() {
    const st = getCombatStats(game.state), pct = v => Math.round(v * 1000) / 10 + '%';
    const rows = [
      ['Max HP', fmt(st.maxHp)], ['Spell Power', Math.round(st.sp)], ['Accuracy', Math.round(st.acc)], ['Evasion', Math.round(st.eva)],
      ['Ward', `${Math.round(st.ward)} (blocks ${pct(1 - 100 / (100 + st.ward))})`], ['Critical chance', pct(st.crit)], ['Critical damage', '×' + st.critDmg.toFixed(2)],
      ['Cast speed', '+' + pct(st.haste)], ['Spell damage', '+' + pct(st.allDmg)],
      ...Object.entries(st.dmg).filter(([, v]) => v).map(([k, v]) => [STAT_LABELS['dmg_' + k], '+' + pct(v)]),
      ['Damage to bosses', '+' + pct(st.bossDmg)], ['Healed from damage', pct(st.lifesteal)], ['Keep runes', pct(st.runeSave)],
      ['Gold from monsters', '+' + pct(st.gold)], ['Double loot', pct(st.loot)], ['Spellcasting XP', '+' + pct(st.combatXp)],
    ];
    sheet('Your stats', rows.map(([k, v]) => h('div.stat', h('span', k), h('b', v))));
  },
  open(uid) {
    const s = game.state;
    const body = h('div.col');
    let close = () => {};
    const draw = () => {
      const g = findGear(s, uid);
      if (!g) { close(); return; }
      const base = GEAR_BY_ID[g.base], r = rarityOf(g), worn = isEquipped(s, uid);
      const act = (fn, msg) => () => { const res = fn(); if (res && res.ok === false) { toast(res.why || 'Cannot do that'); return; } if (msg) toast(msg); game.onChange(); draw(); };
      const ench = (op, index) => () => {
        const res = enchantGear(s, uid, op, index);
        if (!res.ok) { toast(res.why); return; }
        toast(op === 'upgrade' ? (res.failed ? 'The upgrade failed. Materials lost, item safe.' : `Upgraded to ${rarityOf(g).name}!`) : 'Rerolled', res.failed ? '' : 'level');
        game.onChange(); draw();
      };
      const enchBtn = (op, label, index) => {
        const cost = enchantCost(g, op), chk = canEnchant(s, g, op);
        if (!cost) return null;
        return h('button.btn.wide', { disabled: !chk.ok, onclick: ench(op, index) }, h('div', label), h('div.sub', `${costText(cost)} · have ${haveText(s, cost)}${chk.ok ? '' : ' · ' + chk.why}`));
      };
      body.replaceChildren(...[
        h('div.row', gearTile(g, 'xl'), h('div.grow',
          h('div.name', { style: `color:${r.color}` }, base.name),
          h('div.sub', `${r.name} · Tier ${base.tier} ${base.slot} · needs Spellcasting ${base.level}`),
          h('div', baseStatLine(base)))),
        base.text && h('p.sub', base.text),
        ...(base.effects || []).map(e => h('div.up', statText(e.stat, e.value))),
        g.affixes.length ? h('div.label', 'Enchantments') : null,
        ...g.affixes.map((a, i) => h('div.row.between', h('span.up', affixLine(a)),
          h('button.btn.small', { disabled: !canEnchant(s, g, 'rerollOne').ok, onclick: ench('rerollOne', i) }, 'Reroll'))),
        g.affixes.length ? h('p.sub', `Reroll one: ${costText(enchantCost(g, 'rerollOne'))}`) : null,
        base.set && h('div.label', `${SETS[base.set].name} set`),
        ...(base.set ? setBonusLines(base.set).map(([need, text]) => h('div.sub', `${need} pieces: ${text}`)) : []),
        h('div.row',
          worn ? h('button.btn', { onclick: act(() => unequipGear(s, base.slot)) }, 'Unequip')
            : h('button.btn.primary', { onclick: act(() => equipGear(s, uid), 'Equipped') }, 'Equip'),
          !worn && h('button.btn.danger', { onclick: () => { const got = salvageYield(g); salvageGear(s, uid); toast(`Salvaged for ${costText(got)}`); game.onChange(); close(); } }, 'Salvage')),
        g.affixes.length > 1 ? enchBtn('rerollAll', 'Reroll all enchantments') : null,
        g.rarity < 3 ? enchBtn('upgrade', `Upgrade to ${RARITIES[g.rarity + 1].name} (15% chance to fail)`) : null,
      ].filter(Boolean));
    };
    draw();
    close = sheet(gearName(findGear(s, uid)), body);
  },
};
