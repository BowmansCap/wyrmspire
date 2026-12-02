// Boot and game loop.
import { CONFIG } from './data/config.js';
import { game, initGame, save } from './game.js';
import { processTime } from './engine/actions.js';
import { applyAway } from './engine/offline.js';
import { SKILL_BY_ID } from './data/skills.js';
import { ACTION_BY_ID } from './data/actions.js';
import { ITEM_BY_ID } from './data/items.js';
import { mountApp, refresh, frame, rerender } from './ui/app.js';
import { showAwaySummary } from './ui/offline.js';
import { toast } from './ui/dom.js';

initGame();
let lastSeenState = game.state;
game.onChange = () => {
  if (game.state !== lastSeenState) { lastSeenState = game.state; rerender(); }
  else refresh();
};
mountApp();

function announce(sum) {
  for (const [id, lv] of Object.entries(sum.levels)) toast(`${SKILL_BY_ID[id].name} level ${lv.to}!`, 'level');
  for (const id of sum.unlocks) toast(`Unlocked: ${ACTION_BY_ID[id].name}`, 'unlock');
  for (const [id, lv] of Object.entries(sum.masteryUps)) if (lv % 5 === 0 || lv === 99) toast(`${ACTION_BY_ID[id].name} mastery ${lv}`, 'unlock');
  for (const id of sum.buffsOut || []) toast(`${ITEM_BY_ID[id].name} ran out`);
  if (sum.stopped) toast(sum.stopped);
}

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
  const sum = processTime(game.state, dt);
  if (sum.actions) { announce(sum); refresh(); }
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
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else step(); });
window.addEventListener('pagehide', save);

(function loop() { frame(); requestAnimationFrame(loop); })();

// Handy for testing from the console.
window.wyrmspire = game;
