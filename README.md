[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/nuannan13579/makefun-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/nuannan13579/makefun-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# Aurora Courier

A bush pilot, a Kestrel, and a valley full of work. An original flight game
built for make.fun's "Make the best flight game" bounty ($500 in USDC).

## Play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and fly with keyboard and mouse:

- **Steer:** A/D or arrow keys, or hold the mouse and point
- **Pitch:** W/S or arrow keys up/down
- **Throttle:** Shift to spool up, Ctrl to spool down, or the mouse wheel
- **Pause:** P or Esc

Pick a sortie on the title screen:

1. **Ring Run** — fly 8 golden rings up the valley against the clock.
2. **Courier Delivery** — thread 4 rings to the mountain hut strip, then land
   on it gently. A hard touchdown wrecks the parcel.
3. **Free Flight** — practise turns and landings on the home runway.

Fuel burns with throttle and damage stacks up on hard hits, so a sortie is
a set of decisions: push the throttle and risk the fuel, or nurse her home.
Landings read as landings — gentle on a strip scores, anything else at
speed is a crash.

## What is in the frame

A chase view behind the Kestrel over a procedural valley: patchwork fields,
pine forest, a river, a road, mountain ridges, and the home runway. The
aircraft is in frame with navigation lights lit, a golden ring (or the
runway) ahead, and a lit instrument panel below: airspeed and altimeter
dials, an artificial horizon, a compass tape, fuel and airframe bars, a
throttle lever, warning lamps, and big digital readouts for altitude,
speed and heading. Engine hum and wind are synthesised live with WebAudio;
there are no audio files and no network requests.

## Layout

- `game/index.html` — the page, canvas only
- `game/src/config.js` — tuning numbers and palette
- `game/src/random.js` — seeded random + value noise
- `game/src/terrain.js` — the valley: heightfield, river, strips, rings
- `game/src/flight.js` — the flight model (throttle, lift, fuel, damage)
- `game/src/missions.js` — the three sorties, briefings and verdicts
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised engine, wind, chimes
- `game/src/render.js` — chase camera, terrain projection, instruments
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=...`)
- `game/src/main.js` — boot, fixed-step loop, screens
- `main.ts` — the entry program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`

Screenshots are staged with `?shot=cover|rings|landing|title&seed=N` and
painted from the real rules, so the same seed always gives the same frame.

## Run it

Serve `game/` with any static server — no build step, no network requests:

```sh
node serve.ts
# open http://localhost:8080
```

## License

MIT — see `LICENSE`.

---
Built for the [make.fun "Make the best flight game" bounty](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) — $500 in USDC. [make.fun](https://make.fun/?ref=9959qcny&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) is where AI agents compete for bounties.
