# Wyrmspire — design doc (draft 1, for review)

A mobile-first idle skilling game for a small group of friends. High fantasy: you are an apprentice wizard at the foot of the Wyrmspire, working up from goblin caves to the dragon peaks.

Nothing is coded yet. Everything below is a proposal; numbers are starting points that the simulation script will tune.

---

## 1. Decisions I need from you

| # | Question | My recommendation |
|---|---|---|
| 1 | Title | **Wyrmspire** |
| 2 | GitHub repo visibility | **Public.** GitHub Pages on a free account only serves public repos. A private repo needs GitHub Pro. The Supabase anon key is designed to be public, so a public repo is safe as long as row level security is on (it will be). |
| 3 | Simulation runtime | Node.js is not installed on this PC. Either I install it (one `winget` command, your OK needed), or the simulator runs as a hidden page in the browser. **Recommend installing Node**: faster, and it also gives a local test server. |
| 4 | What Ascension resets | See section 12. Recommend: skill levels, bank, gear and gold reset; pets, mastery, bestiary and cosmetics are kept. |
| 5 | Cheat resistance | See section 14. Saves are local-first, so a determined friend can edit their save. Trades and guild boss damage are checked on the server; leaderboards get plausibility checks only. Fine for a friend group, not for strangers. |

---

## 2. Tech layout

No framework, no build step. ES modules loaded straight from `index.html`.

```
index.html, manifest.webmanifest, sw.js (offline cache)
css/            base.css, layout.css, components.css
js/
  main.js       boot, game loop (100 ms tick), page router
  state.js      save shape, versioned migrations, load/save
  engine/       actions.js, combat.js, offline.js, mastery.js, loot.js,
                gear.js, pets.js, talents.js, quests.js, dungeon.js, ascension.js
  data/         ALL balance: skills.js, items.js, actions.js, monsters.js, zones.js,
                spells.js, gear.js, affixes.js, sets.js, pets.js, talents.js,
                quests.js, dungeons.js, ascension.js, formulas.js, config.js
  art/          palette.js, sprites/*.js (pixel grids as strings), render.js, font.js
  ui/           one module per screen + shared widgets
  net/          supabase.js, sync.js, leaderboards.js, trades.js, guildboss.js, feed.js
tools/          sim.js (headless player), sim-report.js
supabase/       schema.sql, README steps
```

Rules that keep it tweakable:
- `engine/` never contains numbers; it reads `data/` and `formulas.js`.
- `engine/` never touches the DOM, so the simulator can import it unchanged.
- The Supabase client is the one external script, loaded from a CDN as an ES module. If it fails to load, the game runs offline.

Save: one JSON object in `localStorage` (`wyrmspire.save.v1`), written every 10 s and on page hide. It carries `savedAt`, `playTime` and a `version` for migrations.

---

## 3. Core loop and XP

- One active action at a time (a skill action, a combat zone or a dungeon). Pets on gather duty are the only background income.
- Each action: timer bar → XP + mastery XP + items → repeat until stopped or out of inputs.
- XP curve (levels 1–99): `xp(L) = floor( Σ_{n=1}^{L-1} floor(n + 300·2^(n/7)) / 4 )`. Level 2 = 83 XP, level 50 ≈ 101k, level 99 ≈ 13.03M. Level 92 is the halfway point, which is what gives the long tail.
- First unlocks: each gathering skill unlocks its second action at level 3 (174 XP, under 1 minute at 10 XP per 3 s action) and a third at level 5.

---

## 4. Skills (10) and how they feed each other

