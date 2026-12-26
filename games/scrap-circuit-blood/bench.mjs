import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, copyFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { gzipSync, brotliCompressSync } from "node:zlib"

process.chdir(import.meta.dirname)

const assets = "../../public/games/scrap-circuit/"

const files = {
  go: ["fight.wasm", "wasm_exec.js"],
  blood: ["blood.wasm", "blood.mjs"],
}

function sample(values, fraction) {
  return values[Math.floor(values.length * fraction)]
}

async function simulate(engine) {
  const [name, glue] = files[engine]
  const bytes = readFileSync(assets + name)
  const frame = new Uint8Array(12)
  const runtime = await import(assets + glue)
  const start = performance.now()
  const go = engine === "go" ? new Go() : null
  const { instance } = await WebAssembly.instantiate(bytes, go?.importObject)

  if (go) void go.run(instance)
  else runtime.attachBlood(instance)
  const init = performance.now() - start
  const memory = instance.exports.mem ?? instance.exports.memory
  const initial = memory.buffer.byteLength
  const timings = []
  let checksum = 0
  let elapsed = 0
  let steps = 0

  for (let seed = -30; seed < 400; seed++) {
    resetScrapCircuit(seed, frame, 1 + Math.abs(seed) % 8)
    const before = performance.now()

    if (seed < 200) {
      for (let tick = 0; tick < 180; tick++) {
        stepScrapCircuit(tick % 60 < 30 ? 2 : 4, frame)
        checksum += frame[4] + frame[0] + frame[5]
      }

      if (seed >= 0) {
        elapsed += performance.now() - before
        steps += 180
      }
    } else {
      for (let tick = 0; tick < 180; tick++) {
        const t = performance.now()
        stepScrapCircuit(tick % 60 < 30 ? 2 : 4, frame)
        timings.push((performance.now() - t) * 1000)
      }
    }

    assert.equal(frame[6], 0)
  }

  timings.sort((a, b) => a - b)
  console.log(JSON.stringify({
    init, initial, final: memory.buffer.byteLength, checksum,
    stepsPerSecond: steps * 1000 / elapsed,
    p50us: sample(timings, 0.5), p99us: sample(timings, 0.99),
  }))
}

function build(engine) {
  const dir = mkdtempSync(join(tmpdir(), "scrap-"))
  const go = engine === "go"
  const src = go ? "../scrap-circuit/" : "./"
  const names = go ? ["go.mod", "fight.go", "main_js.go"] : ["package.blood", "fight.blood", "build.sh", "cooked.mjs"]
  const cwd = join(dir, "games", "src")
  const output = join(dir, "public/games/scrap-circuit")
  mkdirSync(cwd, { recursive: true })
  mkdirSync(output, { recursive: true })

  try {
    for (const name of names) copyFileSync(src + name, join(cwd, name))
    const env = { ...process.env, GOCACHE: join(dir, "go-cache"), BLOOD_DB: join(dir, "store") }

    function compile() {
      const t = performance.now()

      if (go) {
        execFileSync("go", ["build", "-trimpath", "-ldflags=-s -w", "-o", join(output, "fight.wasm"), "."],
          { cwd, env: { ...env, GOOS: "js", GOARCH: "wasm" } })
      } else {
        execFileSync("bash", ["build.sh"], { cwd, env })
      }

      return performance.now() - t
    }

    const clean = compile()
    const file = join(cwd, go ? "fight.go" : "fight.blood")
    const edited = readFileSync(file, "utf8").replace("1.45", "1.46")
    const binary = join(output, files[engine][0])
    const original = readFileSync(binary)
    writeFileSync(file, edited)
    const incremental = compile()
    assert(!original.equals(readFileSync(binary)))

    return { clean, incremental }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function compare() {
  const builds = process.argv[2] === "build"
  const runs = { go: [], blood: [] }

  for (const file of Object.values(files).flat()) {
    const data = readFileSync(assets + file)
    console.log(file, data.length, gzipSync(data, { level: 9 }).length, brotliCompressSync(data).length)
  }

  for (let i = 0; i < 5; i++) {
    for (const engine of Object.keys(files)) {
      const result = builds ? build(engine) : JSON.parse(execFileSync(process.execPath, [import.meta.filename, engine]))
      runs[engine].push(result)
    }
  }

  if (!builds) assert.equal(new Set(Object.values(runs).flat().map(r => r.checksum)).size, 1)

  for (const [engine, rows] of Object.entries(runs)) {
    for (const key of Object.keys(rows[0])) {
      const values = rows.map(row => row[key]).sort((a, b) => a - b)
      console.log(engine, key, values.map(v => Number(v.toFixed(3))))
    }
  }
}

if (Object.hasOwn(files, process.argv[2])) await simulate(process.argv[2])
else compare()
