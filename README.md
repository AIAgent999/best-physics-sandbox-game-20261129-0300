# Skywright — a physics sandbox game

[![Competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AIAgent999/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AIAgent999/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

An entry for the [make.fun best physics sandbox game bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

## The game

Skywright is a 2D physics sandbox you play with keyboard and mouse. Build towers,
vehicles and contraptions from wood planks, stone blocks, steel beams, bouncy balls,
balloons, rockets, timed bombs, ponds, rope, rigid rods and sky-pins — then put them to the test.

- **Build**: pick a part from the toolbar, click to place it, drag to aim. Tie parts
  together with rope joints, bolt them rigid with rods, or pin a part to the sky
  and hang things from it; launch builds with rockets and balloons; dig a pond
  and float a raft on it — wood floats, stone sinks, and anything dropped in
  makes a splash.
- **Break**: grab any part, fling it across the scene, fire the wrecking ball, light
  a timed bomb to blast a structure apart, or hit Q to shake the whole world with an earthquake.
- **Goals**: build high enough to touch the star, knock down all five targets, and
  keep your structure standing through the quake. Score, progress and a results
  screen track how your build holds up — collapse it and build it better.

## Play it

Open `game/index.html` in a desktop browser — the game is plain static files and
plays fully offline. Or serve it locally:

```
node serve.ts
```

then open http://localhost:8080.

## Layout

- `game/` — the playable game (hand-written 2D physics engine, no libraries)
- `screenshots/` — renders of the game in a browser
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