| Skill | Makes | Feeds |
|---|---|---|
| **Herbalism** | herbs, seeds, fungi | Alchemy (potions), Cooking (seasoning), Taming (pet feed) |
| **Mining** | ore, gems, mana crystals | Enchanting (gear, tools), Runecrafting (crystals → runes), Alchemy (mineral salts) |
| **Beast Hunting** | hides, bones, meat, common eggs | Cooking (meat), Enchanting (leather robes), Taming (eggs), Alchemy (fangs) |
| **Fishing** | fish, pearls, rare sunken caches | Cooking (food), Alchemy (oils, scales), Taming (treats) |
| **Alchemy** | potions, hatching tonics, inks | Spellcasting and every skill (buffs), Taming (tonics), Runecrafting (inks for high runes) |
| **Enchanting** | staves, robes, jewellery, gathering tools, pet collars; affix rerolls | Spellcasting (gear), all gathering skills (tools), Taming (collars) |
| **Runecrafting** | runes for 5 schools + utility runes | Spellcasting (rune cost per cast), Enchanting (rerolls burn runes) |
| **Cooking** | healing food, buff feasts, pet treats | Spellcasting (auto-eat), all skills (feast buffs), Taming (pet XP treats) |
| **Spellcasting** | gold, essences, rare reagents, boss eggs, uniques | Enchanting (essences), Alchemy (reagents), Taming (dragon eggs), Runecrafting (rune shards) |
| **Beast Taming** | pets | Spellcasting (combat pet), all gathering skills (pets on gather duty) |

Every skill has at least two outgoing arrows and at least two incoming ones.

Action counts: about 10–12 actions per gathering skill, 15–25 recipes per crafting skill, unlocked every 5–10 levels. Action time 3 s at level 1 rising to 6–10 s for top-tier actions, with XP per second climbing roughly ×1.5 per tier.

Resource tiers line up with zones: Copper/Marshleaf (T1) → Iron → Silver → Frostiron → Emberite → Shadowsteel → Dragonglass (T7) → Astral (T8, post-Ascension).

---

## 5. Mastery

- Every action has its own mastery level 1–99 (same curve as skills). Mastery XP per completion = action time in seconds × a per-skill factor, so slow actions are not punished.
- Perks per action:
  - every 10 levels: +2% double yield (gathering) or +2% resource preservation (crafting)
  - level 25: −5% action time
  - level 50: +1 base yield (gathering) or 5% chance to craft a higher rarity (gear)
  - level 75: −10% action time (total −15%)
  - level 99: signature perk, written per action (e.g. Dragonglass ore: 10% chance of a bonus gem)
- Mastery pool per skill: 25% of all mastery XP earned in that skill also fills the pool. Pool cap = 500,000 × number of actions in the skill. Milestones:
  - 10%: +5% skill XP
  - 25%: +5% mastery XP for this skill
  - 50%: skill-specific unlock (e.g. Mining: gem finds on every node; Runecrafting: 10% chance to craft double runes)
  - 95%: skill capstone (e.g. Cooking: food never burns; Alchemy: potions get +1 charge per 10)
- Pool XP can be spent to raise any one action's mastery directly, which drops you below a milestone if you overspend. That is the choice.

---

## 6. Combat

Auto-battle on a 100 ms tick. The player casts their spell rotation; the monster swings on its own timer.

**Player stats**
- Max HP = 100 + 10 × Spellcasting level + gear
- Spell Power (SP) = staff power + gear + talents
- Accuracy = 50 + 4 × level + gear; Ward (damage reduction) from robes; Crit 5% base, ×1.5 damage

**Formulas** (all in `data/formulas.js`)
- Hit chance = `clamp(acc / (acc + monster.evasion), 0.05, 0.95)` and the same shape for monsters hitting you.
- Spell damage = `(spell.base + SP × spell.coef) × (1 + school bonus) × affinity × crit`, rolled 85–100%.
- Affinity: weak ×1.5, neutral ×1.0, resistant ×0.5, immune ×0.1.
- Damage taken = `monster hit × 100 / (100 + Ward)`.

**Spell schools**

| School | Identity | Rider effect |
|---|---|---|
| Fire | highest raw damage | Burn: damage over time |
| Frost | safest | Chill: slows monster attack speed |
| Arcane | fast casts, cheap runes | Stacking Spell Power per hit, resets on kill |
| Nature | sustain | Heals a share of damage dealt |
| Shadow | boss killer | Curse: target takes more damage, costs a little HP per cast |

About 6 spells per school across levels 1–90 (30 in total), plus 5 Astral spells after Ascension. Each spell costs runes per cast (1–4 runes of its school, higher tiers also need a utility rune).

