// Combat hub (fight panel + zones) and the zone screen (monsters, boss, dungeon).
import { game } from '../game.js';
import { COMBAT, SCHOOL_BY_ID } from '../data/combat.js';
import { ZONES, ZONE_BY_ID, MONSTER_BY_ID, zoneMonsters, zoneDungeon, DUNGEON_BY_ID } from '../data/monsters.js';
import { SPELL_BY_ID } from '../data/spells.js';
import { ITEMS, ITEM_BY_ID } from '../data/items.js';
import { GEAR_BY_ID } from '../data/gear.js';
import { levelProgress, xpForLevel } from '../data/formulas.js';
import { stopAction, setFood, skillLevel } from '../engine/actions.js';
import { startCombat, startDungeon, zoneUnlocked, bossUnlocked, dungeonUnlocked, zoneKills, bestiaryRank, canFight } from '../engine/combat.js';
import { getCombatStats, activePet, petForm } from '../engine/stats.js';
import { h, tile, itemTile, monsterTile, petTile, wizardTile, fmt, toast, sheet, confirmSheet } from './dom.js';
import { AFF_MARK, AFF_WORD, affinityList, fmtSecs, gearName, rarityOf } from './text.js';
import { navigate } from './app.js';

const shownZones = s => ZONES.filter(z => !z.asc || (s.ascensions || 0) >= z.asc);

// Chips showing what a monster is weak to and resists. Hidden until 10 kills.
export function affinityChips(state, m, force = false) {
  if (!force && bestiaryRank(state, m.id) < 1) return h('span.sub', `Weaknesses unknown (${state.kills[m.id] || 0}/${COMBAT.bestiary[0]} kills)`);
  const list = affinityList(m);
  if (!list.length) return h('span.sub', 'No weaknesses');
  return h('span.chips', list.map(a => h('span.chip.' + a.kind, { style: `--c:${a.school.color}`, title: `${AFF_WORD[a.kind]} ${a.school.name}` }, `${a.school.name} ${AFF_MARK[a.kind]}`)));
}

// ---------- The fight panel ----------
const lootLog = [];           // recent loot lines, newest first
function logSum(sum) {
  for (const [id, n] of Object.entries(sum.kills)) {
    const bits = [];
    if (sum.gold) bits.push(`${fmt(sum.gold)}g`);
    for (const [item, q] of Object.entries(sum.items)) bits.push(`${q > 1 ? q + ' ' : ''}${ITEM_BY_ID[item].name}`);
    for (const g of sum.gear) bits.push(`${rarityOf(g).name} ${gearName(g)}`);
    lootLog.unshift(`${MONSTER_BY_ID[id].name}${n > 1 ? ' ×' + n : ''}: ${bits.join(', ') || 'nothing'}`);
  }
  lootLog.length = Math.min(lootLog.length, 4);
}

function fightPanel() {
  const r = {
    title: h('div.label'), mTile: h('span'), mName: h('div.name'), mHp: h('i'), mHpTxt: h('span'), mAtk: h('i'),
    pHp: h('i'), pHpTxt: h('span'), cast: h('i'), castName: h('span'), status: h('div.chips'), floats: h('div.floats'),
    log: h('div.loot-log'), food: h('span.sub'), pet: h('span'),
  };
  const pet = activePet(game.state);
  if (pet) { r.pet.append(petTile(pet, 'lg')); r.pet.title = petForm(pet).name; }
  r.el = h('div.fight',
    h('div.row.between', r.title, h('button.btn.stop.small', { onclick: () => {
      const leave = () => { stopAction(game.state); game.onChange(); };
      if (game.state.combat?.dungeon) confirmSheet('Leave the dungeon?', 'The loot chest from this run will be lost. Nothing in your bank is touched.', 'Leave', leave, true);
      else leave();
    } }, 'Flee')),
    h('div.arena',
      h('div.side', h('div.row', wizardTile('xl'), r.pet), h('div.sub', 'You')),
      r.floats,
      h('div.side', r.mTile, r.mName)),
    h('div.bars',
      h('div.barline', h('span.label', 'Enemy'), h('div.bar.hp.enemy', r.mHp), r.mHpTxt),
      h('div.barline', h('span.label', 'Attack'), h('div.bar.thin.atk', r.mAtk), h('span')),
      h('div.barline', h('span.label', 'You'), h('div.bar.hp', r.pHp), r.pHpTxt),
      h('div.barline', h('span.label', 'Cast'), h('div.bar.thin.cast', r.cast), r.castName)),
    h('div.row.between', r.status, r.food),
    r.log);
  return r;
}

