# What the needle reads

Open [the Blood player](https://heyfar.is/?vinyl=blood) and power it on. The console should say `Vinyl groove reader: Blood`. Open [the ordinary player](https://heyfar.is/) for JavaScript. If Wasm fails to load or the worklet can't initialize it, the experiment uses JavaScript.

The player stores two groove walls. A round needle bridges narrow dips, so the shape it follows differs from the shape cut into the record. Try switching between conical and micro-line tips. The wider tip smooths over more detail.

## Try the speakers

Drag the round knob above Start / Stop up or down, or use **Controls → Volume**. Both change the same gain. Hold either woofer to soften that channel's bass, then let go. The other speaker keeps playing.

Both versions use [Blood's spring model](blood/speaker.blood) for the speakers. The [audio worklet](../public/vinyl/src/worklet.js) measures bass below roughly 150 Hz separately for each channel after volume. It sends the levels with the existing playback updates. The cones follow the strength of the bass over time, since a display can't show every vibration. The spring stiffens as the cone moves farther, and pressure increases damping. [The renderer](../public/vinyl/src/speakers.js) exaggerates travel to make it visible and moves the cabinet slightly in the opposite direction.

If Wasm is unavailable, the cones follow the levels directly. The groove reader still defaults to JavaScript. Run `node --test vinyl/speakers.test.mjs` to check the worklet and compiled spring with a 60 Hz test signal at two sample rates.

## Follow one block

1. [GrooveReader](../public/vinyl/src/groove.js) looks for 1,024 cut samples in its cache. On a miss it calculates the needle's circular profile at the current radius.
2. [The bridge](../public/vinyl/src/blood.js) copies one wall plus a margin into Wasm. The entire side stays in JavaScript. A reader reuses one 52,512-byte workspace inside 1,114,112 bytes of Wasm linear memory. Each instance owns its allocation and can be collected with its reader.
3. [Blood's `trace`](blood/groove.blood) estimates eight points per sample. Each `f64x2` holds two adjacent estimates. Both lanes multiply the same sample by different weights, then add the next contribution in the same order as JavaScript. Splitting one sum across lanes would change the rounding order.
4. `roll` finds the highest contact point and refines it using its neighbors. Each wall returns 2,048 floats. JavaScript still simulates the arm, cartridge and filters and produces the stereo output.

**Press again** exercises a different calculation. `scatter` measures how sharply the walls change and turns that into the brightness of the grooves. Each row represents a revolution. Chunks share one sample so the slope across the boundary survives. Ordinary loads use the saved image.

## Run the comparison

From the repository root, use Node 24 and `ffmpeg` on your PATH:

```sh
node vinyl/compare.mjs
```

The script decodes both local records, applies the saved pressing settings, warms each implementation once, then alternates which runs first over seven pairs. It checks exact equality after every pair: 33 positions per tip including both ends, eight consecutive seconds of 48 kHz stereo per side including warm-up, and both complete images. A mismatch stops the run.

Local Node 24.24.0 results in milliseconds, median [min, max]:

| Work | JavaScript | Blood |
| --- | ---: | ---: |
| A: 99 uncached stereo blocks | 60.37 [59.37, 62.32] | 21.64 [21.29, 23.35] |
| B: 99 uncached stereo blocks | 80.04 [64.60, 105.82] | 27.04 [21.08, 37.64] |
| A: one second of audio | 89.32 [88.26, 90.61] | 71.76 [70.10, 72.88] |
| B: one second of audio | 113.60 [98.29, 175.90] | 77.32 [71.44, 99.14] |
| A: image | 123.24 [89.10, 274.25] | 145.19 [98.73, 199.92] |
| B: image | 87.21 [76.43, 114.31] | 101.41 [81.01, 122.47] |

Groove tracing took about a third of the time. In a separate CPU profile the main remaining playback cost was JavaScript's `process` loop. Playback timings include the engine's 375 calls per second and cache misses. They exclude decoding, browser scheduling and device output. The machine was busy, especially during side B. Image timings overlap and give no clear reason to switch. These comparisons don't isolate SIMD's contribution or establish real-time reliability.

## Rebuild

The site serves [the checked-in module](../public/vinyl/groove.wasm). To change it, put Blood 0.0.23 on your PATH, then run `bash vinyl/blood/build.sh`. Set `BLOOD_CC` and `BLOOD_WASM_LD` if Clang and wasm-ld are outside the Homebrew LLVM 22 paths. Run the comparison again after changing either side of the memory layout.

To see the SIMD instructions, run `llvm-objdump -d public/vinyl/groove.wasm | grep f64x2`. Look for `f64x2.mul` and `f64x2.add`.

Licenses: [original vinyl player](../public/vinyl/LICENSE) and [Blood runtime](../public/vinyl/BLOOD-LICENSE.txt).