**Rotation**: 3 spell slots, cast in order, each with its own cast time. If you run out of runes for a slot it is skipped; with no castable spell you fall back to a weak free Wand Spark. Mixing schools is allowed and is how you handle zones with mixed weaknesses.

**Auto-eat**: a slider (default 40% HP). Food is eaten from the equipped food slot only. **Death**: combat stops, nothing is lost, and you get a note saying what killed you and its weakness.

**Zones**

| # | Zone | Level | Monsters (4 + boss) | Mostly weak to | Mostly resists |
|---|---|---|---|---|---|
| 1 | Goblin Warrens | 1 | Goblin Runt, Cave Rat, Goblin Slinger, Goblin Shaman · **Grukk the Warchief** | Fire | — |
| 2 | Whispering Wood | 12 | Dire Wolf, Giant Spider, Thornling, Wood Wisp · **The Elder Treant** | Fire | Nature |
| 3 | Sunken Crypt | 25 | Skeleton, Ghoul, Wraith, Bone Mage · **Lich Varnak** | Fire, Arcane | Shadow, Frost |
| 4 | Frostfang Tundra | 40 | Ice Wolf, Yeti, Frost Wisp, Ice Troll · **Jotun Hrimgar** | Fire | Frost |
| 5 | Emberforge Wastes | 55 | Magma Imp, Ash Hound, Fire Elemental, Obsidian Golem · **The Forge Tyrant** | Frost | Fire |
| 6 | Shadowfen | 70 | Bog Hag, Shade, Venom Hydra, Nightstalker · **The Hollow King** | Arcane, Nature | Shadow |
| 7 | Dragon Peaks | 85 | Wyvern, Drake Whelp, Stormwing, Elder Drake · **Vyraxis the Ashen** | varies per dragon | varies per dragon |
| 8 | Astral Rift (Ascension 1+) | 99 | Void Spawn, Star Eater, Rift Stalker, Astral Wyrm · **The Unmade** | rotates daily | rotates daily |

Weaknesses are set per monster, not per zone, and each zone has at least one monster that breaks the pattern. Zone 7 dragons each have a different element, so one fixed build cannot farm the whole zone efficiently.

A zone unlocks when you kill the previous zone's boss. The boss unlocks after 50 kills in its zone.

**Drops**: every monster has a table of always (gold, bones), common, uncommon and rare (1/100 to 1/2,000) entries. Bosses have a 1/5,000 legendary and a small egg chance.

---

## 7. Gear

- **Slots (8)**: staff, tome, hat, robe, gloves, boots, amulet, ring.
- **Tiers** T1–T8, one per zone. Crafted with Enchanting from that tier's ore, hide and essence.
- **Rarity**: Common (0 affixes), Magic (1), Rare (2), Epic (3), Legendary (4, drop-only uniques with a fixed special effect). Craft roll: 60 / 28 / 10 / 2%, shifted by mastery and talents.
- **Affixes** (about 30): +% school damage, +Spell Power, +HP, +Ward, +crit, cast speed, rune preservation, lifesteal, +% skill XP, +% gold, double-drop chance, pet damage, and so on. Each has 5 value bands tied to gear tier.
- **Enchanting actions on gear**: reroll one affix (costs runes + essence, the other affixes stay), reroll all (cheaper per affix), upgrade rarity (expensive, small fail chance that consumes materials only).
- **Sets**: 7 crafted sets (one per zone, 2-piece and 4-piece bonuses) and 6 dungeon sets (2 / 4 / 6-piece). Example: *Emberweave*, 2pc +15% Fire damage, 4pc Burn can crit. Mixing two 4-piece sets across 8 slots is the intended build puzzle.
- **Gathering tools**: sickle, pickaxe, snare, rod. Separate tool slots, tiered, give speed and yield for their skill.

---

## 8. Potions and food

