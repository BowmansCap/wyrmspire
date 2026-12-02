// Pets tab: incubators, the stable, and each pet's sheet (companion, gather duty, treats, evolution).
import { game } from '../game.js';
import { PETS, EGGS, TREATS, FAMILIES, formStage, nextForms } from '../data/pets.js';
import { ITEM_BY_ID } from '../data/items.js';
import { ACTIONS, ACTION_BY_ID } from '../data/actions.js';
import { SKILL_BY_ID } from '../data/skills.js';
import { levelProgress, xpForLevel } from '../data/formulas.js';
import { skillLevel } from '../engine/actions.js';
import { petForm, petLevel, petProgress, stableSize, incubatorCount, dutySlots, canIncubate, incubate, useTonic, setActivePet,
  assignDuty, endDuty, onDuty, feedPet, evolveCost, canEvolve, evolvePet, releasePet, findPet, canDuty } from '../engine/pets.js';
import { h, tile, itemTile, petTile, fmt, fmtTime, toast, sheet, confirmSheet } from './dom.js';
import { effectLine } from './text.js';

const roleOf = (s, pet) => {
  if (s.activePet === pet.uid) return 'Companion';
  const d = onDuty(s, pet.uid);
  return d ? `Gathering ${ACTION_BY_ID[d.action].name}` : 'Resting';
};
const costText = (s, cost) => cost.map(([item, qty]) => `${qty} ${ITEM_BY_ID[item].name} (${fmt(s.bank[item] || 0)})`).join(', ');

