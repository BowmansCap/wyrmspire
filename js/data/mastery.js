// Mastery tuning. Each action has its own mastery level (same XP curve as skills);
// each skill has a pool that fills from a share of the mastery XP earned in it.
export const MASTERY = {
  xpPerSecond: 12,          // mastery XP per second of base action time
  poolShare: 0.25,          // share of mastery XP that also goes to the skill's pool
  poolCapPerAction: 150_000,

  // Per-action perks. Gathering and crafting get different flavours.
  perks: {
    perTen: 0.02,           // every 10 levels: +2% double yield (gathering) or +2% preserve inputs (crafting)
    speed25: 0.05,          // level 25: -5% action time
    yield50: 1,             // level 50, gathering: +1 of the main item
    craftDouble50: 0.05,    // level 50, crafting: +5% chance to make double
    speed75: 0.10,          // level 75: a further -10% action time
    cap99: 0.10,            // level 99: +10% double (gathering, plus rare finds x2) or +10% preserve (crafting)
  },

  // Pool milestones, as a share of the pool cap. Effects apply to every action in the skill.
  pool: [
    { pct: 0.10, label: '+5% skill XP',                     effects: [{ stat: 'xp', value: 0.05 }] },
    { pct: 0.25, label: '+5% mastery XP',                   effects: [{ stat: 'masteryXp', value: 0.05 }] },
    { pct: 0.50, label: '+5% double yield / preserve',      effects: [{ stat: 'double', value: 0.05, group: 'Gathering' }, { stat: 'preserve', value: 0.05, group: 'Crafting' }] },
    { pct: 0.95, label: '-10% action time',                 effects: [{ stat: 'time', value: -0.10 }] },
  ],
};
