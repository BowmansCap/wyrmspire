// Save shape, load/save and migrations. No DOM in here.
import { CONFIG } from './data/config.js';
import { SKILLS } from './data/skills.js';

export function newState(now = Date.now()) {
  const s0 = {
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
    stats: { actions: 0, goldEarned: 0, itemsGathered: 0, kills: 0, deaths: 0 },

    // Combat
    hp: 0,
    combat: null,           // the fight in progress (see engine/combat.js)
    equip: {},              // slot -> gear instance
    bag: [],                // unequipped gear instances
    nextUid: 1,
    rotation: ['arcane_1', null, null],
    foodId: null,           // healing food eaten automatically
    autoEat: 0.4,           // eat when HP falls below this share
    autoSalvage: -1,        // -1 off, else salvage new gear at or below this rarity index
    kills: {},              // monsterId -> kills
    records: {},            // boss or dungeon id -> best time in ms
    dungeonClears: {},
    lastDeath: null,

    // Pets
    pets: [],               // { uid, family, form, element?, xp }
    activePet: null,        // uid of the pet fighting beside you
    duty: [],               // { pet, action, progressMs } pets out gathering
    incubators: [],         // { egg, leftMs, totalMs }

    // Talents, quests, Ascension
    talents: {},            // nodeId -> rank
    respecs: 0,
    quests: {},             // chainId -> { step, n }
    questPerks: [],         // permanent { stat, value } rewards from quest chains
    daily: null,            // { day, tasks }
    marks: 0,               // Guild Marks
    shop: {},               // shop upgrade id -> rank
    ascensions: 0,
    shards: 0,
    ascPerks: {},           // perk id -> rank
  };
  s0.bank.arcane_rune = 300;   // enough for the first few goblins
  return s0;
}

// Bring an older or partial save up to the current shape.
export function migrate(raw) {
  const fresh = newState(raw.createdAt || Date.now());
  const s = { ...fresh, ...raw };
  s.skills = { ...fresh.skills, ...(raw.skills || {}) };
  s.stats = { ...fresh.stats, ...(raw.stats || {}) };
  s.bank = raw.bank || {};
  if (raw.kills === undefined) s.bank = { ...fresh.bank, ...s.bank };   // saves from before combat get the starter runes
  for (const k of ['equip', 'kills', 'records', 'dungeonClears']) s[k] = raw[k] || {};
  s.bag = raw.bag || [];
  s.rotation = fresh.rotation.map((d, i) => (raw.rotation ? raw.rotation[i] ?? null : d));
  s.mastery = raw.mastery || {};
  s.pool = raw.pool || {};
  s.tools = raw.tools || {};
  s.buffs = {
    potion: Array.from({ length: Math.max(fresh.buffs.potion.length, raw.buffs?.potion?.length || 0) }, (_, i) => raw.buffs?.potion?.[i] || null),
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
