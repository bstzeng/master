import { C, mix, along } from './render.js';
const turn = 2 * Math.PI;
const clamp = (x) => Math.max(0, Math.min(1, x));
const oval = (v, p, size, color, cut = false) =>
  v.surface(p, size, color, { cut, lat: 9, lon: 18 });
function shell(v, x, y, r, color = C.light) {
  oval(v, [x, y, -0.12], [r, r, r * 0.7], color, true);
}
function chromatid(v, x, y, arm, scale, color, tipColor = color) {
  const top = [x + arm * 0.2 * scale, y + 0.55 * scale, 0.18],
    mid = [x, y, 0.12],
    join = [x + arm * 0.13 * scale, y - 0.29 * scale, 0.17],
    tip = [x + arm * 0.24 * scale, y - 0.55 * scale, 0.21];
  v.line(top, mid, 0.068 * scale, color);
  v.line(mid, join, 0.068 * scale, color);
  if (tipColor) v.line(join, tip, 0.068 * scale, tipColor);
  return tip;
}
function meiosis(v, k, t) {
  const colors = [C.red, C.teal];
  const split = k === 2 ? t : k === 3 ? 1 : 0;
  if (k < 2) shell(v, 0, 0, 1.55);
  if (k === 2) for (const side of [-1, 1]) shell(v, side * (0.6 + 0.8 * t), 0, 1.03 - 0.17 * t);
  if (k === 3)
    for (const side of [-1, 1])
      for (const row of [-1, 1]) shell(v, side * 1.4, row * (0.18 + 0.82 * t), 0.8 - 0.1 * t);
  const exchangeEnds = [];
  let marked;
  for (const [i, side] of [-1, 1].entries()) {
    const center = side * (k === 0 ? 0.73 - 0.35 * t : 0.38 + 1.02 * split);
    for (const arm of [-1, 1]) {
      const inner = arm === -side;
      const x = center + arm * 0.1,
        y = k === 3 ? arm * (0.14 + 0.86 * t) : 0;
      const swapped = inner && k >= 2;
      const tip = chromatid(
        v,
        x,
        y,
        arm,
        k === 3 ? 0.78 : 1.23,
        colors[i],
        k === 1 && inner ? null : swapped ? colors[1 - i] : colors[i],
      );
      if (inner && i === 0) marked = tip;
      if (k === 1 && inner) {
        exchangeEnds.push({
          join: [x + arm * 0.13 * 1.23, y - 0.29 * 1.23, 0.17],
          tip,
          color: colors[i],
        });
      }
    }
  }
  if (k === 1) {
    for (const [i, from] of exchangeEnds.entries()) {
      const to = exchangeEnds[1 - i],
        f = clamp((t - 0.15) / 0.7);
      const join = mix(from.join, to.join, f),
        tip = mix(from.tip, to.tip, f);
      const arc = Math.sin(Math.PI * f) * (i === 0 ? 0.19 : -0.19);
      join[2] += arc;
      tip[2] += arc;
      v.line(join, tip, 0.084, from.color);
      if (i === 0) marked = tip;
    }
  }
  if (k <= 1) v.label(k === 0 ? '同源染色體' : '互換片段', marked);
  if (k === 2) v.label('姊妹分體仍相連', [0.38 + 1.02 * t, 0.02, 0.18]);
  if (k === 3) v.label('帶有互換片段的產物', marked);
}
function sperm(v, p, size, progress) {
  const [x, y, z] = p;
  oval(v, p, [0.19 * size, 0.28 * size, 0.16 * size], C.teal);
  const points = Array.from({ length: 8 }, (_, i) => [
    x + (0.12 * size * Math.sin(i * 0.75 - progress * turn) * i) / 7,
    y - (0.19 + i * 0.11) * size,
    z + 0.05 * Math.cos(i * 0.6) * size,
  ]);
  v.tube(points, 0.034 * size, C.teal, 12);
}
function gametes(v, k, t) {
  const left = -1.28,
    right = 1.22;
  if (k === 0) {
    for (const [x, color] of [
      [left, C.teal],
      [right, C.red],
    ]) {
      shell(v, x, 0, 0.74, color);
      for (const arm of [-1, 1]) chromatid(v, x + 0.06 * arm, 0.04 * t, arm, 0.65, C.violet);
    }
    v.label('初級精母細胞', [left, 0.42, 0]);
    v.label('初級卵母細胞', [right, 0.42, 0]);
    return;
  }
  let spermSite;
  for (const sign of [-1, 1]) {
    const x = left + sign * (k === 1 ? 0.48 * t : 0.48);
    if (k === 1) shell(v, x, -0.12, 0.58 - 0.08 * t, C.mint);
    else
      for (const row of [-1, 1]) {
        const y = row * (k === 2 ? 0.66 * t : 0.66);
        if (k === 3) sperm(v, [x, y + 0.21, 0.12], 0.6 + 0.29 * t, t);
        else {
          shell(v, x, y, 0.39, C.mint);
          v.ball(x, y, 0.14, 0.096, C.violet);
        }
        spermSite = [x, y, 0.14];
      }
  }
  const r = k === 1 ? 0.78 - 0.09 * t : 0.69;
  shell(v, right, 0, r);
  const first = [right + 0.68 * (k === 1 ? t : 1), 0.49 * (k === 1 ? t : 1), 0.11];
  v.ball(...first, 0.14, C.light);
  if (k === 3) {
    const second = [right - 0.65 * t, 0.46 * t, 0.13];
    v.ball(...second, 0.13, C.light);
    v.ball(right, 0, 0.12, 0.2, C.violet);
    v.label('第二極體', second);
  } else {
    for (const arm of [-1, 1]) chromatid(v, right + 0.048 * arm, 0.03, arm, 0.55, C.violet);
    v.label(k === 1 ? '第一極體' : '停在第二次分裂中期', k === 1 ? first : [right, 0, 0.21]);
  }
  v.label(
    k === 1 ? '兩個次級精母細胞' : k === 2 ? '四個精細胞' : '分化中的精子',
    spermSite || [left - 0.43 * t, 0, 0.13],
  );
}
export const cycleDays = [1, 6, 13, 16, 28];
export function dayAt(step, t) {
  return cycleDays[step] + (cycleDays[step + 1] - cycleDays[step]) * t;
}
export function hormones(day) {
  const peak = (center, width) => Math.exp(-0.5 * ((day - center) / width) ** 2);
  return [
    0.13 + 0.15 * peak(4, 2.7) + 0.27 * peak(13, 0.9),
    0.08 + 0.91 * peak(13, 0.68),
    0.1 + 0.68 * peak(11.7, 2.2) + 0.42 * peak(21, 3.3),
    0.055 + 0.82 * peak(21.2, 3.1),
  ];
}
function ovarianCycle(v, k, t) {
  const day = dayAt(k, t),
    x = -1.15;
  oval(v, [x, 0.16, 0], [0.9, 0.66, 0.42], C.light, true);
  for (let i = 0; i < 4; i++)
    v.ball(x - 0.43 + i * 0.22, -0.14 + 0.09 * Math.cos(i), 0.1, 0.095, C.tissue);
  const after = day >= 14,
    follicle = [x + 0.14, 0.3, 0.22];
  if (!after) {
    const r = 0.12 + (0.32 * day) / 14;
    shell(v, follicle[0], follicle[1], r, C.teal);
    v.ball(x + 0.22, 0.29, 0.26, 0.085, C.gold);
    v.label('發育中的濾泡', follicle);
  } else {
    const r = 0.12 + 0.32 * Math.exp(-0.5 * ((day - 20) / 3.6) ** 2);
    for (let i = 0; i < 7; i++) {
      const a = (i * turn) / 7;
      v.ball(
        x + 0.14 + 0.47 * r * Math.cos(a),
        0.3 + 0.47 * r * Math.sin(a),
        0.18,
        0.61 * r,
        C.gold,
      );
    }
    if (day < 16) {
      const f = clamp((day - 14) * 0.75);
      v.ball(x + 0.3 + 0.77 * f, 0.45 + 0.46 * f, 0.28, 0.106, C.gold);
    }
    v.label(day < 15 ? '破裂的濾泡' : '黃體', follicle);
  }
  const wallX = 1.14,
    bottom = -0.73;
  const thick =
    day < 6
      ? 0.69 - (0.43 * (day - 1)) / 5
      : day < 16
        ? 0.26 + (0.5 * (day - 6)) / 10
        : 0.76 + 0.12 * Math.sin(((day - 16) * Math.PI) / 12);
  oval(v, [wallX, bottom - 0.1, -0.02], [0.9, 0.24, 0.5], C.dark);
  oval(v, [wallX, bottom + thick * 0.38, 0.02], [0.86, thick * 0.62, 0.43], C.tissue);
  for (let i = 0; i < 5; i++) {
    const gx = wallX - 0.59 + i * 0.28;
    v.tube(
      [
        [gx, bottom, 0.25],
        [gx - 0.05, bottom + 0.17, 0.31],
        [gx + 0.06, bottom + thick * 0.62, 0.3],
        [gx, bottom + thick * 0.95, 0.26],
      ],
      0.026,
      C.dark,
      9,
    );
  }
  if (k === 0 && t < 0.85)
    for (let i = 0; i < 3; i++)
      v.ball(wallX - 0.43 + i * 0.42, bottom + thick + 0.35 * t, 0.19, 0.085 - 0.035 * t, C.red);
  v.label('子宮內膜', [wallX, bottom + thick * 0.8, 0.25]);
}
// The tubal route is shared by the fertilization and embryo transport views.
function tract(v) {
  v.surface([0, -0.28, -0.14], [0.83, 1.01, 0.49], C.tissue, {
    cut: true,
    warp: (x, y, z) => [x * (0.79 + 0.32 * y), y, z],
  });
  v.tube(
    [
      [0, 0.38, 0.1],
      [0, -0.3, 0.1],
      [0, -1.3, 0.09],
    ],
    0.1,
    C.light,
    18,
  );
  for (const s of [-1, 1]) {
    const path = [
      [s * 0.42, 0.44, 0.04],
      [s * 0.83, 0.74, 0.03],
      [s * 1.48, 0.82, 0.05],
      [s * 1.87, 0.66, 0.1],
      [s * 2.12, 0.26, 0.13],
    ];
    v.tube(path, 0.12, C.light);
    oval(v, [s * 1.81, -0.03, 0], [0.34, 0.25, 0.23], C.gold);
    for (let i = -1; i <= 1; i++)
      v.line(path.at(-1), [s * (1.98 + i * 0.13), 0.04 + 0.05 * i, 0.16], 0.035, C.light);
  }
}
function egg(v, x = 0, y = 0, r = 0.91) {
  shell(v, x, y, r, C.light);
  const pts = Array.from({ length: 43 }, (_, i) => [
    x + 1.13 * r * Math.cos((turn * i) / 42),
    y + 1.13 * r * Math.sin((turn * i) / 42),
    0.03,
  ]);
  v.tube(pts, 0.033, C.bone, 42);
}
function fertilization(v, k, t) {
  if (k === 0) {
    tract(v);
    const p = along(
      [
        [2.08, 0.2, 0.17],
        [1.93, 0.54, 0.21],
        [1.57, 0.78, 0.21],
      ],
      t,
    );
    v.ball(...p, 0.115, C.gold);
    v.label('輸卵管壺腹部', [1.58, 0.79, 0.12]);
    v.label('卵巢', [1.8, -0.08, 0.14]);
    return;
  }
  egg(v, 0.24, 0, 1.01);
  if (k === 1) {
    const p = mix([-1.65, 0.44, 0.13], [-0.34, 0.18, 0.23], t);
    sperm(v, p, 0.66, t);
    v.label('精卵細胞膜接觸', [-0.75, 0.22, 0.2]);
    v.label('透明帶', [1.31, 0.33, 0.03]);
    return;
  }
  if (k === 2) {
    v.ball(0.82 + 0.39 * t, 0.55 + 0.19 * t, 0.12, 0.14, C.light);
    for (const side of [-1, 1]) {
      const x = 0.21 + side * (0.48 - 0.17 * t);
      oval(v, [x, 0, 0.16], [0.26, 0.29, 0.23], side < 0 ? C.teal : C.violet);
    }
    v.label('兩個原核', [0.61, 0, 0.25]);
    v.label('第二極體', [0.82 + 0.39 * t, 0.55 + 0.19 * t, 0.13]);
    return;
  }
  for (const side of [-1, 1]) {
    const x = 0.24 + side * 0.41 * (1 - t),
      y = side * 0.34;
    if (t < 0.55)
      oval(v, [x, y, -0.02], [0.31 * (1 - t), 0.37 * (1 - t), 0.25 * (1 - t)], C.bone, true);
    for (const arm of [-1, 1])
      chromatid(v, x + 0.05 * arm, y, arm, 0.5, side < 0 ? C.teal : C.violet);
    v.line([0.24 + side * 0.83, 0, 0.02], [x, y, 0.14], 0.023, C.bone);
  }
  v.label('雙親的染色體', [0.24, 0.35, 0.16]);
}
function blastocyst(v, x, y, r, cavity = 1) {
  oval(v, [x, y, -0.13], [r, r, r * 0.77], C.mint, true);
  for (let i = 0; i < 19; i++) {
    const a = (turn * i) / 19;
    v.ball(x + r * 0.94 * Math.cos(a), y + r * 0.94 * Math.sin(a), 0.02, 0.13 * r, C.teal);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    v.ball(
      x - 0.45 * r + 0.19 * r * Math.cos(a),
      y - 0.29 * r + 0.19 * r * Math.sin(a),
      0.02 + 0.1 * Math.cos(i),
      0.17 * r,
      C.violet,
    );
  }
  if (cavity < 1)
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4;
      v.ball(
        x + 0.34 * r * Math.cos(a),
        y + 0.39 * r * Math.sin(a),
        0.1,
        (1 - cavity) * 0.24 * r + 0.005,
        C.light,
      );
    }
}
function implantation(v, k, t) {
  if (k === 0) {
    const count = 2 ** Math.min(3, Math.floor(t * 4)),
      r = [0.86, 0.62, 0.49, 0.405][Math.log2(count)];
    egg(v, 0, 0, 1.04);
    for (let i = 0; i < count; i++) {
      const x = count >= 2 ? (i % 2 ? 1 : -1) * (count === 2 ? 0.41 : 0.36) : 0;
      const y = count >= 4 ? (i & 2 ? 1 : -1) * 0.36 : 0;
      const z = count >= 8 ? (i & 4 ? 1 : -1) * 0.35 : 0.1;
      oval(v, [x, y, z], [r, r, r], i % 2 ? C.mint : C.teal);
    }
    v.label(count + ' 個細胞', [0.25, 0, 0.4]);
    v.label('透明帶', [0.98, 0.59, 0.04]);
    return;
  }
  if (k === 1) {
    tract(v);
    const p = along(
      [
        [1.78, 0.72, 0.28],
        [1.25, 0.85, 0.23],
        [0.83, 0.74, 0.22],
        [0.44, 0.48, 0.19],
        [0.12, 0.33, 0.19],
        [0, -0.09, 0.19],
      ],
      t,
    );
    for (let i = 0; i < 12; i++) {
      const a = 2.4 * i;
      v.ball(
        p[0] + 0.12 * Math.cos(a),
        p[1] + 0.12 * Math.sin(a),
        p[2] + 0.07 * Math.cos(i),
        0.07,
        C.mint,
      );
    }
    v.label('移動中的胚胎', p);
    v.label('子宮腔', [0, -0.45, 0.13]);
    return;
  }
  if (k === 2) {
    blastocyst(v, 0.03 + t * 0.61, 0, 0.79 + 0.12 * t, t);
    const gap = 0.09 + t * 2.1;
    const pts = Array.from({ length: 35 }, (_, i) => [
      -0.25 + 1.12 * Math.cos(gap + ((turn - 2 * gap) * i) / 34),
      1.12 * Math.sin(gap + ((turn - 2 * gap) * i) / 34),
      0.07,
    ]);
    v.tube(pts, 0.041, C.bone, 35);
    v.label('內細胞團', [0.03 + t * 0.61 - 0.4, -0.23, 0.12]);
    v.label('囊胚腔', [0.34 + t * 0.61, 0.21, 0.1]);
    return;
  }
  oval(v, [0, -1.13, -0.12], [2.17, 0.55, 0.77], C.tissue);
  const p = [0, 0.41 - 0.59 * t, 0.04];
  blastocyst(v, ...p.slice(0, 2), 0.66);
  for (let i = 0; i < 5; i++) {
    const x = -0.54 + i * 0.15;
    v.tube(
      [
        [x, p[1] - 0.43, 0.08],
        [x - 0.03, p[1] - 0.52 - 0.12 * t, 0.08],
        [x + 0.04, p[1] - 0.55 - 0.2 * t, 0.09],
      ],
      0.047,
      C.teal,
      6,
    );
  }
  v.label('子宮內膜', [1.18, -0.83, 0.17]);
  v.label('接觸內膜的滋養層', [-0.43, p[1] - 0.49, 0.15]);
}
export const reproduction = {
  meiosis,
  gametes,
  'ovarian-cycle': ovarianCycle,
  fertilization,
  implantation,
};
