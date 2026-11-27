# Turkey Run! — Escape Thanksgiving Dinner

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) [![rank](https://make.fun/badge/turkey-run-game-01/Maranatha99/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) [![reward](https://make.fun/badge/turkey-run-game-01/Maranatha99/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**[Play the bounty on make.fun](https://make.fun/bounty/turkey-run-game-01)** — my entry for the **turkey-run-game-01** bounty: *Make the best turkey escape game* ($250, top 20 paid).

Thanksgiving is coming — and **you** are the dinner. Outrun the farmer from the
farmyard, through the cornfield, into the kitchen, and all the way to the woods —
1,400 metres to freedom.

## How to play

- **SPACE / ↑ / click** — jump (hold for a higher jump, release early for a hop)
- **↓ / S** — hide behind a hay bale or flour sack when the farmer closes in
- **← / →** — ease off / sprint, to time your jumps
- **P** — pause, **M** — mute

Jump the fences, puddles, corn stalks, scarecrows, the oven and the sliding
carving knife. Grab corn for points, dodge cleanly for points, hide well and the
farmer loses your trail — but every stumble brings him closer, and down to your
last life he sprints to corner you. Reach 1,400 m and you escape.

## What is in the game

- **Complete game:** title screen, a run in play with a HUD (score, distance,
  lives, stage, farmer-chase meter, escape progress), and end screens for both
  **caught** and **escaped**, each with a restart.
- **Depth:** three stages that grow harder (farmyard → cornfield → kitchen),
  a farmer AI that chases, searches when you hide, and sprints when you are
  nearly caught, plus score, best distance, and escalating speed.
- **Feel:** responsive controls with forgiving jump timing, clear feedback when
  spotted / hit / caught / escaped, and fully synthesised WebAudio sound —
  gobbles, jumps, corn pickups, the farmer's shout, and a folk music loop.
  No audio files, no network requests.
- **Look:** all art drawn in code (canvas) in one autumn palette — the turkey,
  the farmer with his pitchfork, the barn, the cornfield, the kitchen with its
  glowing oven. Nothing borrowed, nothing copied.
- **Structure:** the game's source is split into files with one clear job each
  under `game/src/`: `config.js` (tuning), `turkey.js` (the player),
  `farmer.js` (the chase AI), `world.js` (stages, spawning, collisions, score),
  `render.js` (all the drawing), `input.js`, `audio.js`, `random.js`,
  `shots.js` (screenshot staging) and `main.js` (the loop and screens).

## Play it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

No build step, no dependencies — `game/` is plain static files.

## Hand in

`main.ts` (Node standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of the game in a browser
(`?shot=title|play|escape|kitchen`, see `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=s11m3687&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
