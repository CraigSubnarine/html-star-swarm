# Mothfall

A fixed-screen arcade shooter: moths swoop in, form up and dive, and you fly the last lit lantern to win back the stars they stole. Plain canvas and JavaScript, no engine and no build step.

Play: https://craigsubnarine.github.io/html-star-swarm/

## Run it

`python -m http.server 8801` in this folder, then http://localhost:8801/. Google sign-in only works on the live site.

## Controls

- **Touch:** drag anywhere to steer. Tap to gather your stars in front, or spread them.
- **Computer:** mouse, or arrow keys / A and D. Click or Space gathers and spreads. Esc or P pauses.

## Files

- `js/rules.js`: the whole game without any page code: waves, moths, stars, gifts, bosses.
- `js/view.js`: all drawing, done in code. `js/icons.js`: every icon. `js/sound.js`: sounds and music, made in the browser.
- `js/ui.js`: input, menus, saves, the frame loop. `js/arcade.js`: the shared Arcade file, don't edit it here.
- `tools/check.js`: rules and balance, `node tools/check.js [runs]`. `tools/bot.js` is the player it uses.
- `tools/playtest.js`: headless play on a phone (upright, sideways) and a desktop. Needs `NODE_PATH` pointing at `playwright-core`.
- `tools/icons.js`: renders `icon.svg` to the PNG sizes.
- `PLAN.md`: every design call, so they can be changed.

## Replay hooks

Score and best per difficulty, leaderboards (`easy`, `normal`, `hard`, `daily-<date>`), a daily run, seeded runs, gifts that pair up, flying on after the ninth night.

## Status

First version, tested headless only. Next step: play it on a phone and answer the questions in `PLAN.md`.

## Lessons

- A bonus wave must wait for an empty sky: one moth left over from the wave before, with nothing telling it to dive, held up the night forever. A bot that can't be hurt playing a whole run catches this.
- Wide screens have less height, so the same fall speed is harder there. Scale falling speeds by the field's shape.
- In a stepped test, clear the effects before a picture: they age when drawn, not when stepped.
