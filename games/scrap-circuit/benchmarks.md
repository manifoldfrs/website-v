# Why Scrap Circuit uses Blood

The biggest difference is how much players download. With Brotli compression, the Blood game file was 8,304 bytes. Go's was 487,949 bytes. Both versions had plenty of time to finish each move at 60 frames per second.

Blood took longer to rebuild after a small edit. It also needs extra code to match Go's random numbers. We keep Go around to [check that fights still play out the same way](README.md#compare-the-two-versions), especially when updating Blood.

## Repeat the comparison

Follow the [Blood setup](README.md#1-set-up-blood) first. From the repo root, run:

```sh
bash scripts/build-scrap-circuit.sh
bash games/scrap-circuit/blood/build.sh
node games/scrap-circuit/compare.mjs
node games/scrap-circuit/bench.mjs
node games/scrap-circuit/bench.mjs build
```

The first benchmark measures file sizes, startup, memory, and fight speed. The second builds temporary copies and changes the player's speed in each. It checks that the edit produced a different file.

For browser timings, run `node games/scrap-circuit/browser.mjs` and open [the test page](http://127.0.0.1:4176/) in Chrome. It clicks **Fight** five times per version and prints the times above the games.

## What we measured

These results came from release builds on an Apple M1 Max with Node 24.24.0, Go 1.27.3, and Blood 0.0.23. The scripts alternated between Go and Blood five times. Each timing shows the middle result, followed by the lowest and highest in brackets.

### Download size

All sizes are bytes. We used gzip level 9 and Node's default Brotli settings. Both games use the same artwork and controls, so the table leaves those out.

| File | Raw | Gzip | Brotli |
| --- | ---: | ---: | ---: |
| Go `fight.wasm` | 2,197,948 | 644,299 | 487,949 |
| Blood `blood.wasm` | 12,868 | 9,050 | 8,304 |
| Go `wasm_exec.js` | 16,992 | 4,348 | 3,752 |
| Blood `blood.mjs` | 579 | 327 | 275 |

### Startup and fight speed

| Measurement | Go | Blood |
| --- | ---: | ---: |
| Start the game code in Node, ms | 15.31 [15.12, 16.19] | 0.77 [0.73, 0.83] |
| Click **Fight** to first draw in Chrome, ms | 15.6 [14.4, 41.2] | 11.6 [10.1, 12.7] |
| Game updates per second | 85,167 [83,670, 85,237] | 18,456,740 [17,790,534, 18,988,183] |
| Typical update, microseconds | 11.08 [11.00, 11.13] | 0.084 [0.084, 0.084] |
| Time that 99% of updates finished within, microseconds | 21.71 [20.96, 24.50] | 0.167 [0.167, 0.167] |
| WebAssembly memory at start and finish, bytes | 2,883,584 to 15,204,352 | 1,114,112 to 1,114,112 |

Chrome loaded the files from a local server with caching disabled. The timer stopped when the game finished drawing its first frame. A player's internet connection and display can add more time. The test controls the game clock, so it can't tell you how smooth the animation looks on a real screen.

Node already had the files in memory when its startup timer began. Each run warmed up with 30 fights, then timed 36,000 updates in groups and another 36,000 individually. The timer skipped resets and drawing. Both games produced the same total, 9,674,621, when the script added up selected values from the fights.

Why such a large speed difference? Calling Go from JavaScript takes work. A separate recording of where Go spent its time showed most samples in `runtime.addspecial`. Go uses that function when it arranges to clean up references to JavaScript objects. Blood lets JavaScript call the fight functions directly. These results include that difference in how the games talk to JavaScript. They don't tell us how fast the languages are on their own.

At Blood's speed, reading the timer itself takes a noticeable share of a single update. The memory row shows how much space WebAssembly had available after many fights. It doesn't tell you how much of that space the game used or how much memory the whole tab needed.

### Time to build

| Measurement | Go | Blood |
| --- | ---: | ---: |
| First build, ms | 1,236 [1,233, 1,348] | 529 [527, 583] |
| Rebuild after changing speed, ms | 100 [98, 101] | 254 [249, 333] |

Both started in fresh folders with empty build caches. Go rebuilt its standard library. Blood used the copy that comes with the compiler and generated its table of random numbers.

### Code to maintain

Go has 378 lines of fight rules and 49 lines connecting them to JavaScript. Blood has 283 lines including its browser entry points, plus 21 lines of JavaScript. Its 16-line script generates a further 611 lines of data. Go ships a separate 575-line JavaScript runtime.

The [Blood tests](blood/fight_tests.blood) try every combination of player buttons and check the opponent's height during jumps, hover charging, and landing. Those sets are small enough to check directly. The [fight comparison](compare.mjs) samples longer fights. It can catch a hidden difference once it changes what the player sees, but it can't prove every possible fight will match.
