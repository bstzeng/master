import { C, mix, along } from './render.js';
const turn = 2 * Math.PI;
function path(v, points, radius, color) {
  for (let i = 1; i < points.length; i++) v.line(points[i - 1], points[i], radius, color);
}
function sample(count, fn) {
  return Array.from({ length: count + 1 }, (_, i) => fn(i / count));
}
function chromatin(v, step, t) {
  if (step === 0) {
    const helix = (u, side) => [
      4 * (u - 0.5),
      0.49 * Math.cos(2 * turn * u + side + t),
      0.49 * Math.sin(2 * turn * u + side + t),
    ];
    for (const side of [0, Math.PI])
      path(
        v,
        sample(72, (u) => helix(u, side)),
        0.07,
        side ? C.red : C.teal,
      );
    for (let i = 0; i <= 20; i++) v.line(helix(i / 20, 0), helix(i / 20, Math.PI), 0.045, C.bone);
    const tag = helix(0.4, 0);
    v.ball(...tag, 0.13, C.gold);
    v.label('標記的 DNA 片段', tag);
    return;
  }
  if (step === 1) {
    for (let i = 0; i < 8; i++) {
      const a = (i * turn) / 4;
      v.ball(0.4 * Math.cos(a), i < 4 ? -0.21 : 0.21, 0.4 * Math.sin(a), 0.35, C.violet);
    }
    const wrap = (u) => {
      const a = u * 1.7 * turn;
      return mix(
        [3.9 * (u - 0.5), 1.02, 0.6],
        [0.79 * Math.cos(a), 0.82 * (u - 0.5), 0.79 * Math.sin(a)],
        t,
      );
    };
    path(v, sample(85, wrap), 0.062, C.teal);
    v.ball(...wrap(0.4), 0.13, C.gold);
    v.label('組蛋白核心', [0, -0.21, 0.4]);
    v.label('纏繞的 DNA', wrap(0.4));
    return;
  }
  if (step === 2) {
    const centers = sample(4, (u) => [
      4 * (u - 0.5),
      0.38 * Math.sin(turn * u + t),
      0.19 * Math.cos(turn * u),
    ]);
    let prev;
    for (const [i, [x, y, z]] of centers.entries()) {
      v.ball(x, y, z, 0.32, C.violet);
      const coil = sample(28, (u) => [
        x + 0.36 * Math.cos(u * turn * 1.68),
        y + 0.34 * (u - 0.5),
        z + 0.36 * Math.sin(u * turn * 1.68),
      ]);
      if (prev) v.line(prev, coil[0], 0.045, C.teal);
      path(v, coil, 0.049, C.teal);
      prev = coil.at(-1);
      if (i === 2) v.ball(...coil[12], 0.105, C.gold);
    }
    v.label('核小體', centers[1]);
    v.label('連接 DNA', mix(centers[2], centers[3], 0.55));
    return;
  }
  const loop = (u) => {
    const a = u * turn * (2.7 + 3 * t);
    return [
      (u - 0.5) * (4.1 - 2.8 * t) + (0.15 + 0.41 * t) * Math.cos(a),
      (0.25 + 0.57 * t) * Math.sin(a),
      0.42 * Math.cos(a),
    ];
  };
  path(v, sample(120, loop), 0.066, C.teal);
  for (let i = 0; i < 34; i++) v.ball(...loop(i / 33), 0.095, i === 14 ? C.gold : C.violet);
  v.label('同一段染色質', loop(14 / 33));
  v.label('折疊迴圈', loop(0.75));
}
// Carbon coordinates follow provenance, indexed by the original glucose carbon number.
export function carbonPositions(step, t) {
  const glucose = sample(5, (u) => [
    (u - 0.5) * 3.45,
    0.26 * Math.cos(u * 5 * Math.PI),
    0.1 * Math.sin(u * 2 * turn),
  ]);
  const pyruvate = glucose.map((_, i) => [
    (i < 3 ? -1.14 : 1.14) + ((i % 3) - 1) * 0.42,
    0.24 * Math.cos(i * Math.PI),
    0,
  ]);
  const released = pyruvate.map((p, i) => {
    const side = i < 3 ? -1 : 1;
    return i === 2 || i === 3
      ? [side * 0.87, 1.24, 0.18]
      : [side * 1.35 + ((i % 3) - 1) * 0.43, -0.6, 0.12];
  });
  if (step === 0)
    return glucose.map(([x, y, z], i) => [x, y + 0.07 * Math.sin(t * turn + i * 0.6), z]);
  if (step === 1) return glucose.map((p, i) => mix(p, pyruvate[i], t));
  if (step === 2) return pyruvate.map((p, i) => mix(p, released[i], t));
  return released.map((p, i) => {
    if (i === 2 || i === 3) return p;
    const a = turn * (1.5 * t + i * 0.2);
    const orbit = [1.36 * Math.cos(a), -0.48 + 0.73 * Math.sin(a), 0.38 * Math.cos(a)];
    if (t < 0.18) return mix(p, orbit, t / 0.18);
    if (t > 0.8)
      return mix(
        orbit,
        [(i < 3 ? -1 : 1) * (i === 0 || i === 5 ? 2.12 : 0.91), -1.49, 0.12],
        (t - 0.8) / 0.2,
      );
    return orbit;
  });
}
function carbon(v, k, t, selected = 3) {
  const points = carbonPositions(k, t);
  for (let i = 0; i < 5; i++) {
    if (i === 2 && k > 0) continue;
    if (k >= 2 && (i === 1 || i === 3)) continue;
    if (k === 3 && t > 0.17) continue;
    v.line(points[i], points[i + 1], 0.046, C.violet);
  }
  if (k === 3) {
    path(
      v,
      sample(58, (u) => [
        1.36 * Math.cos(turn * u),
        -0.48 + 0.73 * Math.sin(turn * u),
        0.38 * Math.cos(turn * u),
      ]),
      0.052,
      C.teal,
    );
    v.label('檸檬酸循環', [0, 0.25, 0]);
  }
  for (const [i, p] of points.entries()) {
    const marked = i + 1 === selected;
    v.ball(...p, marked ? 0.19 : 0.14, marked ? C.gold : C.ink);
    const isCO2 = i === 2 || i === 3 ? (k === 2 && t > 0.72) || k === 3 : k === 3 && t > 0.96;
    if (isCO2)
      for (const d of [-1, 1]) {
        const q = [p[0] + d * 0.22, p[1] + d * 0.09, p[2] + 0.05];
        v.line(p, q, 0.036, C.bone);
        v.ball(...q, 0.105, C.red);
      }
    if (marked) v.label('C' + selected + (isCO2 ? ' · CO₂' : ''), p);
  }
  if (k === 1) v.label('三碳丙酮酸', points[selected <= 3 ? 4 : 1]);
  if (k === 2) v.label('留下的乙醯基', points[selected <= 3 ? 5 : 0]);
}
function secretion(v, k, t) {
  // Each compartment is shown in section so the cargo can be followed inside.
  const cargo = (p, decorated = false) => {
    const chain = sample(7, (u) => [
      p[0] + (u - 0.5) * 0.37,
      p[1] + 0.08 * Math.sin(2 * turn * u),
      p[2] + 0.05 * Math.cos(turn * u),
    ]);
    path(v, chain, 0.048, C.gold);
    if (decorated) v.ball(...chain[4], 0.087, C.mint);
  };
  const sac = (p, size, color) => v.surface(p, size, color, { cut: true, lat: 8, lon: 16 });
  if (k < 2) {
    for (let i = 0; i < 3; i++) {
      const y = -0.65 + i * 0.61;
      sac([-0.97, y, -0.1], [1.12, 0.25, 0.55], C.teal);
      for (let j = 0; j < 5; j++) v.ball(-1.76 + j * 0.34, y + 0.24, 0.11, 0.085, C.violet);
    }
    v.label('粗糙內質網', [-1.58, -0.44, 0]);
  }
  if (k === 1 || k === 2) {
    const x = k === 1 ? 1.45 : 0;
    for (let i = 0; i < 5; i++)
      v.surface([x, -0.82 + i * 0.36, -0.13], [0.82, 0.13, 0.42], i < 2 ? C.light : C.tissue, {
        cut: true,
        warp: (a, b, c) => [a, b + 1.8 * a * a, c],
      });
    v.label('高基氏體', [x + 0.56, 0.67, -0.04]);
  }
  if (k === 0) {
    const p = [-0.98, 0.67 - 0.15 * t, 0.23];
    v.ball(-0.97, 0.86, 0.15, 0.16, C.violet);
    const chain = sample(18, (u) => [
      p[0] + 0.22 * Math.sin(1.45 * turn * u) * u,
      p[1] + 0.22 - u * (0.23 + 0.44 * t),
      p[2] + 0.08 * Math.cos(turn * u),
    ]);
    path(v, chain, 0.052, C.gold);
    v.label('正在合成的蛋白質', chain.at(-1));
    return;
  }
  if (k === 1) {
    const p = along(
      [
        [0.01, -0.45, 0.09],
        [0.45, -1.02, 0.22],
        [0.95, -1.05, 0.2],
        [1.44, -0.8, 0.16],
      ],
      t,
    );
    sac(p, [0.3, 0.29, 0.29], C.teal);
    cargo([p[0], p[1], p[2] + 0.09]);
    v.label('運輸囊泡', p);
    return;
  }
  if (k === 2) {
    const p = [0.27 * Math.sin(t * turn * 1.5), -0.8 + 1.48 * t, 0.2];
    cargo(p, t > 0.46);
    v.label('分泌蛋白', p);
    return;
  }
  const membraneX = 0.68,
    f = Math.max(0, (t - 0.47) / 0.53),
    opening = 0.47 * f;
  for (const side of [-1, 1])
    v.tube(
      [
        [membraneX, side * 1.5, 0],
        [membraneX, side * 0.85, 0.01],
        [membraneX - 0.12 * f, side * (opening + 0.04), 0.04],
      ],
      0.09,
      C.teal,
    );
  const x = -1.45 + Math.min(t / 0.47, 1) * 1.68;
  v.surface([x, 0, 0], [0.49, 0.49, 0.43], C.teal, {
    cut: true,
    start: opening * 1.8,
    end: turn - opening * 1.8,
  });
  const p = [x + 1.65 * f, 0, 0.2];
  cargo(p, true);
  v.label(f > 0.65 ? '細胞外的蛋白質' : '分泌囊泡', p);
  v.label('細胞膜', [membraneX, 1.13, 0]);
}
export const molecular = { chromatin, carbon, secretion };
