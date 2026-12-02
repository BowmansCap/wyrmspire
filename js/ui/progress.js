// Talents, Quests (with the Guild Mark shop) and Ascension screens. All reached from the More tab.
import { game } from '../game.js';
import { TALENTS, BRANCHES } from '../data/talents.js';
import { ASCENSION, ASC_PERKS, SHOP } from '../data/ascension.js';
import { ITEM_BY_ID } from '../data/items.js';
import { ZONE_BY_ID } from '../data/monsters.js';
import { totalLevel } from '../engine/actions.js';
import { talentPoints, talentsFree, talentsSpent, talentRank, canLearn, learn, branchSpent, respec, respecCost } from '../engine/talents.js';
import { questView, claimQuest, claimDaily, dailyReward, buyShop } from '../engine/quests.js';
import { canAscend, shardsOnAscend, ascend, buyPerk } from '../engine/ascension.js';
import { h, tile, shapeTile, fmt, toast, confirmSheet } from './dom.js';
import { itemName } from './text.js';
import { noteAscension } from '../net/online.js';

// ---------- Talents ----------
let branchShown = 'archmage';
export const talentsPage = {
  title: 'Talents', back: 'more',
  render(root) { this.root = root; this.build(); },
  build() {
    const s = game.state, b = BRANCHES.find(x => x.id === branchShown), spent = branchSpent(s, b.id);
    this.sig = JSON.stringify([s.talents, talentPoints(s), branchShown]);
    const kids = [
      h('div.banner', h('div', h('div.label', 'Talent points'), h('div.big', `${talentsFree(s)} free`)),
        h('div.right', h('div.label', 'spent'), h('div.big.dim', `${talentsSpent(s)}/${talentPoints(s)}`))),
      h('p.sub', `You earn one point every ${TALENTS.pointsPerLevels} total levels. There are more talents than points, so choose a direction.`),
      h('div.row', BRANCHES.map(x => h('button.btn' + (x.id === branchShown ? '.primary' : ''), { onclick: () => { branchShown = x.id; this.build(); } }, x.name))),
      h('p.sub', `${b.blurb} ${spent} points spent here.`),
    ];
    b.rows.forEach((row, r) => {
      const need = TALENTS.rowCost * r, open = branchSpent(s, b.id, r) >= need;
      kids.push(h('h3.group', r === 0 ? 'Row 1' : `Row ${r + 1}${open ? '' : ` · spend ${need} points above to open`}`));
      for (const n of row) {
        const rank = talentRank(s, n.id), chk = canLearn(s, n.id);
        kids.push(h('button.card' + (rank ? '.active' : '') + (!chk.ok && !rank ? '.locked' : ''), {
          onclick: () => { const res = learn(s, n.id); if (!res.ok) toast(res.why); else { game.onChange(); this.build(); } },
        }, tile(b.color, n.name[0], 'lg'),
          h('div.grow', h('div.name', n.name, h('span.pill' + (rank >= n.max ? '.stop' : chk.ok ? '.go' : '.lock'), `${rank}/${n.max}`)),
            h('div.sub', n.text + (n.max > 1 ? ' per rank' : '')),
            n.choice ? h('div.sub', 'One school only') : null)));
      }
    });
    const cost = respecCost(s);
    kids.push(h('h3.group', 'Start again'),
      h('button.btn.wide', { disabled: !talentsSpent(s), onclick: () => confirmSheet('Reset all talents?', `Every point is refunded. This costs ${fmt(cost)} gold, and more each time.`, `Pay ${fmt(cost)} gold`, () => {
        const res = respec(s); if (!res.ok) toast(res.why); else { toast('Talents reset'); game.onChange(); this.build(); }
      }) }, `Reset talents (${fmt(cost)} gold)`));
    const y = this.root.scrollTop;
    this.root.replaceChildren(...kids);
    this.root.scrollTop = y;
  },
  update() { const s = game.state; if (JSON.stringify([s.talents, talentPoints(s), branchShown]) !== this.sig) this.build(); },
};

// ---------- Quests ----------
const rewardText = r => [
  r.gold && `${fmt(r.gold)} gold`, r.marks && `${r.marks} Guild Marks`,
  ...(r.items || []).map(([id, q]) => `${q} ${itemName(id)}`), r.text,
].filter(Boolean).join(', ');
const taskText = t => t.type === 'kills' ? `Defeat ${t.n} monsters in ${ZONE_BY_ID[t.zone].name}` : `Collect ${fmt(t.n)} ${ITEM_BY_ID[t.item].name}`;

