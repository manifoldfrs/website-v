export function attachBlood(instance) {
  const wasm = instance.exports
  wasm.__wasm_call_ctors?.()
  const state = wasm.blood_alloc(wasm.state_size(), 16) >>> 0

  if (!state) throw new Error("Could not allocate fight state")
  const frame = new Uint8Array(wasm.memory.buffer, state, 12)
  globalThis.resetScrapCircuit = (seed, target, round = 1) => {
    wasm.reset(state, BigInt(Math.trunc(seed)), round)
    target.set(frame)

    return null
  }

  globalThis.stepScrapCircuit = (input, target) => {
    wasm.step(state, input)
    target.set(frame)

    return null
  }
}
