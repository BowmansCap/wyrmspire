// App shell: header, page router, sticky active-action bar and bottom nav.
import { game } from '../game.js';
import { ACTION_BY_ID } from '../data/actions.js';
import { SKILL_BY_ID } from '../data/skills.js';
import { actionDurationMs } from '../engine/mods.js';
import { stopAction, skillLevel } from '../engine/actions.js';
import { loadoutPage } from './loadout.js';
import { h, itemTile, fmt } from './dom.js';
import { skillsPage, skillPage } from './skills.js';
import { bankPage } from './bank.js';
import { morePage, lockedPage } from './more.js';

const PAGES = {
  skills: skillsPage,
  skill: skillPage,
  loadout: loadoutPage,
  combat: lockedPage('Combat', 3, 'Auto-battle through seven zones, from the Goblin Warrens to the Dragon Peaks, with five schools of magic.'),
  bank: bankPage,
  pets: lockedPage('Pets', 4, 'Hatch eggs, raise beasts and evolve them. One fights beside you while the others gather.'),
  more: morePage,
};
const TABS = [
  ['skills', 'Skills', '✦'], ['combat', 'Combat', '⚔'], ['bank', 'Bank', '▣'], ['pets', 'Pets', '❖'], ['more', 'More', '☰'],
];

let current = null, currentName = '', els = {};

export function mountApp() {
  els = {
    title: document.getElementById('title'),
    back: document.getElementById('back'),
    gold: document.getElementById('gold'),
    page: document.getElementById('page'),
    nav: document.getElementById('nav'),
    bar: document.getElementById('activebar'),
  };
  els.back.addEventListener('click', () => current?.back && navigate(current.back));
  for (const [id, label, glyph] of TABS) {
    els.nav.append(h('button.tab', { dataset: { tab: id }, onclick: () => navigate(id) }, h('span.glyph', glyph), h('span', label)));
  }
  els.ab = {
    icon: h('span.ab-icon'), name: h('div.name'), sub: h('div.sub'), prog: h('i'),
    stop: h('button.btn.stop', { onclick: e => { e.stopPropagation(); stopAction(game.state); game.onChange(); } }, 'Stop'),
  };
  els.bar.append(
    h('button.ab-main', { onclick: () => { const a = game.state.active && ACTION_BY_ID[game.state.active.id]; navigate(a ? 'skill' : 'skills', a ? { id: a.skill } : {}); } },
      els.ab.icon, h('div.grow', els.ab.name, els.ab.sub, h('div.bar.thin', els.ab.prog))),
    els.ab.stop);
  navigate('skills');
}

export function navigate(name, params = {}) {
  current = PAGES[name];
  currentName = name;
  els.page.replaceChildren();
  els.page.scrollTop = 0;
  current.render(els.page, params);
  els.title.textContent = current.title;
  els.back.hidden = !current.back;
  const tab = current.back || name;
  for (const b of els.nav.children) b.classList.toggle('on', b.dataset.tab === tab);
  updateShell();
}

let abAction = null;
function updateShell() {
  const s = game.state;
  els.gold.textContent = fmt(s.gold);
  const a = s.active && ACTION_BY_ID[s.active.id];
  els.bar.classList.toggle('idle', !a);
  if (a?.id !== abAction) {
    abAction = a?.id || null;
    els.ab.icon.replaceChildren(a ? itemTile(a.out[0].item) : '');
    els.ab.prog.style.width = '0%';
  }
  if (a) {
    els.ab.name.textContent = a.name;
    els.ab.sub.textContent = `${SKILL_BY_ID[a.skill].name} · Lv ${skillLevel(s, a.skill)}`;
  } else {
    els.ab.name.textContent = 'Idle';
    els.ab.sub.textContent = 'Tap to pick an action';
  }
}

// Something changed: refresh the visible numbers without rebuilding the page.
export function refresh() {
  updateShell();
  current?.update?.();
}

// Called every animation frame for smooth progress bars.
export function frame() {
  const s = game.state;
  if (s.active) {
    const a = ACTION_BY_ID[s.active.id];
    els.ab.prog.style.width = Math.min(100, s.active.progressMs / actionDurationMs(a, s) * 100) + '%';
  }
  current?.frame?.();
}

// A full rebuild, for when the whole save was replaced.
export const rerender = () => { abAction = undefined; navigate(current?.back || currentName || 'skills'); };
