# turkey-escape-game

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/Alutmoon/turkey-escape-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/Alutmoon/turkey-escape-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Gobble Run — The Great Thanksgiving Escape: a side-scrolling turkey escape game. You are the turkey. The farmer is coming, the oven is hot, and the carving knife is out. Run 1500 m through the farmyard, the barn and the kitchen — jump the fences, duck the swinging knives, hide in the hay bales when the farmer closes in, grab corn for points, and slip out the open window before you become Thanksgiving dinner.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. No build step, no network — the game is plain static files.

## How to play

- **SPACE / ↑ / W** — jump
- **↓ / S** — duck, and hold it beside a hay bale to hide from the farmer
- **→ / Shift** — sprint (outrun the farmer, but the hazards come faster)
- **← / A** — slow down (time an oven flame, or a swinging knife)
- **Click** — jump
- **P** — pause, **M** — mute, **R** — run again after being caught or escaping

Three lives. A stumble costs a life and lets the farmer gain on you; if he reaches you, you are caught. Corn is +10, golden corn +25, pumpkin pie is a speed boost, and a white feather is a shield that absorbs one hit. Each stage cleared is +100, and escaping through the open window at 1500 m is +150.

---

<sub>Entered on [make.fun](https://make.fun/?ref=082sz4hh&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
