# Wyrmspire

An idle skilling game of wizards, beasts and dragons, made for phones. Plain HTML, CSS and JavaScript:
no framework, no build step, no image files (every sprite is drawn in code).

- Plays fully offline from the browser's own storage. Online play is optional.
- Ten skills, mastery, five spell schools, gear with rarities and sets, pets, talents, quests,
  dungeons, Ascension, eight zones.
- Online (when set up): cloud saves, leaderboards, profiles, gifts between friends, a weekly guild boss
  and an activity feed.

The design, with every formula and the pacing targets, is in [DESIGN.md](DESIGN.md).

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer, only for the local server and the test tools.

```
node tools/serve.js 8377
```

Then open http://localhost:8377. To see it phone-sized, open the browser's developer tools and pick a
phone from the device toolbar (390 x 844 is the size it was tested at).

## Put it on the web (GitHub Pages)

1. Make a new **public** repository on GitHub, for example `wyrmspire`. Leave it empty (no README).
2. In this folder:
   ```
   git remote add origin https://github.com/YOUR-NAME/wyrmspire.git
   git branch -M main
   git push -u origin main
   ```
3. On GitHub open the repository, then **Settings → Pages**. Under **Build and deployment** choose
   **Deploy from a branch**, branch **main**, folder **/ (root)**, and press **Save**.
4. After a minute or two the page shows the address: `https://YOUR-NAME.github.io/wyrmspire/`.
   That one link is what you send to friends.
5. On a phone, open the link and use the browser menu's **Add to Home Screen**. It then opens like an
   app, full screen, and works with no signal.

To publish a change later: commit it and `git push`. Phones pick up the new version the next time they
open the game while online.

The empty `.nojekyll` file tells GitHub to serve the files exactly as they are. Keep it.

## Set up online play (Supabase)

Skip this and the game still works; the Online screen just says it is not set up.

1. Sign in at https://supabase.com and press **New project**. Any name, any region near you, and a
   database password (you will not need it again for this). The free plan is enough.
2. **Allow anonymous sign-ins.** In the project: **Authentication → Sign In / Providers**, turn on
   **Allow anonymous sign-ins**, save. Players never enter an email or password; this is what lets the
   game make a quiet account for each device.
3. **Create the database.** Open **SQL Editor → New query**, paste in all of
   [supabase/schema.sql](supabase/schema.sql), press **Run**. Then do the same with
   [supabase/game_data.sql](supabase/game_data.sql). Both can be run again safely.
4. **Copy the two values.** In **Project Settings → API** (on newer dashboards, the **Connect** button
   or **API Keys**) copy the **Project URL** and the **anon public** key (it may be called the
   publishable key). Never use the `service_role` / secret key in the game.
5. Paste them into [js/net/config.js](js/net/config.js):
   ```js
   export const SUPABASE = {
     url: 'https://abcdefgh.supabase.co',
     anonKey: 'eyJ...',
   };
   ```
6. Commit and push. Open the game, go to **More → Online**, pick a name.

Both values are meant to be public. What protects the data is the database itself:

- Row level security is on for every table.
- A player can write one thing directly: their own cloud save.
- Everything else (names, profiles, boss times, gifts, guild boss hits, the feed) goes through database
  functions that check the request. A gift is checked against the sender's cloud save, the daily limit
  (5 a day) and a value cap for the receiver. Guild boss damage is worked out in the database from the
  player's stored rating, three attacks a day.

**The recovery code.** There is no email or password. Each player gets a recovery code on the Online
screen. Name plus code brings the wizard back on a new phone. Lose both the phone and the code and the
wizard is gone, so tell your friends to write it down.

**Know the limits.** This is built to be fair among friends, not to stop a determined cheat. The game
runs on the player's own phone, so a save can be edited; the database limits how fast a profile can
grow between updates and caps ratings by level, but it cannot replay anyone's whole game. Gifts move
bank items and gold only, not gear. Free Supabase projects pause after about a week with no activity;
press **Restore** in the dashboard if that happens.

## Checks and tools

| Command | What it does |
| --- | --- |
| `node tools/test-engine.js` | Checks the game rules (XP curve, actions, combat, pets, talents, quests, Ascension, offline time). |
| `node tools/sim-full.js --quiet` | Plays the whole game headless and reports the hours to each milestone. Use it after changing numbers. |
| `node tools/sim-combat.js` | Shows how each zone's fights go for a typical wizard of that level. |
| `node tools/sim.js` | Time to each level for the gathering skills. |
| `node tools/gen-sql.js` | Rewrites `supabase/game_data.sql` from the data files. |
| `node tools/test-sql.mjs` | Runs the database schema in an in-memory Postgres and checks the rules. Needs `npm install --no-save @electric-sql/pglite` once. |
| `node tools/make-icons.js` | Redraws the home-screen icons from the dragon sprite. |

Adding `?fake` to the local address (http://localhost:8377/?fake) swaps in a pretend online service so
the Online screens can be looked at without a Supabase project.

## Where things are

```
index.html, css/style.css     the page and its look
manifest.webmanifest, sw.js   home-screen install and the offline cache
js/data/                      ALL the game's content and numbers
js/engine/                    the rules (no screen code; runs the same live, offline and in the tools)
js/ui/                        the screens
js/art/                       the pixel art kit, every sprite, the heading font
js/net/                       online play
supabase/                     the database
tools/                        server, tests, simulators
```

## Adding content

Everything lives in `js/data/`. Nothing else needs to change for new content of an existing kind.

**An item.** Add a line to `js/data/items.js` (id, name, colour, value). It appears in the bank as soon
as something gives it. Its picture is chosen from its id (`*_ore`, `*_rune`, `raw_*`, `*_egg` and so on)
or you can point it at a shape in the `ITEM_SHAPE` table in `js/art/sprites.js`.

**Something to gather or craft.** Add an action to `js/data/actions.js`: the skill, the level needed,
the time, the XP, what it uses and what it makes.

**A monster or zone.** Add to `js/data/monsters.js`. A monster needs its zone, level factor, weaknesses
and drops; give it a look by adding a line to `MONSTER_ART` in `js/art/sprites.js`
(`[shape, main colour, second colour]`).

**Gear, spells, pets, talents, quests, Ascension perks.** `gear.js`, `spells.js`, `pets.js`,
`talents.js`, `quests.js`, `ascension.js`. Bonuses are written the same way everywhere:
`{ stat: 'spellPower', value: 0.05 }`, or with `on: 'mining'` to affect one skill.

**A new sprite shape.** In `js/art/sprites.js` add an entry to `SHAPES`. Items are built from rows,
discs and lines; creatures are drawn as a left half that is mirrored. Shading, the outline and the
second animation frame are added for you. Colours come from the twelve ramps in `js/art/pixels.js`.

After changing content:

1. `node tools/test-engine.js`
2. `node tools/sim-full.js --quiet` if you changed numbers, and compare with the pacing table in DESIGN.md
3. If you added items, gear, bosses or pets and use online play: `node tools/gen-sql.js`, then run the
   new `supabase/game_data.sql` in the Supabase SQL editor (otherwise gifts of the new item are refused)

## Saves

The save is in the browser's storage for the site, so it belongs to that browser on that device.
**More → Save** can export it as text and import it again. With online play on, the save is also kept
in the cloud; if the phone and the cloud disagree, the game asks which one to keep.
