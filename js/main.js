// Boot and game loop.
import { CONFIG } from './data/config.js';
import { game, initGame, save } from './game.js';
import { processTime } from './engine/actions.js';
import { applyAway } from './engine/offline.js';
import { SKILL_BY_ID } from './data/skills.js';
import { ACTION_BY_ID } from './data/actions.js';
import { ITEM_BY_ID } from './data/items.js';
import { MONSTER_BY_ID, DUNGEON_BY_ID } from './data/monsters.js';
import { mountApp, refresh, frame, rerender } from './ui/app.js';
import { showAwaySummary } from './ui/offline.js';
import { showDeath } from './ui/combat.js';
import { toast } from './ui/dom.js';
import { gearName, rarityOf } from './ui/text.js';
import { findPet, petForm } from './engine/pets.js';
import { ensureDaily, questsReady } from './engine/quests.js';
import { NET } from './net/config.js';
import { online, initOnline, syncNow, noteSummary } from './net/online.js';
import { showConflict } from './ui/online.js';

if (location.hostname === 'localhost' && location.search.includes('fake')) await import('../tools/fake-supabase.js');

initGame();
ensureDaily(game.state, Date.now());
setInterval(() => { if (ensureDaily(game.state, Date.now())) game.onChange(); }, 60_000);
let lastSeenState = game.state;
game.onChange = () => {
  if (game.state !== lastSeenState) { lastSeenState = game.state; rerender(); }
  else refresh();
};
mountApp();

let readyBefore = 0;
function announce(sum) {
  for (const [id, lv] of Object.entries(sum.levels)) toast(`${SKILL_BY_ID[id].name} level ${lv.to}!`, 'level');
  for (const id of sum.unlocks) toast(`Unlocked: ${ACTION_BY_ID[id].name}`, 'unlock');
  for (const [id, lv] of Object.entries(sum.masteryUps)) if (lv % 5 === 0 || lv === 99) toast(`${ACTION_BY_ID[id].name} mastery ${lv}`, 'unlock');
  for (const id of sum.buffsOut || []) toast(`${ITEM_BY_ID[id].name} ran out`);
  for (const g of sum.gear) if (sum.wasCombat || g.rarity >= 2) toast(`${rarityOf(g).name} ${gearName(g)}!`, g.rarity >= 2 ? 'level' : 'unlock');
  for (const id of Object.keys(sum.kills)) {
    const m = MONSTER_BY_ID[id];
    if (m.boss && game.state.kills[id] === 1) toast(`${m.name} defeated! A new zone opens.`, 'level');
  }
  if (sum.dungeonClears) toast(`${DUNGEON_BY_ID[game.state.combat?.dungeon?.id]?.name || 'Dungeon'} cleared! Chest collected.`, 'level');
  for (const uid of sum.hatched || []) { const p = findPet(game.state, uid); if (p) toast(`An egg hatched: ${petForm(p).name}!`, 'level'); }
  for (const [uid, lv] of Object.entries(sum.petLevels || {})) { const p = findPet(game.state, +uid); if (p && (lv % 5 === 0)) toast(`${petForm(p).name} reached level ${lv}`, 'unlock'); }
  const ready = questsReady(game.state);
  if (ready > readyBefore) toast('Quest complete! Claim it under More › Quests.', 'level');
  readyBefore = ready;
  if (sum.stopped) toast(sum.stopped);
  if (sum.died) showDeath(sum);
}

const happened = sum => sum.background || sum.actions || sum.hits?.length || Object.keys(sum.kills).length || sum.died;

// One step of the clock. Short gaps are live play; long gaps (tab asleep,
// phone locked, app closed) go through the offline path and get a summary.
function step() {
  const now = Date.now();
  const dt = now - game.lastTick;
  game.lastTick = now;
  if (dt <= 0) return;
  if (dt >= CONFIG.offlineMinMs) {
    const sum = applyAway(game.state, dt);
    if (sum) { showAwaySummary(sum); refresh(); save(); }
    return;
  }
  const sum = processTime(game.state, dt, Math.random, true);
  if (happened(sum)) { announce(sum); noteSummary(sum, game.state); refresh(sum); }
}

// Time away since the last save.
{
  const away = Date.now() - game.state.savedAt;
  if (!game.isNew && away >= CONFIG.offlineMinMs) {
    const sum = applyAway(game.state, away);
    if (sum) showAwaySummary(sum);
  } else if (!game.isNew && away > 0) {
    processTime(game.state, away);
  }
  game.lastTick = Date.now();
  refresh();
  save();
}

setInterval(step, CONFIG.tickMs);
setInterval(save, CONFIG.autosaveMs);
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); syncNow(); } else step(); });

// Online: optional, and never in the way of playing.
online.onChange = () => { showConflict(); refresh(); };
initOnline();
setInterval(syncNow, NET.syncMs);
window.addEventListener('pagehide', save);

(function loop() { frame(); requestAnimationFrame(loop); })();

// Handy for testing from the console.
window.wyrmspire = game;

// Offline cache: a small service worker keeps the game's own files so it opens with no signal.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(async () => {
    // Store everything this visit loaded, so the very first visit is enough to play offline.
    const urls = [location.pathname, ...performance.getEntriesByType('resource').map(e => e.name)]
      .filter(u => new URL(u, location.href).origin === location.origin && !u.includes('/tools/'));
    const cache = await caches.open('wyrmspire-v1');
    await Promise.all([...new Set(urls)].map(u => cache.add(u).catch(() => {})));
  }).catch(() => {});
}
