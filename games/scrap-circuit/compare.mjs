import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { attachBlood } from "../../public/games/scrap-circuit/blood.mjs"
import "../../public/games/scrap-circuit/wasm_exec.js"

const assets = new URL("../../public/games/scrap-circuit/", import.meta.url)
const go = new Go()
const reference = await WebAssembly.instantiate(readFileSync(new URL("fight.wasm", assets)), go.importObject)

void go.run(reference.instance)

const reset = globalThis.resetScrapCircuit
const step = globalThis.stepScrapCircuit
const blood = await WebAssembly.instantiate(readFileSync(new URL("blood.wasm", assets)))

assert.deepEqual(WebAssembly.Module.imports(blood.module), [])

attachBlood(blood.instance)

const expected = new Uint8Array(12)
const actual = new Uint8Array(12)
const actions = new Set()
const results = new Set()
let frames = 0

function compare(seed, round, tick, input) {
  for (let i = 0; i < 12; i++) {
    if (expected[i] !== actual[i]) {
      assert.deepEqual(actual, expected, JSON.stringify({ seed, round, tick, input, i, expected: [...expected], actual: [...actual] }))
    }
  }

  actions.add(actual[5])
  results.add(actual[6])
  assert(actual[0] >= 30 && actual[3] <= 226 && actual[3] - actual[0] >= (round >= 4 ? 30 : 24))
  assert(actual[1] <= 100 && actual[4] <= actual[11])
  frames++
}

function fight(seed, round, mode) {
  const args = round === undefined ? [] : [round]
  reset(seed, expected, ...args)
  resetScrapCircuit(seed, actual, ...args)
  compare(seed, round, -1, 0)
  let random = seed | 0
  let input = 0

  for (let tick = 0; tick < 1200; tick++) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0

    if (mode === 0) input = expected[3] - expected[0] > 38 ? 2 : 4

    if (mode === 1) input = random >>> 24

    if (mode === 2 && tick % 13 === 0) input = [0, 1, 2, 2, 4, 4, 8, 3][random >>> 29]

    if (mode === 3) input = [1, 2, 8, 15, -1, 0][Math.floor(tick / 100) % 6]

    if (mode === 4) input = tick % 60 < 30 ? 2 : 4
    const finished = expected[6] !== 0
    step(input, expected)
    stepScrapCircuit(input, actual)
    compare(seed, round, tick, input)

    if (finished) break
  }

  return expected[6]
}

for (const round of [undefined, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 30, 1000]) {
  for (const seed of [-2147483648, -1, 0, 1, 2, 42, 607, 12345, 2147483647]) {
    for (let mode = 0; mode <= 5; mode++) fight(seed, round, mode)
  }
}

let round = 1

for (let seed = 0; seed < 100; seed++) {
  const result = fight(seed, round, 0)

  if (result === 1) round++

  if (result === 2) round = 1
}

console.log({ frames, actions: [...actions], results: [...results] })

assert.equal(actions.size, 16)

assert.equal(results.size, 4)
