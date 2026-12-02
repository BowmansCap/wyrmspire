// Skills overview and the single-skill screen with its action list.
import { game } from '../game.js';
import { SKILLS, SKILL_BY_ID, isSkillLive } from '../data/skills.js';
import { actionsForSkill, ACTION_BY_ID } from '../data/actions.js';
import { ITEM_BY_ID } from '../data/items.js';
import { MASTERY } from '../data/mastery.js';
import { levelProgress, xpForLevel } from '../data/formulas.js';
import { CONFIG } from '../data/config.js';
import { skillLevel, totalLevel, startAction, stopAction, poolSpendCost, spendPool } from '../engine/actions.js';
import { actionDurationMs, getMods, masteryLevel, masteryXp, poolCap, poolPct } from '../engine/mods.js';
import { xpGain } from '../data/formulas.js';
import { h, tile, itemTile, actionTile, skillTile, shapeTile, fmt, toast, sheet } from './dom.js';
import { chanceText } from './text.js';
import { navigate } from './app.js';

export const skillsPage = {
  title: 'Skills',
  render(root) {
    const s = game.state;
    this.refs = {};
    root.append(h('div.banner',
      h('div', h('div.label', 'Total level'), h('div.big', { dataset: { ref: 'total' } }, totalLevel(s))),
      h('div.right', h('div.label', 'of'), h('div.big.dim', SKILLS.length * CONFIG.maxLevel))));
    this.loadout = h('div.sub');
    root.append(h('button.card', { onclick: () => navigate('loadout') },
      shapeTile('flask', '#e0b040', 'lg'), h('div.grow', h('div.name', 'Loadout', h('span.lvl', 'Open ›')), this.loadout)));
    let group = '';
    for (const sk of SKILLS) {
      if (sk.group !== group) { group = sk.group; root.append(h('h3.group', group)); }
      const live = isSkillLive(sk);
      const lvl = h('span.lvl', live ? `Lv ${skillLevel(s, sk.id)}` : 'Locked');
      const bar = h('div.bar.thin', h('i', { style: `width:${live ? levelProgress(s.skills[sk.id].xp) * 100 : 0}%;background:${sk.color}` }));
      const card = h('button.card.skill' + (live ? '' : '.locked'), {
        onclick: () => live ? (sk.id === 'spellcasting' ? navigate('combat') : sk.id === 'taming' ? navigate('pets') : navigate('skill', { id: sk.id })) : toast(`${sk.name} arrives in build stage ${sk.stage}.`),
      }, skillTile(sk, 'lg'),
        h('div.grow', h('div.name', sk.name, lvl), h('div.sub', live ? sk.blurb : `Coming in stage ${sk.stage}`), bar));
      this.refs[sk.id] = { lvl, bar: bar.firstChild, card };
      root.append(card);
    }
    this.total = root.querySelector('[data-ref=total]');
    this.update();
  },
  update() {
    const s = game.state;
    this.total.textContent = totalLevel(s);
    const used = a => a.filter(Boolean).length;
    this.loadout.textContent = `Potions ${used(s.buffs.potion)}/${s.buffs.potion.length} · Feast ${used(s.buffs.feast)}/${s.buffs.feast.length} · Tools ${Object.keys(s.tools).length}/4`;
    for (const sk of SKILLS) {
      if (!isSkillLive(sk)) continue;
      const r = this.refs[sk.id];
      r.lvl.textContent = `Lv ${skillLevel(s, sk.id)}`;
      r.bar.style.width = levelProgress(s.skills[sk.id].xp) * 100 + '%';
      r.card.classList.toggle('active', !!s.active && ACTION_BY_ID[s.active.id]?.skill === sk.id);
    }
  },
};