function drawFight(r) {
  const s = game.state, c = s.combat;
  if (!c) return;
  const st = getCombatStats(s), d = c.dungeon && DUNGEON_BY_ID[c.dungeon.id];
  const m = c.monster && MONSTER_BY_ID[c.monster];
  r.title.textContent = d ? `${d.name} · wave ${Math.min(c.dungeon.wave + 1, d.waves.length + 1)}/${d.waves.length + 1}` : ZONE_BY_ID[MONSTER_BY_ID[c.target].zone].name;
  if (r.mId !== (m?.id || '')) {
    r.mId = m?.id || '';
    r.mTile.replaceChildren(m ? monsterTile(m, 'xl') : h('span.tile.xl.empty-slot', '…'));
    r.mName.textContent = m ? `${m.name} · Lv ${m.level}` : 'Next enemy…';
  }
  r.mHp.style.width = (m ? Math.max(0, c.mhp / m.maxHp) * 100 : 0) + '%';
  r.mHpTxt.textContent = m ? `${fmt(Math.max(0, c.mhp))}` : '';
  r.mAtk.style.width = (m ? (1 - c.mT / (m.speedMs * (c.chill > 0 ? COMBAT.chill.slow : 1))) * 100 : 0) + '%';
  r.pHp.style.width = Math.max(0, s.hp / st.maxHp) * 100 + '%';
  r.pHpTxt.textContent = `${fmt(Math.max(0, s.hp))}/${fmt(st.maxHp)}`;
  const spell = c.cur && SPELL_BY_ID[c.cur], castTotal = (spell ? spell.cast : COMBAT.spark.cast) * 1000 / (1 + st.haste);
  r.cast.style.width = (m ? (1 - c.pT / castTotal) * 100 : 0) + '%';
  r.cast.style.background = spell ? SCHOOL_BY_ID[spell.school].color : '#c8c8d0';
  r.castName.textContent = spell ? spell.name : 'Wand Spark';
  const chips = [];
  if (!spell) chips.push(['Out of runes', '#e04a4a']);
  if (c.stacks) chips.push([`Arcane ×${c.stacks}`, SCHOOL_BY_ID.arcane.color]);
  if (c.burn) chips.push(['Burning', SCHOOL_BY_ID.fire.color]);
  if (c.chill > 0) chips.push(['Chilled', SCHOOL_BY_ID.frost.color]);
  if (c.curse > 0) chips.push(['Cursed', SCHOOL_BY_ID.shadow.color]);
  const sig = chips.map(x => x[0]).join();
  if (sig !== r.chipSig) { r.chipSig = sig; r.status.replaceChildren(...chips.map(([t, col]) => h('span.chip', { style: `--c:${col}` }, t))); }
  const food = s.foodId && ITEM_BY_ID[s.foodId];
  r.food.textContent = food ? `${food.name} ×${fmt(s.bank[s.foodId] || 0)}${d ? ` (${c.dungeon.foodLeft} left this run)` : ''}` : 'No food';
}

