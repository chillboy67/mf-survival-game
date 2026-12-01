# Emberfall Vale

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/chillboy67/mf-survival-game/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/chillboy67/mf-survival-game/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

An original survival game for the [make.fun best survival game bounty](https://make.fun/c/best-survival-game-20261130-2200). You are a wanderer in Emberfall Vale: gather wood, stone, emberberries and flax by day, raise a campfire and palisade walls by dusk, and hold off the gloom wolves when the night comes down.

## Play

Open `game/index.html` in desktop Chrome, or run `node serve.ts` and visit http://localhost:8080. No network, no build step — every file the game loads lives under `game/`.

- **WASD / arrows** — move
- **Click** — gather a tree, rock, bush or flax patch; strike a wolf
- **E** — eat an emberberry
- **Q** — light / douse your torch
- **1–5** — craft: campfire, palisade wall, spear, torch, cook meat
- **P** — pause, **M** — mute, **R** — wander again after falling

## Survive

- **Day and night**: a full day runs about two and a half minutes. Wolves hunt only after dark, and each night brings more of them.
- **Health and hunger**: hunger drains steadily; at zero, health follows. Berries help, cooked meat helps more — raw meat fills the belly and costs you.
- **Warmth**: nights are cold. A lit campfire warms you and slowly mends you; a torch keeps the dark — and the wolves — a little further off. Standing in the firelight is the only way to stop the cold biting.
- **Gather and build**: pine and oak give wood, boulders give stone, bushes give emberberries, flax gives fibre. Wood and stone raise a campfire; wood raises palisade walls that wolves must walk around; wood and stone lash a spear that hits harder and further.
- **Threat**: gloom wolves spawn at the dark edge of the world and hunt you down. Drive one off and it leaves raw meat behind.

## Layout

- `game/index.html` + `game/style.css` — the page and its HUD
- `game/src/main.js` — boot, the day-night clock, the main loop, HUD wiring
- `game/src/world.js` — the vale: terrain, pond, gather nodes, campfires, walls
- `game/src/player.js` — movement, health, hunger, warmth, gathering, eating
- `game/src/enemies.js` — the gloom wolf pack: spawning, hunting, biting, fleeing
- `game/src/crafting.js` — recipes, inventory, placing buildings
- `game/src/render.js` — drawing the world, firelight, night dark, rain, HUD
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — sounds synthesized live with WebAudio
- `game/src/util.js` — seeded random and small helpers
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `serve.ts` — serves `game/` on http://localhost:8080
- `screenshots/` — four real renders of the game (cover first)

## License

MIT — see [LICENSE](LICENSE).
