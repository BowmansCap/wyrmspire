// App shell: header, page router, sticky active-action bar and bottom nav.
import { pixelText } from '../art/font.js';
import { game } from '../game.js';
import { ACTION_BY_ID } from '../data/actions.js';
import { SKILL_BY_ID } from '../data/skills.js';
import { MONSTER_BY_ID, DUNGEON_BY_ID, ZONE_BY_ID } from '../data/monsters.js';
import { actionDurationMs } from '../engine/mods.js';
import { stopAction, skillLevel } from '../engine/actions.js';
import { getCombatStats } from '../engine/stats.js';
import { h, actionTile, monsterTile, fmt, confirmSheet } from './dom.js';
import { skillsPage, skillPage } from './skills.js';
import { bankPage } from './bank.js';
import { morePage, lockedPage } from './more.js';
import { loadoutPage } from './loadout.js';
import { combatPage, zonePage } from './combat.js';
import { gearPage } from './gearui.js';
import { spellsPage, bestiaryPage } from './spells.js';
import { petsPage } from './pets.js';
import { talentsPage, questsPage, ascensionPage } from './progress.js';
import { onlinePage } from './online.js';

const PAGES = {
  skills: skillsPage,
  skill: skillPage,
  loadout: loadoutPage,
  combat: combatPage,
  zone: zonePage,
  gear: gearPage,
  spells: spellsPage,
  bestiary: bestiaryPage,
  bank: bankPage,
  pets: petsPage,
  talents: talentsPage,
  quests: questsPage,
  ascension: ascensionPage,
  online: onlinePage,
  more: morePage,
};
const TABS = [
  ['skills', 'Skills', '✦'], ['combat', 'Combat', '⚔'], ['bank', 'Bank', '▣'], ['pets', 'Pets', '❖'], ['more', 'More', '☰'],
];
// Which bottom tab is lit for each page
const TAB_OF = { skill: 'skills', loadout: 'skills', zone: 'combat', gear: 'combat', spells: 'combat', bestiary: 'combat', talents: 'more', quests: 'more', ascension: 'more', online: 'more' };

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
    stop: h('button.btn.stop', { onclick: e => {
      e.stopPropagation();
      const stop = () => { stopAction(game.state); game.onChange(); };
      if (game.state.combat?.dungeon) confirmSheet('Leave the dungeon?', 'The loot chest from this run will be lost.', 'Leave', stop, true);
      else stop();
    } }, 'Stop'),
  };
  els.bar.append(
    h('button.ab-main', { onclick: () => {
      const s = game.state;
      if (s.active?.kind === 'combat') return navigate('combat');
      const a = s.active && ACTION_BY_ID[s.active.id];
      navigate(a ? 'skill' : 'skills', a ? { id: a.skill } : {});
    } }, els.ab.icon, h('div.grow', els.ab.name, els.ab.sub, h('div.bar.thin', els.ab.prog))),
    els.ab.stop);
  navigate('skills');
}

export function navigate(name, params = {}) {
  current = PAGES[name];
  currentName = name;
  els.page.replaceChildren();
  els.page.scrollTop = 0;
  current.render(els.page, params);
  pixelText(els.title, current.title, { color: '#f0c04a' });
  els.back.hidden = !current.back;
  const tab = TAB_OF[name] || name;
  for (const b of els.nav.children) b.classList.toggle('on', b.dataset.tab === tab);
  updateShell();
}

let abKey;
function updateShell() {
  const s = game.state;
  els.gold.textContent = fmt(s.gold);
  const fighting = s.active?.kind === 'combat' && s.combat;
  const a = !fighting && s.active && ACTION_BY_ID[s.active.id];
  els.bar.classList.toggle('idle', !a && !fighting);
  els.bar.classList.toggle('fighting', !!fighting);
  els.ab.stop.textContent = fighting ? 'Flee' : 'Stop';
  const m = fighting && s.combat.monster && MONSTER_BY_ID[s.combat.monster];
  const key = fighting ? 'm:' + (m?.id || '') : a?.id || '';
  if (key !== abKey) {
    abKey = key;
    const icon = m ? monsterTile(m) : a ? actionTile(a) : '';
    if (icon) icon.classList.add('anim');
    els.ab.icon.replaceChildren(icon);
    els.ab.prog.style.width = '0%';
  }
  if (fighting) {
    const d = s.combat.dungeon && DUNGEON_BY_ID[s.combat.dungeon.id];
    els.ab.name.textContent = m ? m.name : 'Next enemy…';
    els.ab.sub.textContent = `${d ? d.name : ZONE_BY_ID[MONSTER_BY_ID[s.combat.target].zone].name} · your HP ${fmt(Math.max(0, s.hp))}/${fmt(getCombatStats(s).maxHp)}`;
  } else if (a) {
    els.ab.name.textContent = a.name;
    els.ab.sub.textContent = `${SKILL_BY_ID[a.skill].name} · Lv ${skillLevel(s, a.skill)}`;
  } else {
    els.ab.name.textContent = 'Idle';
    els.ab.sub.textContent = 'Tap to pick an action';
  }
}

// Something changed: refresh the visible numbers without rebuilding the page.
// `sum` is the engine's summary of what just happened, when there is one.
export function refresh(sum) {
  if (sum) current?.onSum?.(sum);
  updateShell();
  current?.update?.();
}

// Called every animation frame for smooth progress bars.
export function frame() {
  const s = game.state;
  if (s.active?.kind === 'combat' && s.combat) {
    const m = s.combat.monster && MONSTER_BY_ID[s.combat.monster];
    els.ab.prog.style.width = (m ? Math.max(0, s.combat.mhp / m.maxHp) * 100 : 0) + '%';
  } else if (s.active) {
    const a = ACTION_BY_ID[s.active.id];
    if (a) els.ab.prog.style.width = Math.min(100, s.active.progressMs / actionDurationMs(a, s) * 100) + '%';
  }
  current?.frame?.();
}

// A full rebuild, for when the whole save was replaced.
export const rerender = () => { abKey = undefined; navigate(TAB_OF[currentName] || currentName || 'skills'); };