function floatHits(r, hits) {
  for (const hit of hits.slice(-6)) {
    const txt = hit.miss ? 'miss' : (hit.crit ? '✦' : '') + fmt(hit.dmg);
    const el = h('span.float.' + (hit.on === 'm' ? 'right' : 'left') + (hit.crit ? '.crit' : '') + (hit.miss ? '.miss' : '') + (hit.burn ? '.burn' : '') + (hit.pet ? '.pethit' : ''),
      { style: `--c:${hit.on === 'p' ? '#e04a4a' : hit.school ? SCHOOL_BY_ID[hit.school].color : hit.burn ? SCHOOL_BY_ID.fire.color : '#ece6f5'};--x:${Math.round(Math.random() * 40 - 20)}px` },
      (hit.pet ? '❖' : '') + txt + (hit.aff === 'weak' ? ' ▲' : hit.aff === 'resist' || hit.aff === 'immune' ? ' ▼' : ''));
    r.floats.append(el);
    setTimeout(() => el.remove(), 900);
    if (!hit.miss) {
      const target = hit.on === 'm' ? r.mTile.firstChild : r.el.querySelector('.side .tile');
      target?.classList.remove('flash'); void target?.offsetWidth; target?.classList.add('flash');
    }
  }
}

// ---------- Combat hub ----------
export const combatPage = {
  title: 'Combat',
  render(root) {
    this.root = root;
    this.build();
  },
  build() {
    const s = game.state, root = this.root;
    root.replaceChildren();
    this.fighting = !!s.combat;
    this.zoneSig = ZONES.map(z => zoneUnlocked(s, z.id)).join() + s.activePet;
    this.fp = null;
    if (s.combat) { this.fp = fightPanel(); root.append(this.fp.el); }

    this.r = { lvl: h('div.big'), xp: h('div.sub'), bar: h('i', { style: 'background:#e04a4a' }), stats: h('div.sub') };
    root.append(h('div.banner.col',
      h('div.row.between', h('div', h('div.label', 'Spellcasting'), this.r.lvl), this.r.xp),
      h('div.bar', this.r.bar), this.r.stats));
    root.append(h('div.quad',
      h('button.btn', { onclick: () => navigate('spells') }, 'Spells'),
      h('button.btn', { onclick: () => navigate('gear') }, 'Gear'),
      h('button.btn', { onclick: () => openFood() }, 'Food'),
      h('button.btn', { onclick: () => navigate('bestiary') }, 'Bestiary')));

    root.append(h('h3.group', 'Zones'));
    this.zr = {};
    for (const z of shownZones(s)) {
      const open = zoneUnlocked(s, z.id), sub = h('div.sub');
      this.zr[z.id] = sub;
      root.append(h('button.card' + (open ? '' : '.locked'), {
        onclick: () => open ? navigate('zone', { id: z.id }) : toast(`Defeat the boss of ${ZONES[z.index - 1].name} to enter.`),
      }, tile(z.color, z.index + 1, 'lg'), h('div.grow', h('div.name', z.name, h('span.lvl', `Lv ${z.level}+`)), sub)));
    }
    this.update();
  },
  update() {
    const s = game.state;
    if (!!s.combat !== this.fighting || this.zoneSig !== ZONES.map(z => zoneUnlocked(s, z.id)).join() + s.activePet) return this.build();
    const lvl = skillLevel(s, 'spellcasting'), xp = s.skills.spellcasting.xp, st = getCombatStats(s);
    this.r.lvl.textContent = `Level ${lvl}`;
    this.r.xp.textContent = lvl >= 99 ? `${fmt(xp)} XP` : `${fmt(xp)} / ${fmt(xpForLevel(lvl + 1))} XP`;
    this.r.bar.style.width = levelProgress(xp) * 100 + '%';
    this.r.stats.textContent = `HP ${fmt(st.maxHp)} · Spell Power ${Math.round(st.sp)} · Ward ${Math.round(st.ward)} · Crit ${Math.round(st.crit * 100)}%`;
    for (const z of shownZones(s)) {
      const open = zoneUnlocked(s, z.id), boss = zoneMonsters(z.id).find(m => m.boss);
      this.zr[z.id].textContent = !open ? 'Locked' : s.kills[boss.id] ? `Boss defeated · ${fmt(zoneKills(s, z.id))} kills` : `${fmt(zoneKills(s, z.id))} kills · ${z.blurb}`;
    }
    if (this.fp) this.fp.log.replaceChildren(...lootLog.map(l => h('div.sub', l)));
  },
  frame() { if (this.fp && game.state.combat) drawFight(this.fp); },
  onSum(sum) { if (sum.wasCombat) { logSum(sum); if (this.fp && sum.hits?.length) floatHits(this.fp, sum.hits); } },
};