export const questsPage = {
  title: 'Quests', back: 'more',
  render(root) { this.root = root; this.build(); },
  sig() {
    const s = game.state;
    return JSON.stringify([questView(s).map(q => [q.index, q.have]), s.daily?.tasks.map(t => [t.have, t.claimed]), s.marks, s.shop]);
  },
  build() {
    const s = game.state;
    this.lastSig = this.sig();
    const kids = [h('div.banner', h('div', h('div.label', 'Guild Marks'), h('div.big', fmt(s.marks))),
      h('div.right', h('div.label', 'from quests and the guild boss'), h('div.sub', 'Spend them below')))];
    kids.push(h('h3.group', 'Today'));
    const dr = dailyReward(s);
    (s.daily?.tasks || []).forEach((t, i) => {
      const ready = !t.claimed && t.have >= t.n;
      kids.push(h('button.card' + (t.claimed ? '.locked' : ready ? '.active' : ''), { onclick: () => {
        if (!ready) return; claimDaily(s, i); toast(`+${fmt(dr.gold)} gold, +${dr.marks} Guild Marks`, 'level'); game.onChange(); this.build();
      } }, shapeTile('coin', '#e0b040', 'lg'), h('div.grow',
        h('div.name', taskText(t), h('span.pill' + (t.claimed ? '.lock' : ready ? '.go' : ''), t.claimed ? 'Done' : ready ? 'Claim' : `${fmt(t.have)}/${fmt(t.n)}`)),
        h('div.sub', `Reward: ${fmt(dr.gold)} gold, ${dr.marks} Guild Marks`),
        h('div.bar.thin', h('i', { style: `width:${Math.min(1, t.have / t.n) * 100}%;background:#f0c04a` })))));
    });
    kids.push(h('h3.group', 'Stories'));
    for (const q of questView(s)) {
      const z = ZONE_BY_ID[q.chain.zone];
      if (q.done) { kids.push(h('div.card.locked', tile(z.color, '✓', 'lg'), h('div.grow', h('div.name', q.chain.name), h('div.sub', 'Story complete')))); continue; }
      kids.push(h('button.card' + (q.ready ? '.active' : ''), { onclick: () => {
        if (!q.ready) return toast('Not finished yet'); const r = claimQuest(s, q.chain.id); toast(`Reward: ${rewardText(r)}`, 'level'); game.onChange(); this.build();
      } }, tile(z.color, q.index + 1, 'lg'), h('div.grow',
        h('div.name', q.step.text, h('span.pill' + (q.ready ? '.go' : ''), q.ready ? 'Claim' : `${fmt(q.have)}/${fmt(q.step.n)}`)),
        h('div.sub', `${q.chain.name} · step ${q.index + 1} of ${q.chain.steps.length}`),
        h('div.sub', `Reward: ${rewardText(q.step.reward)}`),
        h('div.bar.thin', h('i', { style: `width:${Math.min(1, q.have / q.step.n) * 100}%;background:${z.color}` })))));
    }
    kids.push(h('h3.group', 'Guild shop'));
    for (const it of SHOP) {
      const rank = s.shop[it.id] || 0, out = rank >= it.max, cost = out ? 0 : it.cost(rank);
      kids.push(h('button.card' + (out ? '.locked' : ''), { onclick: () => { const r = buyShop(s, it.id); if (!r.ok) toast(r.why); else { toast(`${it.name} bought`, 'unlock'); game.onChange(); this.build(); } } },
        tile('#c0c0d0', it.name[0], 'lg'), h('div.grow',
          h('div.name', it.name, h('span.pill' + (out ? '.lock' : s.marks >= cost ? '.go' : ''), out ? 'Max' : `${cost} marks`)),
          h('div.sub', `${it.text} · owned ${rank}/${it.max}`))));
    }
    const y = this.root.scrollTop;
    this.root.replaceChildren(...kids);
    this.root.scrollTop = y;
  },
  update() { if (this.sig() !== this.lastSig) this.build(); },
};

// ---------- Ascension ----------
export const ascensionPage = {
  title: 'Ascension', back: 'more',
  render(root) { this.root = root; this.build(); },
  build() {
    const s = game.state, total = totalLevel(s), ok = canAscend(s), gain = shardsOnAscend(s);
    this.sig = JSON.stringify([total, s.shards, s.ascPerks, s.ascensions]);
    const kids = [
      h('div.banner', h('div', h('div.label', 'Ascension Shards'), h('div.big', fmt(s.shards))),
        h('div.right', h('div.label', 'times ascended'), h('div.big.dim', String(s.ascensions)))),
      h('div.panel',
        h('p', 'Ascending starts your wizard again in exchange for Ascension Shards, which buy permanent perks. Your first Ascension also opens the Astral Rift.'),
        h('p.sub', 'You lose: skill levels, everything in the bank, all gear, gold and talents (points come back as you level).'),
        h('p.sub', 'You keep: pets, mastery, the bestiary, records, quests, Guild Marks, shop upgrades and perks.'),
        h('p.sub', ok ? `Ascending now gives ${gain} shard${gain === 1 ? '' : 's'}. Every 30 total levels past ${ASCENSION.minTotalLevel} adds one more.` : `Needs total level ${ASCENSION.minTotalLevel}. You are at ${total}.`),
        h('button.btn.danger.wide', { disabled: !ok, onclick: () => confirmSheet('Ascend?', `Your levels, bank, gear, gold and talents are reset. You gain ${gain} Ascension Shards. This cannot be undone.`, 'Ascend', () => {
          const r = ascend(s); if (!r.ok) return toast(r.why); toast(`Ascended! +${r.shards} shards`, 'level'); noteAscension(s.ascensions); game.onChange(); this.build();
        }, true) }, ok ? `Ascend for ${gain} shards` : 'Not ready yet')),
      h('h3.group', 'Perks'),
    ];
    for (const p of ASC_PERKS) {
      const rank = s.ascPerks[p.id] || 0, out = rank >= p.max, cost = out ? 0 : p.cost(rank);
      kids.push(h('button.card' + (rank ? '.active' : '') + (out ? '.locked' : ''), { onclick: () => { const r = buyPerk(s, p.id); if (!r.ok) toast(r.why); else { game.onChange(); this.build(); } } },
        tile('#b0a0ff', p.name[0], 'lg'), h('div.grow',
          h('div.name', p.name, h('span.pill' + (out ? '.lock' : s.shards >= cost ? '.go' : ''), out ? 'Max' : `${cost} shard${cost === 1 ? '' : 's'}`)),
          h('div.sub', `${p.text}${p.max > 1 ? ' per rank' : ''} · ${rank}/${p.max}`))));
    }
    const y = this.root.scrollTop;
    this.root.replaceChildren(...kids);
    this.root.scrollTop = y;
  },
  update() { const s = game.state; if (JSON.stringify([totalLevel(s), s.shards, s.ascPerks, s.ascensions]) !== this.sig) this.build(); },
};
