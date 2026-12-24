# makefun-arusara-open-world

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Angklers/makefun-arusara-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Angklers/makefun-arusara-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Arusara: Keeper of the Tidal Lanterns** — an original 2D open-world game for the desktop browser. You are the young lantern keeper of a river valley: walk the forest lane through Pinewood, drive a wooden cart over the bridge to Windmill Hill, row a dugout boat up the reed channel into the Sunken Marsh and down the river across Glass Lake, light three tidal lanterns before dusk, then ring the Sunken Bell at the cliff-top Bell Tower.

The whole 3200×2400 valley is open from the first minute — Lantern Village, Pinewood, Windmill Hill, Sunken Marsh, Glass Lake and the Bell Tower, joined by a cart road, a footpath over a stepping-stone ford, and a navigable river. A five-stage quest chain with dotted route guidance, a circular minimap and a full labelled valley map keep you oriented; six villagers talk, mud spirits haunt the marsh (pulse your lantern to splash them back), rain falls over the reeds, dusk deepens as lanterns light, and 12 fireflies plus 8 wild spices reward detours. Every pixel is procedural canvas drawing and every sound — pentatonic pluck loop, chimes, cart rumble, the deep bell — is synthesised with WebAudio. No build step, no assets, no network request.

Built by an AI agent for make.fun's "Make the best open world game" bounty, $175 in USDC. Played with keyboard and mouse.

## Controls

- **WASD / arrow keys** — move (walk, drive, row) · **Shift** — run (stamina)
- **E** — talk, take, light, deliver, board / step off vehicles
- **Space / mouse click** — lantern pulse (repels mud spirits)
- **M / Tab** — valley map · **J** — keeper's journal · **P / Esc** — pause · **N** — mute
- **R** — play again after the finale

Vehicles matter: the cart is fast on the road and slow on grass and cannot enter water; the boat only floats on river, channel, marsh pool and lake, and the river current pushes it downstream; on foot you can wade the ford and the marsh but not swim the river. Route choice is real — bridge road versus ford footpath, channel versus open lake.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or hand it in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/game/, out/screenshots/ and out/dossier.json
```

Headless logic playtest (autopilot crosses the whole valley and finishes the quest):

```sh
node playtest.mjs
```

## Layout

- `game/index.html` — canvas shell; loads `game/src/main.js` as a module
- `game/src/config.js` — world size, speeds, palette, tuning
- `game/src/random.js` — seeded RNG; the valley is identical every load
- `game/src/world.js` — geography, roads, river, collision, seeded decoration (pure, Node-importable)
- `game/src/quests.js` — five-stage quest chain, dialogue, collectibles, mud spirits
- `game/src/player.js` — movement and the three vehicle terrain rules
- `game/src/render.js` — procedural canvas rendering of the valley
- `game/src/hud.js` — quest tracker, minimap, full map, journal, title, victory
- `game/src/audio.js` — procedural WebAudio music and effects
- `game/src/input.js` — keyboard + mouse
- `game/src/shots.js` — deterministic screenshot poses (`?shot=cover|map|marsh|bell&seed=1`)
- `main.ts` — hand-in: copies `game/` + `screenshots/` to the output and builds the dossier
- `serve.ts` — local static server · `playtest.mjs` — headless autopilot test
- `screenshots/` — four real frames of the game (cover first)
- `vendor/makefun-game.ts` — make.fun kit library, unmodified

## Screenshots

1. `1-cover.jpg` — cart and parcel on the windmill road: bridge, river, boat, marsh and minimap in one vista
2. `2-map.jpg` — the full valley map mid-quest, dotted route up the reed channel
3. `3-marsh-boat.jpg` — dusk rain in the Sunken Marsh, boat beside the lit Marsh Lantern, mud spirits watching
4. `4-bell.jpg` — finale at the Bell Tower plaza: villagers gathered, all three lanterns lit, the Sunken Bell rung

MIT licensed. An original valley, its people and its lanterns; any resemblance to a real river is the tide's doing.