// ---------- Food ----------
export function openFood() {
  const s = game.state;
  const body = h('div.col');
  const draw = () => {
    const foods = ITEMS.filter(i => i.heal && s.bank[i.id] > 0);
    body.replaceChildren(
      h('p.sub', 'Food is eaten automatically when your HP drops below the level you choose. Cooking makes it from fish and meat.'),
      h('div.label', 'Eat when HP is below'),
      h('div.row', [0.2, 0.4, 0.6, 0.8].map(v => h('button.btn' + (s.autoEat === v ? '.primary' : ''), { onclick: () => { s.autoEat = v; draw(); } }, `${v * 100}%`))),
      h('div.label', 'Food to eat'),
      !foods.length && h('p.sub', 'No cooked food in your bank.'),
      ...foods.map(it => h('button.card' + (s.foodId === it.id ? '.active' : ''), {
        onclick: () => { if (!setFood(s, s.foodId === it.id ? null : it.id)) toast('You cannot change food inside a dungeon'); game.onChange(); draw(); },
      }, itemTile(it.id, 'lg'), h('div.grow', h('div.name', it.name, h('span.lvl', `×${fmt(s.bank[it.id])}`)), h('div.sub', `Heals ${it.heal} HP` + (s.foodId === it.id ? ' · selected' : ''))))));
  };
  draw();
  sheet('Food', body);
}

export function showDeath(sum) {
  const m = MONSTER_BY_ID[sum.died.monster];
  const close = sheet('Defeated', [
    h('div.row', monsterTile(m, 'xl'), h('div.grow', h('p', h('b', m.name), ' got the better of you.'), h('p.sub', sum.died.dungeon ? 'The dungeon chest was lost. Nothing in your bank was touched.' : 'You lost nothing.'))),
    h('div.label', 'What works against it'), affinityChips(game.state, m, true),
    h('p.sub', 'Try a spell school it is weak to, better gear from Enchanting, or food from Cooking.'),
    h('button.btn.primary.wide', { onclick: () => close() }, 'OK'),
  ]);
}