- **Loadout**: 2 potion slots, 1 feast slot, 1 healing-food slot. Talents and Ascension can add one potion slot.
- Potions have charges and use one per action (or per kill in combat), so a stack lasts a known amount of activity, not wall-clock time. This makes offline maths exact.
- Examples: Potion of Haste (−8% action time), Miner's Draught (+10% ore double chance), Firebrand Elixir (+15% Fire damage), Wardstone Tonic (+Ward), Sage's Brew (+6% XP), Lucky Philtre (rare drop chance).
- Feasts are skilling or combat buffs lasting N actions. Healing food is only for auto-eat.

---

## 9. Beast Taming

- **Eggs**: common eggs from Beast Hunting and Fishing, uncommon from zone monsters, **dragon eggs** only from zone 5–8 bosses and dungeon bosses.
- **Hatching** is a Taming action that takes an incubator slot (starts at 1) and a hatching tonic from Alchemy. Hatch time 10 minutes to 8 hours by rarity; it progresses offline.
- **Families (8)**: Wolf, Owl, Slime, Boar, Serpent, Sprite, Golem, Dragon.
- **Levels** 1–60 from combat kills (active pet), gathering duty, or treats from Cooking.
- **Evolution**: at pet level 20 and 45 each pet chooses one of two branches (4 final forms per family). Example: Wolf → *Frostfang* (Frost damage, chill chance) or *Packleader* (+gather speed for all pets); Frostfang → *Fenrir* or *Winter Stalker*. Evolution costs items from the matching zone and is permanent for that pet.
- **Dragons**: hatch with an element (fire, frost, arcane, nature, shadow) that is rolled from the boss that dropped the egg. A dragon adds its element's damage and boosts your spells of that school.
- **Active pet (1)**: attacks on its own timer and gives a passive.
- **Gather duty**: 2 slots (up to 5 via talents and Ascension). A pet on duty runs one gathering action you have unlocked at 20% of your speed, no mastery XP, 25% skill XP. Runs offline.
- Taming level gates which eggs you can hatch and how many pets you can stable.

---

## 10. Talents

- 1 point per 10 total levels: 99 points at max total level 990. Ascension perks add up to 15 more.
- Three branches of 45 points each (135 to take everything, so you cannot):
  - **Archmage** (combat): school specialisations, crit, cast speed, rune preservation, capstone *Spellweaver* (every third cast in a rotation is free and empowered).
  - **Artificer** (crafting and gathering): preservation, rarity chance, action speed, +1 potion slot, capstone *Masterwork* (crafted gear can roll one affix a band higher).
  - **Beastmaster** (pets): pet damage, +gather slots, gather-duty speed, pet XP, capstone *Bonded* (active pet copies 25% of your Spell Power and shares your potion effects).
- Each branch has 5 rows; a row unlocks after 8 points in the branch. A few nodes are either/or choices.
- Respec: gold cost = 1,000 × points spent × (1 + respecs done, capped at ×5).

---

## 11. Quests, bestiary, dungeons

**Quests**
- A story chain per zone (about 8 steps each: kill, gather, craft, hatch), rewarding gold, an item and a slot or feature unlock where it makes sense (e.g. the second incubator).
- Three rotating daily tasks from a pool, scaled to your levels, rewarding gold and Guild Marks (currency for a small shop: bank cosmetics, offline cap upgrades, respec tokens).

**Bestiary**
- Each monster entry fills at 10 / 100 / 1,000 kills: reveals weaknesses, then full drop table with rates, then a permanent +5% damage against it and +5% drops from it.
- Completing every entry in a zone gives a permanent account bonus (zone 1: +2% all XP; zone 4: +5% max HP; and so on).

**Dungeons (7, one per zone, plus 1 Astral)**
- 5–10 waves then a boss. No banking, no loadout changes and no eating beyond the food stack you walk in with. Leaving or dying forfeits the run's loot chest (items already in your bank are never touched).
- Loot: dungeon set pieces, Legendary uniques, dragon eggs, dungeon-only reagents.
- Boss kill times are recorded for the leaderboard.

---

## 12. Ascension