// ---------- Mastery descriptions ----------
function perkList(action, level) {
  const gathering = SKILL_BY_ID[action.skill].group === 'Gathering';
  const P = MASTERY.perks, p = v => Math.round(v * 100) + '%';
  const tens = Math.floor(level / 10);
  return [
    [10, `Every 10 levels: +${p(P.perTen)} ${gathering ? 'chance of double yield' : 'chance to keep materials'} (now +${p(tens * P.perTen)})`, tens > 0],
    [25, `${p(P.speed25)} faster`, level >= 25],
    [50, gathering ? `+${P.yield50} ${ITEM_BY_ID[action.out[0].item].name} every action` : action.gear ? `+${p(P.craftDouble50)} chance of a higher rarity` : `+${p(P.craftDouble50)} chance to make double`, level >= 50],
    [75, `A further ${p(P.speed75)} faster`, level >= 75],
    [99, gathering ? `+${p(P.cap99)} double yield and twice the rare finds` : `+${p(P.cap99)} chance to keep materials`, level >= 99],
  ];
}

export const skillPage = {
  back: 'skills',
  get title() { return SKILL_BY_ID[this.id]?.name || 'Skill'; },
  render(root, params) {
    this.id = params.id;
    const sk = SKILL_BY_ID[this.id];
    this.cards = {};
    this.head = {
      lvl: h('div.big'), xp: h('div.sub'), bar: h('i', { style: `background:${sk.color}` }),
      pool: h('span'), poolBar: h('i'),
    };
    root.append(h('div.banner.col',
      h('div.row.between', h('div.row', skillTile(sk, 'lg', true), h('div', h('div.label', sk.group), this.head.lvl)), this.head.xp),
      h('div.bar', this.head.bar),
      h('button.pool', { onclick: () => this.openPool() },
        h('div.row.between', h('span.label', 'Mastery pool'), this.head.pool),
        h('div.bar.thin.pool-bar', this.head.poolBar, ...MASTERY.pool.map(m => h('b.tick', { style: `left:${m.pct * 100}%` }))))));

    // List actions under their headings, keeping each heading together
    const all = actionsForSkill(this.id), cats = [...new Set(all.map(a => a.cat))];
    let cat = null;
    for (const a of cats.flatMap(c => all.filter(x => x.cat === c))) {
      if (a.cat !== cat) { cat = a.cat; if (cat) root.append(h('h3.group', cat)); }
      const c = { owned: h('span'), state: h('span.pill'), prog: h('i'), meta: h('div.sub'), needs: h('div.sub.needs'), mlvl: h('b'), mbar: h('i') };
      c.el = h('div.card.action',
        h('button.card-main', { onclick: () => this.toggle(a.id) },
          actionTile(a, 'lg'),
          h('div.grow',
            h('div.name', a.name, c.state), c.meta, c.needs,
            h('div.sub', 'Owned: ', c.owned),
            h('div.bar.thin.prog', c.prog))),
        h('button.mastery-btn', { onclick: () => this.openMastery(a.id), 'aria-label': `${a.name} mastery` },
          h('span.label', 'Mast.'), c.mlvl, h('div.bar.thin', c.mbar)));
      this.cards[a.id] = c;
      root.append(c.el);
    }
    this.update();
  },
  toggle(actionId) {
    const s = game.state;
    if (s.active?.id === actionId) stopAction(s);
    else {
      const r = startAction(s, actionId);
      if (!r.ok) { toast(r.why); return; }
    }
    game.onChange();
  },
  update() {
    const s = game.state, lvl = skillLevel(s, this.id), xp = s.skills[this.id].xp;
    this.head.lvl.textContent = `Level ${lvl}`;
    this.head.xp.textContent = lvl >= CONFIG.maxLevel ? `${fmt(xp)} XP` : `${fmt(xp)} / ${fmt(xpForLevel(lvl + 1))} XP`;
    this.head.bar.style.width = levelProgress(xp) * 100 + '%';
    const pp = poolPct(s, this.id);
    this.head.pool.textContent = (pp * 100).toFixed(pp < 0.1 ? 2 : 1) + '%';
    this.head.poolBar.style.width = pp * 100 + '%';
    for (const a of actionsForSkill(this.id)) {
      const c = this.cards[a.id], locked = lvl < a.level, active = s.active?.id === a.id;
      c.el.classList.toggle('locked', locked);
      c.el.classList.toggle('active', active);
      c.state.textContent = locked ? `Lv ${a.level}` : active ? 'Stop' : 'Start';
      c.state.className = 'pill' + (locked ? ' lock' : active ? ' stop' : ' go');
      if (locked) {
        c.meta.textContent = `Unlocks at level ${a.level}`;
      } else {
        const mods = getMods(s, a);
        c.meta.textContent = `${(actionDurationMs(a, s) / 1000).toFixed(1)}s · ${xpGain(a, mods)} XP · makes ${a.gear ? '1 piece, random rarity' : a.out.map(o => `${o.qty + mods.bonusYield} ${ITEM_BY_ID[o.item].name}`).join(', ')}`;
      }
      c.needs.hidden = !a.in.length;
      if (a.in.length) {
        c.needs.replaceChildren('Needs: ', ...a.in.flatMap((n, i) => {
          const have = s.bank[n.item] || 0;
          return [i ? ', ' : '', h('span' + (have < n.qty ? '.short' : ''), `${n.qty} ${ITEM_BY_ID[n.item].name} (${fmt(have)})`)];
        }));
      }
      c.owned.textContent = a.gear ? fmt([...s.bag, ...Object.values(s.equip)].filter(g => g && g.base === a.gear).length) : fmt(s.bank[a.out[0].item] || 0);
      const ml = masteryLevel(s, a.id);
      c.mlvl.textContent = ml;
      c.mbar.style.width = levelProgress(masteryXp(s, a.id)) * 100 + '%';
      if (!active) c.prog.style.width = '0%';
    }
  },
  frame() {
    const s = game.state;
    if (!s.active) return;
    const c = this.cards[s.active.id];
    if (c) c.prog.style.width = Math.min(100, s.active.progressMs / actionDurationMs(ACTION_BY_ID[s.active.id], s) * 100) + '%';
  },

  openMastery(actionId) {
    const s = game.state, a = ACTION_BY_ID[actionId];
    const body = h('div.col');
    const draw = () => {
      const ml = masteryLevel(s, actionId), mx = masteryXp(s, actionId), cost = poolSpendCost(s, actionId), pool = s.pool[a.skill] || 0;
      body.replaceChildren(...[
        h('div.row', actionTile(a, 'xl'),
          h('div.grow', h('div.big', `Mastery ${ml}`),
            h('div.sub', ml >= CONFIG.maxLevel ? 'Maxed' : `${fmt(mx)} / ${fmt(xpForLevel(ml + 1))} mastery XP`),
            h('div.bar', h('i', { style: `width:${levelProgress(mx) * 100}%` })))),
        a.rare.length ? h('p.sub', 'Also drops: ' + a.rare.map(r => `${ITEM_BY_ID[r.item].name} ${chanceText(r.chance)}`).join(', ')) : null,
        h('h3.group', 'Perks'),
        ...perkList(a, ml).map(([lv, text, on]) => h('div.perk' + (on ? '.on' : ''), h('span.pill', lv), h('span.grow', text))),
        h('h3.group', 'Spend pool XP'),
        h('p.sub', `Pool: ${fmt(pool)} XP. Spending can drop the pool below a milestone and switch that bonus off.`),
        h('button.btn.primary.wide', {
          disabled: cost == null || pool < cost,
          onclick: () => { if (spendPool(s, actionId)) { game.onChange(); draw(); } },
        }, cost == null ? 'Mastery is maxed' : `+1 mastery level for ${fmt(cost)} pool XP`)].filter(Boolean));
    };
    draw();
    sheet(`${a.name}`, body);
  },

  openPool() {
    const s = game.state, sk = SKILL_BY_ID[this.id], pct = poolPct(s, this.id), cap = poolCap(this.id);
    sheet(`${sk.name} mastery pool`, [
      h('p', `${fmt(s.pool[this.id] || 0)} / ${fmt(cap)} XP (${(pct * 100).toFixed(1)}%)`),
      h('p.sub', `A quarter of all mastery XP earned in ${sk.name} also fills this pool. Each milestone gives a bonus to every ${sk.name} action while the pool stays above it.`),
      ...MASTERY.pool.map(m => h('div.perk' + (pct >= m.pct ? '.on' : ''), h('span.pill', Math.round(m.pct * 100) + '%'),
        h('span.grow', m.effects.length > 1 ? (sk.group === 'Gathering' ? '+5% chance of double yield' : '+5% chance to keep materials') : m.label))),
    ]);
  },
};