export const petsPage = {
  title: 'Pets',
  render(root) { this.root = root; this.build(); },
  sig() {
    const s = game.state;
    return JSON.stringify([s.pets.map(p => [p.uid, p.form, petLevel(p)]), s.activePet, s.duty.map(d => [d.pet, d.action]),
      s.incubators.map(i => i.egg), incubatorCount(s), dutySlots(s), stableSize(s)]);
  },
  build() {
    const s = game.state, root = this.root;
    this.lastSig = this.sig();
    this.r = { lvl: h('div.big'), xp: h('div.sub'), bar: h('i', { style: 'background:#e07ab0' }), inc: [], pets: {} };
    const kids = [h('div.banner.col',
      h('div.row.between', h('div', h('div.label', 'Beast Taming'), this.r.lvl), this.r.xp),
      h('div.bar', this.r.bar),
      h('div.sub', `Stable ${s.pets.length + s.incubators.length}/${stableSize(s)} · Gather duty ${s.duty.length}/${dutySlots(s)}`))];

    kids.push(h('h3.group', 'Incubators'));
    for (let i = 0; i < incubatorCount(s); i++) {
      const inc = s.incubators[i];
      if (!inc) { kids.push(h('button.card', { onclick: () => this.pickEgg() }, h('span.tile.lg.empty-slot', '+'), h('div.grow', h('div.name', 'Empty incubator', h('span.lvl', 'Choose ›')), h('div.sub', 'Tap to warm an egg')))); continue; }
      const r = { left: h('span.lvl'), bar: h('i', { style: 'background:#f0b0c0' }) };
      this.r.inc[i] = r;
      kids.push(h('div.card.action',
        h('div.card-main', itemTile(inc.egg, 'lg'), h('div.grow', h('div.name', ITEM_BY_ID[inc.egg].name, r.left), h('div.bar.thin', r.bar))),
        h('button.mastery-btn', { onclick: () => { if (!useTonic(s, i)) toast('No Hatching Tonic. Alchemy brews it.'); else game.onChange(); }, 'aria-label': 'Use a Hatching Tonic' },
          h('span.label', 'Tonic'), h('b', `−${PETS.tonicMs / 60000}m`))));
    }

    kids.push(h('h3.group', 'Stable'));
    if (!s.pets.length) kids.push(h('p.sub', 'No pets yet. Eggs turn up while hunting, fishing and fighting. Put one in an incubator to hatch it.'));
    for (const pet of s.pets) {
      const f = petForm(pet), r = { lvl: h('span.lvl'), bar: h('i', { style: `background:${FAMILIES[pet.family].color}` }) };
      this.r.pets[pet.uid] = r;
      kids.push(h('button.card' + (s.activePet === pet.uid ? '.active' : ''), { onclick: () => this.openPet(pet.uid) },
        petTile(pet, 'lg'),
        h('div.grow', h('div.name', f.name, r.lvl), h('div.sub', roleOf(s, pet)), h('div.bar.thin', r.bar))));
    }
    root.replaceChildren(...kids);
    this.update();
  },
  update() {
    const s = game.state;
    if (this.sig() !== this.lastSig) return this.build();
    const lvl = skillLevel(s, 'taming'), xp = s.skills.taming.xp;
    this.r.lvl.textContent = `Level ${lvl}`;
    this.r.xp.textContent = lvl >= 99 ? `${fmt(xp)} XP` : `${fmt(xp)} / ${fmt(xpForLevel(lvl + 1))} XP`;
    this.r.bar.style.width = levelProgress(xp) * 100 + '%';
    s.incubators.forEach((inc, i) => {
      const r = this.r.inc[i]; if (!r) return;
      r.left.textContent = fmtTime(Math.max(0, inc.leftMs));
      r.bar.style.width = (1 - inc.leftMs / inc.totalMs) * 100 + '%';
    });
    for (const pet of s.pets) {
      const r = this.r.pets[pet.uid]; if (!r) continue;
      r.lvl.textContent = `Lv ${petLevel(pet)}`;
      r.bar.style.width = petProgress(pet) * 100 + '%';
    }
  },

  pickEgg() {
    const s = game.state, eggs = Object.keys(EGGS).filter(id => s.bank[id] > 0);
    const close = sheet('Choose an egg', [
      !eggs.length && h('p.sub', 'No eggs in your bank. Mottled Eggs come from hunting and goblins, Speckled Eggs from fishing, Gleaming Eggs from monsters past the Warrens, and dragon eggs from bosses.'),
      ...eggs.map(id => {
        const e = EGGS[id], chk = canIncubate(s, id);
        return h('button.card' + (chk.ok ? '' : '.locked'), { onclick: () => { const r = incubate(s, id); if (!r.ok) toast(r.why); else { close(); game.onChange(); } } },
          itemTile(id, 'lg'), h('div.grow',
            h('div.name', ITEM_BY_ID[id].name, h('span.lvl', `×${s.bank[id]}`)),
            h('div.sub', `Hatches in ${fmtTime(e.minutes * 60000)} · Taming level ${e.level}`),
            h('div.sub', 'Could be: ' + e.families.map(f => FAMILIES[f].name).join(', '))));
      }),
    ]);
  },

  openPet(uid) {
    const s = game.state, body = h('div.col');
    let close = () => {};
    const act = fn => () => { const r = fn(); if (r && r.ok === false) toast(r.why); game.onChange(); draw(); };
    const draw = () => {
      const pet = findPet(s, uid);
      if (!pet) { close(); return; }
      const f = petForm(pet), L = petLevel(pet), stage = formStage(pet.form), duty = onDuty(s, uid), fam = FAMILIES[pet.family];
      const treats = Object.keys(TREATS).filter(id => s.bank[id] > 0), next = nextForms(pet.family, pet.form), cost = evolveCost(pet);
      body.replaceChildren(...[
        h('div.row', petTile(pet, 'xl'), h('div.grow',
          h('div.big', f.name), h('div.sub', `${fam.name} · level ${L}${L >= PETS.maxLevel ? ' (max)' : ''} · ${roleOf(s, pet)}`),
          h('div.bar', h('i', { style: `width:${petProgress(pet) * 100}%;background:${fam.color}` })))),
        h('p.sub', f.text),
        h('div.label', 'While it is your companion'),
        ...f.effects.map(e => h('div.perk.on', h('span.grow', effectLine(e)))),
        h('p.sub', `It also attacks every ${(PETS.attackMs / 1000).toFixed(0)} seconds${pet.element ? ` with ${pet.element} damage` : ''} and earns XP from your kills.`),
        h('div.row',
          s.activePet === uid
            ? h('button.btn', { onclick: act(() => setActivePet(s, null)) }, 'Rest')
            : h('button.btn.primary', { onclick: act(() => { endDuty(s, uid); setActivePet(s, uid); }) }, 'Make companion'),
          h('button.btn', { onclick: () => this.pickDuty(uid, draw) }, duty ? 'Change duty' : 'Gather duty'),
          duty && h('button.btn', { onclick: act(() => endDuty(s, uid)) }, 'Call back')),
        h('h3.group', 'Treats'),
        !treats.length && h('p.sub', 'No treats in your bank. Cooking makes Beast Biscuits and better.'),
        ...treats.map(id => h('div.row.between',
          h('span.row', itemTile(id), h('span', `${ITEM_BY_ID[id].name} ×${fmt(s.bank[id])} · ${fmt(TREATS[id])} XP`)),
          h('span.row', h('button.btn.small', { onclick: act(() => { feedPet(s, uid, id, 1); }) }, 'Feed 1'), h('button.btn.small', { onclick: act(() => { feedPet(s, uid, id, 10); }) }, '10')))),
        next.length ? h('h3.group', `Evolve at level ${PETS.evolveLevels[stage]}`) : h('p.sub', 'This is its final form.'),
        next.length && h('p.sub', `Costs ${costText(s, cost)}. The choice is permanent.`),
        ...next.map(form => {
          const nf = petForm({ ...pet, form }), chk = canEvolve(s, pet, form);
          return h('button.card' + (chk.ok ? '' : '.locked'), { onclick: () => {
            if (!chk.ok) return toast(chk.why);
            confirmSheet(`Evolve into ${nf.name}?`, 'This cannot be undone.', 'Evolve', act(() => evolvePet(s, uid, form)));
          } }, petTile({ ...pet, form }, 'lg'), h('div.grow', h('div.name', nf.name), ...nf.effects.map(e => h('div.sub', effectLine(e)))));
        }),
        h('button.btn.danger.wide', { onclick: () => confirmSheet(`Release ${f.name}?`, 'It leaves for good and frees a place in your stable.', 'Release', () => { releasePet(s, uid); close(); game.onChange(); }, true) }, 'Release'),
      ].filter(Boolean));
    };
    draw();
    close = sheet('Pet', body);
  },

  pickDuty(uid, redraw) {
    const s = game.state;
    const options = ACTIONS.filter(a => SKILL_BY_ID[a.skill].group === 'Gathering' && skillLevel(s, a.skill) >= a.level).reverse();
    const close = sheet('Send to gather', [
      h('p.sub', `A pet on gather duty works at ${Math.round(PETS.dutySpeed * 100)}% of your speed, all day, whatever you are doing. It earns pet XP and a little skill XP for you. It cannot be your companion at the same time.`),
      ...options.map(a => h('button.card', { onclick: () => {
        const chk = canDuty(s, uid, a.id);
        if (!chk.ok) return toast(chk.why);
        assignDuty(s, uid, a.id); close(); game.onChange(); redraw();
      } }, itemTile(a.out[0].item, 'lg'), h('div.grow', h('div.name', a.name, h('span.lvl', SKILL_BY_ID[a.skill].name)), h('div.sub', `Brings back ${ITEM_BY_ID[a.out[0].item].name}`)))),
    ]);
  },
};
export { tile };
