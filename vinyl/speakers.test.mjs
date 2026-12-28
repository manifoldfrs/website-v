import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { Cones } from "../public/vinyl/src/speakers.js"

const blood = new WebAssembly.Module(readFileSync(new URL("../public/vinyl/groove.wasm", import.meta.url)))
let Turntable

globalThis.registerProcessor = (_, processor) => { Turntable = processor }

globalThis.AudioWorkletProcessor = class {
  port = { postMessage: message => { this.last = message } }
}

await import("../public/vinyl/src/worklet.js")

for (const rate of [44100, 48000]) {
  test(`stereo bass, volume, pressure and release at ${rate} Hz`, () => {
    globalThis.sampleRate = rate
    const player = new Turntable({})
    const cones = new Cones()
    cones.step = new WebAssembly.Instance(blood).exports.speaker
    assert.ok(cones.step)
    const left = new Float32Array(128)
    const right = new Float32Array(128)
    let sample = 0

    player.e.process = (l, r) => {
      for (let i = 0; i < l.length; i++) {
        const signal = player.e.p.volume * 0.15 * Math.sin(2 * Math.PI * 60 * sample++ / rate)
        l[i] = signal
        r[i] = signal / 2
      }
    }

    function run(volume, side = null) {
      player.onMsg({ t: "set", volume })
      player.onMsg({ t: "woofer", side })
      let l = 0
      let r = 0

      for (let frame = 0; frame < 32; frame++) {
        for (let block = 0; block < 6; block++) {
          player.process([], [[left, right]])

          if (frame >= 16) {
            for (let i = 0; i < left.length; i++) {
              l += left[i] ** 2
              r += right[i] ** 2
            }
          }
        }

        cones.advance(sample * 1000 / rate, player.last, side)
      }

      return { l, r, x: cones.left.position, y: cones.right.position }
    }

    const full = run(0.8)
    const half = run(0.4)
    assert.ok(full.x > full.y && full.y > 0)
    assert.ok(half.x < full.x && half.y < full.y)
    assert.ok(Math.abs(half.l / full.l - 0.25) < 0.01)
    const held = run(0.8, "left")
    assert.ok(held.x < 0 && held.l < full.l * 0.3)
    assert.ok(Math.abs(held.r / full.r - 1) < 0.02)
    const released = run(0.8)
    assert.ok(released.x > 0 && Math.abs(released.l / full.l - 1) < 0.02)
    const silent = run(0)
    assert.equal(silent.l + silent.r, 0)
    assert.ok(Math.abs(silent.x) + Math.abs(silent.y) < 0.001)
  })
}