// ---------- Zone screen ----------
export const zonePage = {
  back: 'combat',
  get title() { return ZONE_BY_ID[this.id]?.name || 'Zone'; },
  render(root, params) {
    this.id = params.id;
    this.root = root;
    this.build();
  },
  sig() {
    const s = game.state;
    return [bossUnlocked(s, this.id), dungeonUnlocked(s, zoneDungeon(this.id).id), s.combat?.target, s.combat?.dungeon?.id,
      ...zoneMonsters(this.id).map(m => bestiaryRank(s, m.id))].join();
  },
  build() {
    const s = game.state, z = ZONE_BY_ID[this.id], root = this.root;
    this.lastSig = this.sig();
    this.kr = {};
    root.replaceChildren(h('p.sub', z.blurb));
    for (const m of zoneMonsters(this.id)) {
      const locked = m.boss && !bossUnlocked(s, this.id), kills = h('span.lvl');
      const fighting = s.combat && !s.combat.dungeon && s.combat.target === m.id;
      this.kr[m.id] = kills;
      if (m.boss) root.append(h('h3.group', 'Boss'));
      root.append(h('div.card.action' + (locked ? '.locked' : '') + (fighting ? '.active' : ''),
        h('button.card-main', { onclick: () => this.fight(m.id) },
          monsterTile(m, 'lg'),
          h('div.grow',
            h('div.name', m.name, h('span.pill' + (locked ? '.lock' : fighting ? '.stop' : '.go'), locked ? 'Locked' : fighting ? 'Fighting' : 'Fight')),
            h('div.sub', `Lv ${m.level} · ${fmt(m.maxHp)} HP · hits up to ${m.maxHit}`),
            locked ? h('div.sub', `Defeat ${COMBAT.bossKillsToUnlock} monsters here first (${Math.min(zoneKills(s, this.id), COMBAT.bossKillsToUnlock)}/${COMBAT.bossKillsToUnlock})`) : affinityChips(s, m),
            m.boss && s.records[m.id] ? h('div.sub', `Best kill: ${fmtSecs(s.records[m.id])}`) : null)),
        h('div.mastery-btn', h('span.label', 'Kills'), kills)));
    }
    const d = zoneDungeon(this.id), dOpen = dungeonUnlocked(s, d.id), inIt = s.combat?.dungeon?.id === d.id;
    root.append(h('h3.group', 'Dungeon'),
      h('button.card' + (dOpen ? '' : '.locked') + (inIt ? '.active' : ''), { onclick: () => this.enter(d) },
        monsterTile(d.boss ? MONSTER_BY_ID[d.boss] : { id: 'x', color: z.color }, 'lg'),
        h('div.grow',
          h('div.name', d.name, h('span.pill' + (dOpen ? inIt ? '.stop' : '.go' : '.lock'), dOpen ? inIt ? 'Inside' : 'Enter' : 'Locked')),
          h('div.sub', dOpen ? `${d.waves.length} waves, then ${MONSTER_BY_ID[d.boss].name}` : 'Defeat this zone\'s boss to unlock'),
          h('div.sub', `Clears: ${s.dungeonClears[d.id] || 0} · Best: ${fmtSecs(s.records[d.id])}`))));
    this.update();
  },
  update() {
    if (this.sig() !== this.lastSig) return this.build();
    for (const m of zoneMonsters(this.id)) this.kr[m.id].textContent = fmt(game.state.kills[m.id] || 0);
  },
  fight(id) {
    const s = game.state;
    if (s.combat && !s.combat.dungeon && s.combat.target === id) { navigate('combat'); return; }
    const go = () => {
      const r = startCombat(s, id);
      if (!r.ok) { toast(r.why); return; }
      game.onChange(); navigate('combat');
    };
    if (!canFight(s, id).ok) { toast(canFight(s, id).why); return; }
    if (s.combat?.dungeon) confirmSheet('Leave the dungeon?', 'Starting another fight abandons this run and its loot chest.', 'Leave and fight', go, true);
    else go();
  },
  enter(d) {
    const s = game.state;
    if (s.combat?.dungeon?.id === d.id) { navigate('combat'); return; }
    if (!dungeonUnlocked(s, d.id)) { toast('Defeat this zone\'s boss first'); return; }
    const food = s.foodId && ITEM_BY_ID[s.foodId];
    const close = sheet(d.name, [
      h('p', `${d.waves.length} waves and a boss, back to back.`),
      h('p.sub', `Loot waits in a chest until the boss dies. If you die or leave, the chest is lost. You can eat at most ${COMBAT.dungeonFood} pieces of food per run, and you cannot change gear, potions or food inside.`),
      h('p.sub', food ? `Food: ${food.name} ×${fmt(s.bank[s.foodId] || 0)}` : 'You have no food selected.'),
      h('div.label', `Boss: ${MONSTER_BY_ID[d.boss].name}`), affinityChips(s, MONSTER_BY_ID[d.boss]),
      h('p.sub', `Possible loot: ${GEAR_BY_ID[d.set + '_staff'].name.replace(' Staff', '')} set pieces, extra essence.`),
      h('button.btn.primary.wide', { onclick: () => { close(); const r = startDungeon(s, d.id); if (!r.ok) toast(r.why); else { game.onChange(); navigate('combat'); } } }, 'Enter the dungeon'),
    ]);
  },
};
