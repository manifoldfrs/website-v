import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { makeBloodVis } from "../public/vinyl/src/blood.js"
import { Engine, STYLI } from "../public/vinyl/src/engine.js"
import { alphaForRadius, grooveRadius, stylusXY } from "../public/vinyl/src/geometry.js"
import { GrooveReader } from "../public/vinyl/src/groove.js"
import { makeVis, press } from "../public/vinyl/src/press.js"

const root = new URL("../public/vinyl/", import.meta.url)
const blood = new WebAssembly.Module(readFileSync(new URL("groove.wasm", root)))

function load(side) {
  const dir = new URL(side, root)
  const man = JSON.parse(readFileSync(new URL("record.json", dir), "utf8"))
  const file = fileURLToPath(new URL(man.walls, dir))
  const pcm = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "s16le", "-"], { maxBuffer: Infinity })
  assert.equal(pcm.length, man.n * 4)

  function unpack(channel) {
    const wall = new Float32Array(man.n)
    let position = 0

    for (let i = 0; i < man.n; i++) {
      position += pcm.readInt16LE(i * 4 + channel * 2) * man.gain
      wall[i] = position
    }

    return wall
  }

  const rec = { ...man.rec, rTab: Float64Array.from(man.rTab), wallIn: unpack(0), wallOut: unpack(1) }
  press(rec, man.press.cond, man.press.seed)

  return rec
}

function compare(label, setup) {
  const runs = [[], []]
  const [js, wasm] = [null, blood].map(setup)

  for (let i = 0; i < 8; i++) {
    const output = []

    for (const index of i % 2 ? [1, 0] : [0, 1]) {
      const run = index ? wasm : js
      const start = performance.now()
      output[index] = run()
      const elapsed = performance.now() - start

      if (i > 0) runs[index].push(elapsed)
    }

    assert.deepEqual(output[1], output[0], label)
  }

  console.log(label, ...runs.map(times => {
    times.sort((a, b) => a - b)

    return `${times[3].toFixed(2)} ms [${times[0].toFixed(2)}, ${times[6].toFixed(2)}]`
  }))
}

function playback(rec, module) {
  const engine = new Engine(48000, module)
  const theta = rec.tracks[0].theta0 + 40
  const angle = alphaForRadius(grooveRadius(rec.rTab, theta))
  const [x, y] = stylusXY(angle)
  engine.setRecord(rec)
  engine.setMotor(true)
  engine.wp = engine.wSet
  engine.al = angle
  engine.thp = theta - Math.atan2(y, x)
  engine.zb = engine.zcue = 0.3e-3
  engine.setCue(false)
  const frames = Array.from({ length: 375 }, () => [new Float32Array(128), new Float32Array(128)])

  return () => {
    const before = engine.reader.computed

    for (const [left, right] of frames) engine.process(left, right, 128)

    assert.ok(engine.reader.computed > before && !engine.blown)
    assert.ok(frames.at(-1)[0].some(value => value !== 0))

    return { frames, blocks: engine.reader.computed - before }
  }
}

for (const side of ["assets/", "assets/side-b/"]) {
  const rec = load(side)
  console.log(side, "JavaScript / Blood (median [min, max], 7 pairs)")
  compare("99 stereo blocks", module => {
    const reader = new GrooveReader(module)
    const blocks = Array.from({ length: 99 }, () => new Float32Array(4096))
    reader.setRecord(rec)

    return () => {
      let index = 0

      for (const { scan } of Object.values(STYLI)) {
        reader.setScan(scan)

        for (let i = 0; i <= 32; i++) {
          reader.compute(Math.floor((rec.n - 1) / 1024 * i / 32), blocks[index++])
        }
      }

      return blocks
    }
  })
  compare("1 second of playback", module => playback(rec, module))
  compare("full groove image", module => () => module ? makeBloodVis(module, rec) : makeVis(rec))
}
