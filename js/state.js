// Save shape, load/save and migrations. No DOM in here.
import { CONFIG } from './data/config.js';
import { SKILLS } from './data/skills.js';

export function newState(now = Date.now()) {
  return {
    version: CONFIG.saveVersion,
    createdAt: now,
    savedAt: now,
    playTimeMs: 0,          // time with an action running, live or offline
    gold: 0,
    skills: Object.fromEntries(SKILLS.map(s => [s.id, { xp: 0 }])),
    bank: {},               // itemId -> qty
    active: null,           // { id, progressMs }
    mastery: {},            // actionId -> mastery XP
    pool: {},               // skillId -> mastery pool XP
    tools: {},              // skillId -> equipped tool itemId
    buffs: {                // each slot: null or { id, charges }
      potion: Array(CONFIG.potionSlots).fill(null),
      feast: Array(CONFIG.feastSlots).fill(null),
    },
    stats: { actions: 0, goldEarned: 0, itemsGathered: 0 },
  };
}

// Bring an older or partial save up to the current shape.
export function migrate(raw) {
  const fresh = newState(raw.createdAt || Date.now());
  const s = { ...fresh, ...raw };
  s.skills = { ...fresh.skills, ...(raw.skills || {}) };
  s.stats = { ...fresh.stats, ...(raw.stats || {}) };
  s.bank = raw.bank || {};
  s.mastery = raw.mastery || {};
  s.pool = raw.pool || {};
  s.tools = raw.tools || {};
  s.buffs = {
    potion: fresh.buffs.potion.map((_, i) => raw.buffs?.potion?.[i] || null),
    feast: fresh.buffs.feast.map((_, i) => raw.buffs?.feast?.[i] || null),
  };
  s.version = CONFIG.saveVersion;
  return s;
}

const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);

export function loadState() {
  try {
    const txt = store()?.getItem(CONFIG.saveKey);
    if (!txt) return null;
    return migrate(JSON.parse(txt));
  } catch (e) {
    console.error('Save could not be read', e);
    return null;
  }
}

export function saveState(state, now = Date.now()) {
  state.savedAt = now;
  try {
    store()?.setItem(CONFIG.saveKey, JSON.stringify(state));
    return true;
  } catch (e) {
    console.error('Save failed', e);
    return false;
  }
}

export function wipeState() {
  store()?.removeItem(CONFIG.saveKey);
}

export const exportState = state => btoa(unescape(encodeURIComponent(JSON.stringify(state))));
export function importState(text) {
  const raw = JSON.parse(decodeURIComponent(escape(atob(text.trim()))));
  if (!raw || typeof raw !== 'object' || !raw.skills) throw new Error('Not a Wyrmspire save');
  return migrate(raw);
}
