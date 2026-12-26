# Scrap Circuit in Blood

The game loads [blood.wasm](../../public/games/scrap-circuit/blood.wasm) by default. Open the game URL with `?engine=go` to run the [Go reference](go/fight.go). The selector belongs on the iframe URL. The blog page does not forward query parameters.

## Run and change the game

Run `pnpm run dev` at the website root. Open [Blood](http://localhost:3000/games/scrap-circuit/index) or [Go](http://localhost:3000/games/scrap-circuit/index?engine=go). The website build still prepares the Go reference. It serves the checked-in Blood binary without installing Blood.

To rebuild Blood, use Node 24, Go 1.27.3, [Blood 0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23), Clang 22 with WebAssembly support, and wasm-ld 22. Keep the release binary beside its `std-store`. Put `blood` on `PATH`. The build defaults to Homebrew's versioned LLVM and LLD paths on Apple Silicon. Set `BLOOD_CC` and `BLOOD_WASM_LD` elsewhere.

For example, from the repo root on Apple Silicon with LLVM and LLD already installed:

```sh
tools=$(mktemp -d)
archive=blood-0.0.23-macos-arm64.tar.gz
curl -fLsS "https://github.com/anomalyco/blood/releases/download/v0.0.23/$archive" -o "$tools/$archive"
echo "f211878a859e2c230a952092a10b07979783afc18d68ab321f4ea927c3e34355  $tools/$archive" | shasum -a 256 -c - && tar -xzf "$tools/$archive" -C "$tools"
export PATH="$tools:$PATH"
bash scripts/build-scrap-circuit.sh
cd games/scrap-circuit/blood
bash build.sh
blood test
blood check
blood lint
cd ..
node compare.mjs
```

Try changing `1.45` in [Blood's `step`](blood/fight.blood) to `1.46`. From `games/scrap-circuit`, run `bash blood/build.sh` and reload the game. `node compare.mjs` reports the first differing seed, round, tick, input, byte index and both frames. Restore `1.45` and rebuild before shipping. Include the new Wasm file with each source change.

`node browser.mjs` starts a loopback test server. Open [the comparison](http://127.0.0.1:4176/) in Chrome. It runs both games in separate frames with the same seed and keyboard events. The page compares canvas pixels encoded as PNG and visible text at each simulated frame. Stop the server with Ctrl+C.

## Follow one tick

[arena.js](../../public/games/scrap-circuit/arena.js) swaps left and right for the mirrored stage, batches input at 60 Hz and calls `stepScrapCircuit(input, frame)`. The same code handles the buttons, drawing, round increments, retries and restarts for both engines.

| [Go](go/fight.go) | [Blood](blood/fight.blood) |
| --- | --- |
| `player.advance(input&(left\|right\|punch\|guard), 1.45, 9)` | `advance(mut f.player, input & 15, 1.45, 9)` |
| `cpu.hit(17)` | `hit(mut f.cpu, 17)` |
| `f.cpuWait = f.cpu.attackDelay + f.random.Intn(15)` | `let jitter = random_below(mut f, 15)`<br>`f.wait = f.delay + jitter` |
| `p.health = max(0, p.health-damage)` | `p.health = std.num.max(0, p.health - damage)` |

The low four bits are left, right, punch and guard. `mut` grants the function exclusive access to that fighter. `height(p: Fighter)` only borrows it. A fighter can be copied, but the whole `Fight` stays in place. `decide` reads the previous frame before either fighter advances. Both punches are checked before applying damage so a simultaneous knockout remains possible.

Round 3 adds jump and teleport. Round 4 freezes combat for the 42-tick transformation. Round 6 adds hover fire. Round 8 alternates ground and air attacks. The AI draws random numbers only at a guard decision or when scheduling a punch. Drawing early changes later decisions even if the current frame looks right.

Go supplies `math/rand`. Blood reproduces its 607-word generator, including rejection sampling and wrapping arithmetic. [cooked.mjs](blood/cooked.mjs) extracts the seed constants from the installed Go source at build time. See the [Go license](../../public/games/scrap-circuit/GO-LICENSE.txt). The generated table is the main maintenance cost of exact replay.

## Where the bytes live

Go registers callbacks with `syscall/js` and calls `js.CopyBytesToJS`. Blood exports `reset`, `step`, and `state_size` with `@export`. `blood build scrap --target wasm32 --emit cdylib` produces a module with no imports. [blood.mjs](../../public/games/scrap-circuit/blood.mjs) runs the constructors and allocates one aligned `Fight` per instance. JavaScript passes its address on each call. The instance owns that memory until the page releases it.

`@repr(C)` puts `frame` first. Bytes 0–5 hold each fighter's x, health and action. Bytes 6–11 hold the result, laser range, lift, boots, boss growth and maximum CPU health. Positions stay `f64` until publication. The view into Wasm is zero-copy. `target.set(frame)` still copies 12 bytes into the caller's array. Recreate the view if future code grows memory.

`Lift(height(f.cpu))` checks the range 0 through 30 before narrowing to a byte. Blood 0.0.23 refused to infer the signed refinement automatically. Explicit construction checks it at runtime and traps on a violation. No compiler miscompilation surfaced. The local compiler checkout at `052d40bd1` was ahead of the tested release.

The Blood tests enumerate input masks and animation ticks. The differential test checks bounds, all 16 CPU actions, all four outcomes and 342,706 public snapshots. It includes held controls, random masks, wall pressure, round thresholds and calls after a knockout. Hidden state is tested through later behavior. Blood's `pkg/verify` offers property and model drivers. Direct enumeration covers the small domains here without an extra package. The replay suite samples the much larger fight space and gives no formal proof.

## Measurements

Apple M1 Max, Node 24.24.0, Go 1.27.3, Blood 0.0.23, release builds. Run `node bench.mjs` and `node bench.mjs build` in this directory. Each row reports the median and full range of five alternating runs per engine. Sizes are bytes with gzip level 9 and Node's default Brotli settings.

| Asset | Raw | Gzip | Brotli |
| --- | ---: | ---: | ---: |
| Go Wasm | 2,197,948 | 644,299 | 487,949 |
| Blood Wasm | 12,868 | 9,050 | 8,304 |
| Go wasm_exec.js | 16,992 | 4,348 | 3,752 |
| Blood adapter | 579 | 327 | 275 |

| Measurement | Go | Blood |
| --- | ---: | ---: |
| Node initialization, ms | 15.31 [15.12, 16.19] | 0.77 [0.73, 0.83] |
| Chrome click to first render, ms | 15.6 [14.4, 41.2] | 11.6 [10.1, 12.7] |
| Steps per second | 85,167 [83,670, 85,237] | 18,456,740 [17,790,534, 18,988,183] |
| Median step, µs | 11.08 [11.00, 11.13] | 0.084 [0.084, 0.084] |
| p99 step, µs | 21.71 [20.96, 24.50] | 0.167 [0.167, 0.167] |
| Wasm memory at start and finish, bytes, same in all runs | 2,883,584 to 15,204,352 | 1,114,112 to 1,114,112 |
| Clean build, ms | 1,236 [1,233, 1,348] | 529 [527, 583] |
| Edited build, ms | 100 [98, 101] | 254 [249, 333] |

Node measures instantiation and setup with glue imported and bytes in memory. Chrome measures a local Fight click through the first synchronous draw with caching disabled. It excludes display scanout and real network latency. The browser replay controls the clock. It cannot establish real display frame pacing.

Each fresh Node process warms up for 30 fights. It times 36,000 active steps in batches, then times another 36,000 individually. Resets and drawing are outside those timers. Both engines returned checksum 9,674,621. Clock overhead matters at Blood's scale. Memory is linear capacity after repeated resets and steps, not live heap or process RSS.

A separate CPU profile put most Go samples in Wasm function 549, `runtime.addspecial`. The unstripped build had the same code section. `syscall/js` registers finalizers for object references. Blood calls Wasm directly. This comparison includes the cost of the two bridges and cannot isolate language speed. Both fit easily inside a 16.67 ms frame.

Clean builds use fresh project directories and caches. Blood keeps its distributed standard library and runs the table generator. Go rebuilds its standard library. The incremental test changes movement speed and checks that the binary changed. `wc -l` counts 378 Go simulation lines plus 49 bridge lines versus 283 Blood lines plus 21 adapter lines. Blood also needs a 16-line generator and 611 generated lines. The Go runtime script has 575 lines.

The download reduction justifies Blood for this game. The faster tick is unlikely to change how it feels. Keep the Go reference for parity checks, especially when updating the pre-alpha compiler. Blood's slower edit cycle and manual random generator are real costs.
