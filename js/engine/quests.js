// Quest chains, daily tasks and the Guild Mark shop.
// state.quests[chainId] = { step, n }; a chain is finished when step === steps.length.
// state.daily = { day, tasks: [{ type, zone?, item?, n, have, claimed }] }
import { QUEST_CHAINS, CHAIN_BY_ID, DAILY } from '../data/quests.js';
import { ZONES, MONSTER_BY_ID } from '../data/monsters.js';
import { ACTIONS } from '../data/actions.js';
import { SKILL_BY_ID } from '../data/skills.js';
import { ITEM_BY_ID } from '../data/items.js';
import { SHOP_BY_ID } from '../data/ascension.js';
import { skillLevel, totalLevel, addItem } from './core.js';
import { zoneUnlocked } from './combat.js';

const zoneKillsIn = (sum, zone) => Object.entries(sum.kills).reduce((n, [id, k]) => n + (MONSTER_BY_ID[id].zone === zone && !MONSTER_BY_ID[id].dboss ? k : 0), 0);

// How much of a goal this stretch of play covered.
function gained(goal, sum) {
  switch (goal.type) {
    case 'kill': return sum.kills[goal.monster] || 0;
    case 'kills': return zoneKillsIn(sum, goal.zone);
    case 'gain': return sum.items[goal.item] || 0;
    case 'hatch': return sum.hatched?.length || 0;
    case 'dungeon': return sum.dungeons?.[goal.id] || 0;
    default: return 0;
  }
}

export function questView(state) {
  return QUEST_CHAINS.filter(c => zoneUnlocked(state, c.zone)).map(c => {
    const q = state.quests[c.id] || { step: 0, n: 0 }, step = c.steps[q.step] || null;
    const have = !step ? 0 : step.type === 'level' ? skillLevel(state, step.skill) : Math.min(q.n, step.n);
    return { chain: c, index: q.step, step, have, ready: !!step && have >= step.n, done: !step };
  });
}
export const questsReady = state => questView(state).filter(q => q.ready).length
  + (state.daily ? state.daily.tasks.filter(t => !t.claimed && t.have >= t.n).length : 0);

export function trackQuests(state, sum) {
  for (const c of QUEST_CHAINS) {
    const q = state.quests[c.id] || { step: 0, n: 0 }, step = c.steps[q.step];
    if (!step || step.type === 'level' || !zoneUnlocked(state, c.zone)) continue;
    const g = gained(step, sum);
    if (g) { q.n += g; state.quests[c.id] = q; }
  }
  for (const t of state.daily?.tasks || []) if (!t.claimed) t.have = Math.min(t.n, t.have + gained(t, sum));
}

function pay(state, reward) {
  if (reward.gold) { state.gold += reward.gold; state.stats.goldEarned += reward.gold; }
  if (reward.marks) state.marks += reward.marks;
  for (const [item, qty] of reward.items || []) addItem(state, item, qty);
  if (reward.perk) state.questPerks.push({ ...reward.perk });
}

export function claimQuest(state, chainId) {
  const v = questView(state).find(q => q.chain.id === chainId);
  if (!v?.ready) return null;
  pay(state, v.step.reward);
  state.quests[chainId] = { step: v.index + 1, n: 0 };
  return v.step.reward;
}

// ---------- Daily tasks ----------
export const dayNumber = now => Math.floor(now / 86400000);
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Three tasks sized to what the player can do today: one fight, one gather, one craft.
export function ensureDaily(state, now) {
  const day = dayNumber(now);
  if (state.daily?.day === day) return false;
  const rng = seeded(day * 7919 + (state.createdAt % 100000));
  const zone = [...ZONES].reverse().find(z => zoneUnlocked(state, z.id));
  const pick = group => {
    const known = ACTIONS.filter(a => SKILL_BY_ID[a.skill].group === group && !a.gear && a.out.length && skillLevel(state, a.skill) >= a.level && !ITEM_BY_ID[a.out[0].item].tool)
      .sort((a, b) => b.level - a.level).slice(0, 6);
    return known[Math.floor(rng() * known.length)];
  };
  const g = pick('Gathering'), c = pick('Crafting');
  state.daily = { day, tasks: [
    { type: 'kills', zone: zone.id, n: DAILY.killCount, have: 0, claimed: false },
    { type: 'gain', item: g.out[0].item, n: DAILY.gatherCount, have: 0, claimed: false },
    { type: 'gain', item: c.out[0].item, n: DAILY.craftCount * c.out[0].qty, have: 0, claimed: false },
  ] };
  return true;
}

export const dailyReward = state => ({ gold: DAILY.gold(totalLevel(state)), marks: DAILY.marks });
export function claimDaily(state, index) {
  const t = state.daily?.tasks[index];
  if (!t || t.claimed || t.have < t.n) return null;
  const reward = dailyReward(state);
  pay(state, reward);
  t.claimed = true;
  return reward;
}

// ---------- Guild Mark shop ----------
export function buyShop(state, id) {
  const item = SHOP_BY_ID[id], rank = state.shop[id] || 0;
  if (!item || rank >= item.max) return { ok: false, why: 'Sold out' };
  const cost = item.cost(rank);
  if (state.marks < cost) return { ok: false, why: 'Not enough Guild Marks' };
  state.marks -= cost;
  state.shop[id] = rank + 1;
  return { ok: true };
}
export { CHAIN_BY_ID };