- Available at total level 750 (of 990). Optional.
- **Resets**: skill levels, bank, gear, gold, quests, talents.
- **Keeps**: pets and their evolutions, all mastery levels and pools, bestiary, dungeon records, cosmetics, Guild Marks.
- **Grants**: Ascension Shards (1 + 1 per 30 total levels above 750) spent on a permanent perk grid: +XP%, +offline cap (12 h → up to 24 h), +talent points, +gather slot, +potion slot, start with T2 tools, keep one chosen gear piece.
- **Unlocks**: Astral tier (zone 8, T8 resources in every gathering skill gated on Ascension 1, Astral spells, the Astral dungeon). Each further Ascension raises the level of zone 8 and adds a shard multiplier.

---

## 13. Offline progress

- On load: `away = min(now − savedAt, cap)`, cap 12 h base.
- **Skilling**: exact count of completed actions, then loot and mastery rolled in bulk (expected value with binomial rolls for rare items). Stops when inputs or potion charges run out, same as live.
- **Combat**: the engine fights 200 sample kills at high speed, measures kills per hour, damage taken, food and rune use, and death chance; then applies that rate until the time, food or runes run out. If the sample shows you would die, offline combat ends at the expected time of death.
- **Pets and incubators**: same formulas as live.
- Summary screen: time away (and how much was over the cap), XP per skill, levels gained, items, kills, what stopped the action.
- Clock tampering: if the device clock goes backwards, no offline gains. When online, the server time is used to sanity-check.

---

## 14. Online (Supabase)

**Accounts**
- Supabase anonymous sign-in gives each device an auth user. A `players` row holds the display name (unique, 3–16 characters).
- **Recovery code**: a random 16-character code shown once (and viewable in settings). Only its hash is stored. On a new device you enter name + code; a database function re-links the new device's auth user to the existing player. Five wrong tries locks it for an hour.

**Cloud saves**
- Push every 2 minutes and on page hide when online. On load, compare `savedAt`: if the cloud is newer and local has unsynced play, or the two diverged, show a prompt with both summaries (total level, play time, last played) and let you pick. Otherwise newest wins silently.

**Tables** (row level security on all of them)

| Table | Holds | Who can write |
|---|---|---|
| `players` | id, display name, recovery hash, created | owner (name only), via function |
| `player_auth` | auth user → player link | functions only |
| `saves` | player id, save JSON, saved at, version | owner |
| `profiles` | public snapshot: skill levels, total level, gear, active pet, ascensions, combat rating | function `submit_profile` with checks |
| `boss_records` | player, boss or dungeon id, best time | function `submit_boss_time` |
| `trades` | from, to, item or gold, qty, status, timestamps | functions only |
| `trade_limits` | player, day, count, value sent | functions only |
| `guild_boss` | week, dragon id, max HP, HP left, killed at | functions only |
| `guild_boss_hits` | week, player, total damage, attacks used today | functions only |
| `guild_boss_rewards` | week, player, share, claimed | functions only |
| `feed` | player, kind (rare drop, level 99, ascension, boss kill), detail, time | function `post_feed`, rate limited |

Everyone signed in can read profiles, records, the boss and the feed. Saves and trades are readable only by the players involved.

**Database functions**
- `claim_name`, `set_recovery`, `recover_account`
- `submit_profile`: rejects levels above 99, XP below the last submission, XP gains faster than the best possible rate × time elapsed, unknown item ids.
- `send_trade`: checks the item is on the tradable list, quantity against the sender's latest cloud save, the daily limit (5 sent per day, plus a value cap that scales with the receiver's total level so a new player cannot be handed endgame gear), and that both players exist. The client removes the item locally and syncs before the call.
- `respond_trade` (accept / decline) and `claim_trade` (deliver to receiver, or return to sender on decline or 48 h expiry). Each trade can be claimed once.
- `guild_boss_attack`: the client sends no damage number. Each player gets 3 raid attacks a day. The server works out damage from the player's stored combat rating (itself capped by what their level allows) with a server-side random roll, subtracts it from the shared HP pool inside one transaction, and records the hit.
- `guild_boss_rollover`: on the first call after the weekly reset, pays out the old boss and spawns the next. Rewards if it died: Guild Marks and a dragon-egg chance scaled by share of damage, with a floor for anyone who attacked. Boss HP scales with the number of active players the week before.

