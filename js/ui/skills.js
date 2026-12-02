// Skills overview and the single-skill screen with its action list.
import { game } from '../game.js';
import { SKILLS, SKILL_BY_ID, isSkillLive } from '../data/skills.js';
import { actionsForSkill, ACTION_BY_ID } from '../data/actions.js';
import { ITEM_BY_ID } from '../data/items.js';
import { levelProgress, xpForLevel, actionDurationMs, actionXp } from '../data/formulas.js';
import { CONFIG } from '../data/config.js';
import { skillLevel, totalLevel, startAction, stopAction } from '../engine/actions.js';
import { h, tile, itemTile, fmt, toast } from './dom.js';
import { navigate } from './app.js';

export const skillsPage = {
  title: 'Skills',
  render(root) {
    const s = game.state;
    this.refs = {};
    root.append(h('div.banner',
      h('div', h('div.label', 'Total level'), h('div.big', { dataset: { ref: 'total' } }, totalLevel(s))),
      h('div.right', h('div.label', 'of'), h('div.big.dim', SKILLS.length * CONFIG.maxLevel))));
    let group = '';
    for (const sk of SKILLS) {
      if (sk.group !== group) { group = sk.group; root.append(h('h3.group', group)); }
      const live = isSkillLive(sk);
      const lvl = h('span.lvl', live ? `Lv ${skillLevel(s, sk.id)}` : 'Locked');
      const bar = h('div.bar.thin', h('i', { style: `width:${live ? levelProgress(s.skills[sk.id].xp) * 100 : 0}%;background:${sk.color}` }));
      const card = h('button.card.skill' + (live ? '' : '.locked'), {
        onclick: () => live ? navigate('skill', { id: sk.id }) : toast(`${sk.name} arrives in build stage ${sk.stage}.`),
      }, tile(sk.color, sk.glyph, 'lg'),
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
    for (const sk of SKILLS) {
      if (!isSkillLive(sk)) continue;
      const r = this.refs[sk.id];
      r.lvl.textContent = `Lv ${skillLevel(s, sk.id)}`;
      r.bar.style.width = levelProgress(s.skills[sk.id].xp) * 100 + '%';
      r.card.classList.toggle('active', !!s.active && ACTION_BY_ID[s.active.id]?.skill === sk.id);
    }
  },
};

export const skillPage = {
  back: 'skills',
  get title() { return SKILL_BY_ID[this.id]?.name || 'Skill'; },
  render(root, params) {
    this.id = params.id;
    const s = game.state, sk = SKILL_BY_ID[this.id];
    this.cards = {};
    this.head = {
      lvl: h('div.big'),
      xp: h('div.sub'),
      bar: h('i', { style: `background:${sk.color}` }),
    };
    root.append(h('div.banner.col',
      h('div.row.between', h('div.row', tile(sk.color, sk.glyph, 'lg'), h('div', h('div.label', sk.group), this.head.lvl)), this.head.xp),
      h('div.bar', this.head.bar)));

    for (const a of actionsForSkill(this.id)) {
      const out = a.out[0];
      const c = {
        owned: h('span.owned'),
        state: h('span.pill'),
        prog: h('i'),
        meta: h('div.sub'),
      };
      c.el = h('button.card.action', { onclick: () => this.toggle(a.id) },
        itemTile(out.item, 'lg'),
        h('div.grow',
          h('div.name', a.name, c.state),
          c.meta,
          h('div.sub', 'In bank: ', c.owned),
          h('div.bar.thin.prog', c.prog)));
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
    for (const a of actionsForSkill(this.id)) {
      const c = this.cards[a.id], locked = lvl < a.level, active = s.active?.id === a.id;
      c.el.classList.toggle('locked', locked);
      c.el.classList.toggle('active', active);
      c.state.textContent = locked ? `Lv ${a.level}` : active ? 'Stop' : 'Start';
      c.state.className = 'pill' + (locked ? ' lock' : active ? ' stop' : ' go');
      c.meta.textContent = locked ? `Unlocks at level ${a.level}`
        : `${(actionDurationMs(a, s) / 1000).toFixed(1)}s · ${actionXp(a, s)} XP · ${a.out.map(o => `${o.qty} ${ITEM_BY_ID[o.item].name}`).join(', ')}`;
      c.owned.textContent = fmt(s.bank[a.out[0].item] || 0);
      if (!active) c.prog.style.width = '0%';
    }
  },
  frame() {
    const s = game.state;
    if (!s.active) return;
    const c = this.cards[s.active.id];
    if (c) c.prog.style.width = Math.min(100, s.active.progressMs / actionDurationMs(ACTION_BY_ID[s.active.id], s) * 100) + '%';
  },
};
