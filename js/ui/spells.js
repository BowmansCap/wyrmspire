// Spellbook: the three-slot rotation and every spell by school. Also the bestiary screen.
import { game } from '../game.js';
import { COMBAT, SCHOOLS, SCHOOL_BY_ID } from '../data/combat.js';
import { SPELLS, SPELL_BY_ID } from '../data/spells.js';
import { ITEM_BY_ID } from '../data/items.js';
import { ZONES, zoneMonsters } from '../data/monsters.js';
import { skillLevel } from '../engine/actions.js';
import { setRotation, spellKnown, bestiaryRank } from '../engine/combat.js';
import { getCombatStats, zoneBestiaryDone } from '../engine/stats.js';
import { h, tile, monsterTile, fmt, toast, sheet } from './dom.js';
import { chanceText } from './text.js';
import { affinityChips } from './combat.js';

const runeText = (s, spell) => spell.runes.map(r => `${r.qty} ${ITEM_BY_ID[r.item].name} (${fmt(s.bank[r.item] || 0)})`).join(' + ');
const dmgText = (st, spell) => `${Math.round((spell.base + st.sp * spell.coef) * (1 + st.allDmg + st.dmg[spell.school]))} damage · ${spell.cast}s cast`;
const spellTile = (spell, size = 'lg') => tile(SCHOOL_BY_ID[spell.school].color, spell.tier, size);

export const spellsPage = {
  title: 'Spells',
  back: 'combat',
  render(root) { this.root = root; this.build(); },
  sig() { const s = game.state; return s.rotation.join() + skillLevel(s, 'spellcasting'); },
  update() { if (this.sig() !== this.lastSig) this.build(); },
  build() {
    const s = game.state, st = getCombatStats(s);
    this.lastSig = this.sig();
    const kids = [h('p.sub', 'You cast your rotation in order, over and over. A spell you lack the runes for is skipped; with no runes at all you fall back to a weak Wand Spark.'), h('h3.group', 'Rotation')];
    s.rotation.forEach((id, i) => {
      const sp = id && SPELL_BY_ID[id];
      kids.push(h('button.card', { onclick: () => this.pick(i) },
        sp ? spellTile(sp) : h('span.tile.lg.empty-slot', i + 1),
        h('div.grow',
          h('div.name', sp ? sp.name : `Slot ${i + 1}: empty`, h('span.lvl', sp ? 'Change ›' : 'Choose ›')),
          h('div.sub', sp ? dmgText(st, sp) : 'Tap to pick a spell'),
          sp ? h('div.sub', 'Runes: ' + runeText(s, sp)) : null)));
    });
    for (const sc of SCHOOLS) {
      kids.push(h('h3.group', { style: `color:${sc.color}` }, sc.name), h('p.sub', sc.blurb));
      for (const sp of SPELLS.filter(x => x.school === sc.id)) {
        const known = spellKnown(s, sp.id);
        kids.push(h('div.card' + (known ? '' : '.locked'), spellTile(sp),
          h('div.grow',
            h('div.name', sp.name, h('span.lvl', known ? '' : `Lv ${sp.level}`)),
            h('div.sub', known ? dmgText(st, sp) : `Unlocks at Spellcasting level ${sp.level}`),
            h('div.sub', 'Runes: ' + sp.runes.map(r => `${r.qty} ${ITEM_BY_ID[r.item].name}`).join(' + ')))));
      }
    }
    this.root.replaceChildren(...kids);
  },
  pick(slot) {
    const s = game.state, st = getCombatStats(s), known = SPELLS.filter(sp => spellKnown(s, sp.id)).reverse();
    const done = id => () => { setRotation(s, slot, id); close(); game.onChange(); };
    const close = sheet(`Rotation slot ${slot + 1}`, [
      ...known.map(sp => h('button.card' + (s.rotation[slot] === sp.id ? '.active' : ''), { onclick: done(sp.id) }, spellTile(sp),
        h('div.grow', h('div.name', sp.name, h('span.lvl', SCHOOL_BY_ID[sp.school].name)), h('div.sub', dmgText(st, sp)), h('div.sub', 'Runes: ' + runeText(s, sp))))),
      s.rotation[slot] && h('button.btn.wide', { onclick: done(null) }, 'Clear this slot'),
    ]);
  },
};

export const bestiaryPage = {
  title: 'Bestiary',
  back: 'combat',
  render(root) { this.root = root; this.build(); },
  sig() { const s = game.state; return ZONES.flatMap(z => zoneMonsters(z.id).map(m => bestiaryRank(s, m.id))).join(''); },
  update() { if (this.sig() !== this.lastSig) this.build(); },
  build() {
    const s = game.state, T = COMBAT.bestiary;
    this.lastSig = this.sig();
    const kids = [h('p.sub', `Each entry fills in as you fight: weaknesses at ${T[0]} kills, the drop table at ${T[1]}, and at ${fmt(T[2])} a permanent +5% damage and +5% double loot against that monster. Finish every entry in a zone for a permanent bonus.`)];
    for (const z of ZONES.filter(z => !z.asc || (game.state.ascensions || 0) >= z.asc)) {
      const seen = zoneMonsters(z.id).some(m => s.kills[m.id]);
      kids.push(h('h3.group', z.name));
      kids.push(h('div.perk' + (zoneBestiaryDone(s, z.id) ? '.on' : ''), h('span.pill', 'Zone'), h('span.grow', `Complete all entries: ${z.bonus.label}`)));
      if (!seen) { kids.push(h('p.sub', 'Nothing recorded yet.')); continue; }
      for (const m of zoneMonsters(z.id)) {
        const k = s.kills[m.id] || 0;
        if (!k) { kids.push(h('div.card.locked', h('span.tile.lg.empty-slot', '?'), h('div.grow', h('div.name', '???'), h('div.sub', 'Not yet fought')))); continue; }
        kids.push(h('button.card', { onclick: () => this.open(m) }, monsterTile(m, 'lg'),
          h('div.grow', h('div.name', m.name, h('span.lvl', `${fmt(k)} kills`)), affinityChips(s, m),
            h('div.bar.thin', h('i', { style: `width:${Math.min(1, k / T[2]) * 100}%` })))));
      }
    }
    this.root.replaceChildren(...kids);
  },
  open(m) {
    const s = game.state, rank = bestiaryRank(s, m.id), T = COMBAT.bestiary;
    sheet(m.name, [
      h('div.row', monsterTile(m, 'xl'), h('div.grow', h('div', `Level ${m.level} · ${fmt(m.maxHp)} HP`), h('div.sub', `Hits up to ${m.maxHit} every ${(m.speedMs / 1000).toFixed(1)}s`), h('div.sub', `${fmt(s.kills[m.id] || 0)} kills`))),
      h('div.label', 'Weaknesses'), affinityChips(s, m),
      h('div.label', 'Drops'),
      rank >= 2 ? h('div.col', m.drops.map(d => h('div.stat', h('span', ITEM_BY_ID[d.item].name + (d.max > 1 ? ` ×${d.min}-${d.max}` : '')), h('b', chanceText(d.chance)))))
        : h('p.sub', `Revealed at ${T[1]} kills.`),
      h('div.perk' + (rank >= 3 ? '.on' : ''), h('span.pill', fmt(T[2])), h('span.grow', '+5% damage and +5% double loot against this monster')),
    ]);
  },
};
