# Scrap Circuit

Scrap Circuit is the robot boxing game in [Slop Bots](https://heyfar.is/blog/slop-bots). Blood decides who lands a punch. JavaScript reads the controls, draws the robots, and starts the next round.

We kept the original Go game so you can play the same fight twice and spot any change in the rules. Blood is the default because players download a much smaller file. [See the measurements](benchmarks.md).

## Play locally

Run `pnpm run dev` from the [repo root](../../README.md#run-the-site). You can play both versions without installing Blood.

- [Play Blood](http://localhost:3000/games/scrap-circuit/index)
- [Play Go](http://localhost:3000/games/scrap-circuit/index?engine=go)

Click **Fight**. Use the arrow keys to move, **J** to punch, and **K** to guard. You can also use the buttons below the ring.

To switch to Go, add `?engine=go` to the game's address. Adding it to the blog post won't change the game inside it.

## Compare the two versions

Run these commands from the repo root. The first command builds Go. The second compares it with the Blood file already in the repo.

```sh
bash scripts/build-scrap-circuit.sh
node games/scrap-circuit/compare.mjs
```

Both games get the same starting number, called a **seed**, and the same button presses. After every reset and move, [compare.mjs](compare.mjs) checks the 12 numbers the game sends to the screen. It stops at the first difference.

A passing run prints `frames: 342706`. It covers all 16 opponent actions and four results: still fighting, win, loss, and draw. It also tries holding buttons, pressing opposite directions, pushing against walls, and moving after a knockout.

To check the pictures and text too, run `node games/scrap-circuit/browser.mjs`. Open [the comparison page](http://127.0.0.1:4176/) in Chrome. You should see `420 canvas and text comparisons passed`. Press Ctrl+C in the terminal to stop the server.

## Try changing the player's speed

This exercise shows how a tiny change affects a fight. You'll deliberately make the comparison fail, then fix it.

### 1. Set up Blood

Run the comparison above first. Keep using the same terminal at the repo root.

The [build script](blood/build.sh) requires [Blood 0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23). We tested it with Node 24, Go 1.27.3, Clang 22, and `wasm-ld` 22. Clang compiles the code and `wasm-ld` puts it together into a WebAssembly file the browser can run.

On an Apple Silicon Mac with Homebrew's `llvm@22` and `lld@22` already installed, these commands download Blood to a temporary folder and check the download before unpacking it:

```sh
tools=$(mktemp -d)
archive=blood-0.0.23-macos-arm64.tar.gz
curl -fLsS "https://github.com/anomalyco/blood/releases/download/v0.0.23/$archive" -o "$tools/$archive"
echo "f211878a859e2c230a952092a10b07979783afc18d68ab321f4ea927c3e34355  $tools/$archive" | shasum -a 256 -c - && tar -xzf "$tools/$archive" -C "$tools"
export PATH="$tools:$PATH"
blood --version
```

Check that the version starts with `blood 0.0.23`. The `PATH` change lasts for this terminal session.

On another system, use the release for your machine. Keep `blood` beside its `std-store` folder. Set `BLOOD_CC` to the path to `clang` and `BLOOD_WASM_LD` to the path to `wasm-ld`.

### 2. Change one number

Find this line in `step` in [blood/fight.blood](blood/fight.blood):

```blood
advance(mut f.player, input & 15, 1.45, 9)
```

`1.45` is how far your robot moves in one game update, or **tick**. The game runs 60 ticks per second. `9` is the number of ticks it takes to wind up a punch.

Change `1.45` to `1.46`. Save the file, then run:

```sh
bash games/scrap-circuit/blood/build.sh
node games/scrap-circuit/compare.mjs
```

### 3. Read the difference

Look for `"tick":10` and `"i":0` in the error. `i` tells you which number changed. Number 0 is the player's position. Go reports `85` and Blood reports `86`.

Why did it take 11 moves to show up? Your robot starts at 70 in both games. After 11 moves, Go reaches 85.95 and Blood reaches 86.06. The game keeps the fractions when it calculates the next move, but drops them when it draws the robots. The test counts ticks starting at zero.

### 4. Put it back

Restore `1.45` and run the same two commands. All 342,706 comparisons should pass again.

To run Blood's own tests and check for mistakes in the code:

```sh
cd games/scrap-circuit/blood
blood test
blood check
blood lint
```

For a change you want to keep, include [blood.wasm](../../public/games/scrap-circuit/blood.wasm) with your source changes. The website build only recompiles Go. If you forget to rebuild Blood, players still get the old rules.

## Follow a punch through the code

1. [arena.js](../../public/games/scrap-circuit/arena.js) turns each button into a number. Left is 1, right is 2, punch is 4, and guard is 8. `input & 15` keeps those four buttons and ignores moves only the opponent can use.
2. In [fight.blood](blood/fight.blood), `decide` picks the opponent's move before either robot moves. `advance` checks guard before punch. Press both while you're free to move and you'll guard.
3. After the windup, `step` checks whether each punch lands before it applies damage. Both robots can knock each other out on the same tick.
4. `publish` writes the numbers JavaScript needs to draw the next frame.

Here are the same moves in both versions:

| Move | [Go](go/fight.go) | [Blood](blood/fight.blood) |
| --- | --- | --- |
| Advance the player | `player.advance(input&(left\|right\|punch\|guard), 1.45, 9)` | `advance(mut f.player, input & 15, 1.45, 9)` |
| Hit the opponent | `cpu.hit(17)` | `hit(mut f.cpu, 17)` |
| Keep health at or above zero | `p.health = max(0, p.health-damage)` | `p.health = std.num.max(0, p.health - damage)` |

In Blood, `mut f.cpu` lets `hit` change the opponent. While `hit` has that access, no other code can change the same fighter. `height(p: Fighter)` only reads the fighter, so it leaves out `mut`.

### Why the opponent makes the same choices

The opponent can jump and teleport in round 3. In round 4, fighting pauses for 42 ticks while it turns into a boss. It fires from the air in round 6 and alternates ground and air shots in round 8.

Some decisions depend on chance, like whether to block a punch. The seed gives both games the same sequence of random numbers. If one game uses an extra number now, the opponent might make a different choice several punches later.

Go provides that sequence through `math/rand`. Blood recreates it in `seed` and `random_below`. At build time, [cooked.mjs](blood/cooked.mjs) reads 607 starting values from the installed [Go source](https://go.dev/src/math/rand/rng.go) and writes `cooked.blood`. That's why building Blood still needs Go. Don't edit the generated table. See the [Go license](../../public/games/scrap-circuit/GO-LICENSE.txt).

### What JavaScript reads

[blood.mjs](../../public/games/scrap-circuit/blood.mjs) asks `state_size` how much room one fight needs. It reserves that space once and passes the same address to `reset` and `step`. Blood marks these functions with `@export` so JavaScript can call them.

`@repr(C)` keeps the fields in the order shown in `Fight`. The first field is a 12-byte picture of the fight:

| Byte | What it tells the screen |
| --- | --- |
| 0, 1, 2 | Player position, health, and action |
| 3, 4, 5 | Opponent position, health, and action |
| 6 | Fight result |
| 7, 8, 9 | Laser range, height above the floor, and whether the opponent has rocket boots |
| 10, 11 | How much of the transformation is complete and the opponent's maximum health |

JavaScript can read those bytes directly. `target.set(frame)` copies them into the array the existing game expects. If you change the code to grow WebAssembly memory, recreate the JavaScript view after it grows.

Blood also checks how high the opponent can jump:

```blood
priv type Lift = i32 where self >= 0 && self <= 30
```

This is a **refinement type**. It means "an integer between 0 and 30." Blood 0.0.23 couldn't prove that every height calculation stays in that range. `Lift(height(f.cpu))` checks the value while the game runs. An invalid height stops the game before it reaches byte 8.
