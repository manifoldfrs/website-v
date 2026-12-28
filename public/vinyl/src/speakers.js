import * as G from './gl-util.js';

const tilt = 0.18, c = Math.cos(tilt), s = Math.sin(tilt);
const upright = new Float32Array([1, 0, 0, 0, 0, s, c, 0, 0, -c, s, 0, 0, 0, 0, 1]);

const drivers = [-1, 1].map(sign => {
  const base = G.chain(G.T(0.042 + sign * 0.323, 0.018, -0.08), G.Rz(-sign * 0.19));
  const face = G.chain(base, G.T(0, 0, 0.151), upright);

  return { side: sign < 0 ? 'left' : 'right', base, face };
});

export function speakerMeshes(gl) {
  const mesh = data => G.mesh(gl, data);
  const bolt = G.cyl(0.0022, 0.0017, 0, 0.0015, 12);
  const bolts = [];

  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      bolts.push([bolt, [x * 0.047, -0.039 + y * 0.047, 0.006]]);
    }
  }

  return {
    stand: mesh(G.rbox(-0.073, 0.014, 0.073, 0.119, 0, 0.032, 0.004, 0.002)),
    walnut: mesh(G.merge(
      G.rbox(-0.081, -0.122, 0.081, 0.122, -0.152, -0.031, 0.005, 0.002),
      G.box(-0.079, -0.120, -0.152, 0.079, 0.120, -0.150),
    )),
    baffle: mesh(G.rbox(-0.075, -0.116, 0.075, 0.116, -0.032, -0.024, 0.003, 0.001)),
    frame: mesh(G.merge(
      [G.lathe([[0.071, -0.024], [0.071, 0.003], [0.069, 0.006], [0.063, 0.006], [0.061, 0.003],
        [0.059, 0.007], [0.056, 0.008], [0.053, 0.006], [0.052, 0.003], [0.052, -0.024]]), [0, -0.039, 0]],
      [G.lathe([[0.038, -0.024], [0.038, -0.016], [0.036, -0.014], [0.031, -0.014],
        [0.019, -0.021], [0, -0.021]]), [0, 0.066, 0]],
    )),
    trim: mesh(G.merge(...bolts,
      [G.lathe([[0.071, 0.003], [0.070, 0.005], [0.069, 0.005]]), [0, -0.039, 0]],
      [G.lathe([[0.033, -0.014], [0.032, -0.013], [0.031, -0.014]]), [0, 0.066, 0]],
    )),
    brass: mesh(G.merge(
      [G.lathe([[0.017, -0.021], [0.014, -0.015], [0.009, -0.012], [0, -0.010]]), [0, 0.066, 0]],
      G.box(-0.068, 0.098, -0.024, -0.043, 0.107, -0.022),
    )),
    cone: mesh(G.lathe([[0.052, -0.018], [0.052, 0.002], [0.044, -0.004], [0.019, -0.016], [0, -0.016]])),
    cap: mesh(G.lathe([[0.020, -0.015], [0.017, -0.009], [0.010, -0.005], [0, -0.004]])),
  };
}

export function drawSpeakers(items, m, cones) {
  const dark = [0, 0, 0], rubber = [0.018, 0.017, 0.016];

  for (const { side, face: rest, base } of drivers) {
    const travel = cones[side].position * 0.014;
    const face = G.mul(rest, G.T(0, 0, -travel * 0.06));
    const cone = G.mul(face, G.T(0, -0.039, travel));
    items.push(
      [m.stand, base, rubber, 0.64, 0, 0, dark],
      [m.walnut, face, [0.105, 0.038, 0.018], 0.57, 0, 13, dark],
      [m.baffle, face, [0.036, 0.034, 0.032], 0.78, 0, 0, dark],
      [m.frame, face, rubber, 0.5, 0, 0, dark],
      [m.trim, face, [0.51, 0.46, 0.39], 0.32, 0.7, 0, dark],
      [m.brass, face, [0.78, 0.40, 0.12], 0.36, 0.55, 0, dark],
      [m.cone, cone, [0.46, 0.39, 0.27], 0.88, 0, 14, dark],
      [m.cap, cone, rubber, 0.45, 0, 0, dark],
    );
  }
}

export function wooferAt(eye, ray) {
  for (const { side, face } of drivers) {
    const dot = (v, i) => v[0] * face[i] + v[1] * face[i + 1] + v[2] * face[i + 2];
    const slope = dot(ray, 8);

    if (slope >= 0) continue;
    const offset = eye.map((x, i) => x - face[12 + i]);
    const distance = -dot(offset, 8) / slope;
    const hit = offset.map((x, i) => x + distance * ray[i]);

    if (distance > 0 && Math.hypot(dot(hit, 0), dot(hit, 4) + 0.039) < 0.064) return side;
  }

  return null;
}

export class Cones {
  left = { position: 0, velocity: 0 };
  right = { position: 0, velocity: 0 };
  last = 0;

  advance(now, audio, held) {
    const elapsed = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const steps = Math.max(1, Math.ceil(elapsed * 240));
    const dt = elapsed / steps;

    for (const side of ['left', 'right']) {
      const cone = this[side], bass = audio?.[side] ?? 0;

      if (!this.step) {
        cone.position = held === side ? -0.32 : Math.min(1, bass * 6);
        continue;
      }

      for (let i = 0; i < steps; i++) {
        cone.velocity = this.step(cone.position, cone.velocity, bass, held === side, dt);
        cone.position += cone.velocity * dt;
      }
    }
  }
}
