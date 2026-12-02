// Global tuning knobs. Change numbers here, not in the engine.
export const CONFIG = {
  saveKey: 'wyrmspire.save.v1',
  saveVersion: 1,
  tickMs: 100,              // game loop step
  autosaveMs: 10_000,
  offlineCapHours: 12,      // base cap, upgrades add to this later
  offlineMinMs: 60_000,     // gaps shorter than this show no summary
  maxLevel: 99,
};