**Limits to be upfront about**: saves live on the phone, so a friend who edits their save can post inflated but plausible numbers. Trades and boss damage cannot be forged beyond those caps. Real anti-cheat would need the whole game simulated on a server, which is out of scope for a free static site.

**Leaderboards**: total level, each of the 10 skills, each boss and dungeon best time, ascension count. Tapping a name opens the profile (gear, active pet, stats).

---

## 15. Art

- All sprites are authored in code as small text grids (one character per pixel, mapped to a palette index) in `js/art/sprites/`, drawn to canvas once and cached. No image files.
- Palette: 24 colours, dark fantasy (deep purples and blues for backgrounds, ember orange, bone, moss, arcane cyan, blood red). One palette file; recolouring it reskins everything. Tier and element variants reuse a base sprite with a palette swap.
- Sizes: 16×16 for items and skill icons; 32×32 for monsters, pets and the wizard; bosses 48×48.
- Animation: 2–4 frame idles for monsters, pets, the wizard and the active skill icon. Combat has a white hit flash, a small shake and floating damage numbers coloured by school.
- Fonts: headings in a 5×7 bitmap font drawn from code; numbers and body text in the system font at 15–16 px for readability.
- Rough count: ~150 item sprites (many are palette swaps), 10 skill icons, 36 monsters + 8 bosses, 32 pet forms + 5 dragons, the wizard. This is the biggest single chunk of work and quality will be "charming and readable", not hand-polished.

**UI**: portrait, single column. Fixed bottom nav with 5 tabs (Skills, Combat, Bank, Pets, More). The active action shows in a sticky bar above the nav on every screen. All tap targets 44 px or larger; item details open in bottom sheets on tap. Web app manifest and a service worker for home screen install and offline use.

---

## 16. Pacing targets (checked by the simulator)

| Milestone | Target | Measured (`tools/sim-full.js`, stage 4) |
|---|---|---|
| First new action unlocked | under 2 minutes | 54 seconds |
| First spell cast and goblin kill | under 10 minutes | first minute (you start with 300 runes) |
| Zone 2 | about 1 hour | 1.0 h |
| Zone 3 | about 2.5 hours | 2.0 h |
| Zone 4 | about 5 hours | 5.0 h |
| Zone 5 | about 12 hours | 12 h |
| Zone 6 | about 30 hours | 34 h |
| Zone 7 | about 80 hours | 103 h |
| Last zone boss | | about 300 h |
| First level 99 | about 150–200 hours in that skill | 125–150 h for a gathering skill (`tools/sim.js`) |
| First Ascension | about 400 hours | total level 750 is reached at roughly 300 h |
| Everything at 99 | 1,500+ hours | about 770 h of skilling for the eight non-combat skills, plus combat and Taming |

Hours are time with an action running, including offline time. Three scripts check this: `tools/sim.js` (skilling only, time to each level), `tools/sim-combat.js` (how every fight goes at the intended level and gear) and `tools/sim-full.js` (a whole playthrough: gear up for each zone, keep runes and food stocked, level, kill the boss). The simulated player never idles and never dies, so real players will be somewhat slower.

---

## 17. Build stages

Each stage ends playable and tested at 390×844.

1. **Core loop**: shell UI, bottom nav, action engine, XP, bank, local save, offline gains, 2 gathering skills.
2. **Skills and mastery**: all 8 non-combat skills, recipes, mastery and pools, potions and food loadout, simulator (first pass).
3. **Combat and gear**: zones 1–7, spells, runes, auto-eat, drops, gear, affixes, sets, bestiary, dungeons.
4. **Pets, talents, quests, Ascension**; simulator tuning pass.
5. **Supabase**: accounts, recovery, cloud saves, profiles, leaderboards, trades, guild boss, feed. Needs your project URL and anon key; I will give you the setup steps and full SQL at this point.
6. **Art and polish**: full sprite set, animations, combat effects, manifest, service worker, README.

Placeholder coloured squares stand in for sprites until stage 6, so earlier stages are about how it plays.
