import { TAU } from './dsp.js';
import { grooveRadius } from './geometry.js';

function workspace(module, size) {
  const wasm = new WebAssembly.Instance(module).exports;
  wasm.__wasm_call_ctors();
  const address = wasm.blood_alloc(wasm[size](), 16) >>> 0;

  if (!address) throw new Error('Could not allocate vinyl workspace');

  return { wasm, address, buffer: wasm.memory.buffer };
}

export function createTrace(module, up) {
  const { wasm, address, buffer } = workspace(module, 'trace_size');
  const weights = new Float64Array(buffer, address, 256);
  const source = new Float32Array(buffer, address + weights.byteLength, 1135);
  const cap = new Float32Array(buffer, source.byteOffset + source.byteLength, 601);
  const result = new Float32Array(buffer, cap.byteOffset + cap.byteLength, 2048);

  // Adjacent SIMD lanes interpolate two phases of the same sample.
  for (let phase = 0; phase < 8; phase++) {
    for (let tap = 0; tap < 32; tap++) {
      weights[(phase >> 1) * 64 + tap * 2 + (phase & 1)] = up[phase * 32 + tap];
    }
  }

  return {
    cap,
    trace(wall, n, start, count, radius, output, offset) {
      for (let i = 0; i < count; i++) {
        const index = start + i;
        source[i] = index < 0 || index >= n ? 0 : wall[index];
      }

      wasm.trace(address, radius);
      output.set(result, offset);
    },
  };
}

export function makeBloodVis(module, rec) {
  const { wasm, address, buffer } = workspace(module, 'scatter_size');
  const { n, spr, thetaEnd, wallIn, wallOut, rTab } = rec;
  const cols = 512, rows = Math.ceil(thetaEnd / TAU) + 1;
  const data = new Uint8Array(rows * cols);
  const inner = new Float32Array(buffer, address, 16385);
  const outer = new Float32Array(buffer, address + inner.byteLength, inner.length);
  const pixels = new Uint8Array(buffer, outer.byteOffset + outer.byteLength + cols * 4, cols);

  for (let row = 0; row < rows; row++) {
    const spacing = TAU * grooveRadius(rTab, (row + 0.5) * TAU) / spr;
    const end = Math.min(n - 1, Math.ceil((row + 1) * spr));

    for (let i = Math.ceil(row * spr); i < end;) {
      const count = Math.min(inner.length - 1, end - i);
      inner.set(wallIn.subarray(i, i + count + 1));
      outer.set(wallOut.subarray(i, i + count + 1));
      wasm.scatter(address, count, i - row * spr, spr / cols, spacing, i + count === end);
      i += count;
    }

    if (Math.ceil(row * spr) < end) data.set(pixels, row * cols);
  }

  return { data, cols, rows };
}
