// Global tuning knobs. Change numbers here, not in the engine.
export const CONFIG = {
  saveKey: 'wyrmspire.save.v1',
  saveVersion: 1,
  tickMs: 100,              // game loop step
  autosaveMs: 10_000,
  offlineCapHours: 12,      // base cap, upgrades add to this later
  offlineMinMs: 60_000,     // gaps shorter than this show no summary
  maxLevel: 99,
  toolSpeedPerTier: 0.04,   // each tool tier takes 4% off its skill's action time
  minTimeMult: 0.25,        // actions can never get faster than a quarter of base time
  potionSlots: 2,
  feastSlots: 1,
};
