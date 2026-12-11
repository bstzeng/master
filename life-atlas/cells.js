import { C, mix } from './render.js';
const pi = Math.PI,
  tau = 2 * pi;
const oval = (v, p, s, c, cut = false) => v.surface(p, s, c, { cut, lat: 10, lon: 18 });
function dna(v, k, t) {
  const fork = k === 0 ? 1.2 : k === 1 ? 0.9 - 0.6 * t : 0.28 - 0.5 * t,
    split = (u) => Math.min(1, Math.max(0, (u - fork) * 5));
  function strand(u, side, newStrand = false) {
    const f = split(u),
      a = u * tau * 2.18 + 0.65 + (side < 0 ? pi : 0),
      offset = newStrand ? pi : 0;
    const y = (1 - u) * 3.47 - 1.73,
      x = 0.58 * Math.cos(a + offset) + side * f * 0.88;
    return [x + y * 0.37, y, 0.58 * Math.sin(a + offset)];
  }
  for (const side of [-1, 1]) {
    const col = side === 1 ? C.teal : C.red;
    for (let i = 0; i < 60; i++) {
      const u = i / 60;
      v.line(strand(u, side), strand((i + 1) / 60, side), 0.084, col);
      if (k === 2 && u > fork + 0.1)
        v.line(strand(u, side, true), strand((i + 1) / 60, side, true), 0.078, C.gold);
    }
  }
  for (let i = 0; i <= 23; i++) {
    const u = i / 23,
      a = strand(u, 1),
      b = strand(u, -1);
    if (u <= fork) {
      const mid = mix(a, b, 0.5);
      v.line(a, mid, 0.056, i % 2 ? C.mint : C.violet);
      v.line(mid, b, 0.056, i % 2 ? C.gold : C.light);
    } else
      for (const side of [-1, 1]) {
        const p = strand(u, side),
          q = strand(u, side, true);
        v.line(
          p,
          mix(p, q, k === 2 && u > fork + 0.1 ? 1 : 0.42),
          0.052,
          side === 1 ? C.mint : C.light,
        );
      }
  }
  v.label(k === 0 ? '糖磷酸骨架' : '舊模板', strand(0.2, -1));
  v.label(
    k === 0 ? '鹼基對' : k === 1 ? '複製叉' : '新合成股',
    k === 0
      ? mix(strand(0.58, 1), strand(0.58, -1), 0.5)
      : k === 1
        ? strand(fork, 1)
        : strand(0.88, 1, true),
  );
}
function protein(v, k, t) {
  const rna = [
    [-1.94, -0.47, 0.22],
    [-1.08, -0.61, 0.29],
    [-0.3, -0.43, 0.19],
    [0.58, -0.25, 0.22],
    [1.64, -0.52, 0.18],
    [2.17, -0.36, 0.11],
  ];
  if (k < 2) {
    oval(v, [-0.97, 0.03, -0.13], [1.13, 1.39, 0.72], C.violet, true);
    for (const side of [-1, 1]) {
      const pts = Array.from({ length: 36 }, (_, i) => [
        -1.77 + i * 0.044,
        0.5 + side * 0.2 * Math.cos(i * 0.35),
        side * 0.19 * Math.sin(i * 0.35),
      ]);
      v.tube(pts, 0.057, side < 0 ? C.red : C.teal);
      if (side === 1)
        for (let i = 0; i < 36; i += 3)
          v.line(pts[i], [pts[i][0], 1 - pts[i][1], -pts[i][2]], 0.032, C.gold);
    }
    const tail = k === 0 ? -0.65 + t * 0.52 : 0.03 + t * 1.1;
    const pts = Array.from({ length: 20 }, (_, i) => [
      tail - i * 0.054,
      -0.25 + 0.18 * Math.sin(i * 0.33 + t * 2),
      0.32,
    ]);
    v.tube(pts, 0.063, C.gold);
    v.label('mRNA', pts[7]);
    v.label('細胞核', [-1.73, 0.85, -0.12]);
    if (k === 0) oval(v, [tail, 0.33, 0.32], [0.23, 0.22, 0.18], C.mint);
    else {
      v.tube(
        [
          [0.05, -0.6, 0.18],
          [0.11, -0.39, 0.34],
          [0.09, -0.2, 0.16],
        ],
        0.073,
        C.teal,
      );
      v.label('核孔', [0.1, -0.4, 0.32]);
    }
    return;
  }
  v.tube(rna, 0.071, C.gold);
  for (let i = 0; i < 23; i++)
    v.line(
      [-1.8 + i * 0.16, -0.46, 0.25],
      [-1.8 + i * 0.16, -0.33, 0.23],
      0.036,
      [C.red, C.mint, C.violet][i % 3],
    );
  oval(v, [0.03, -0.69, -0.07], [0.67, 0.33, 0.43], C.teal);
  oval(v, [0.04, -0.09, -0.12], [0.84, 0.48, 0.49], C.mint);
  v.tube(
    [
      [1.51 - t * 0.9, 1.02 - t * 0.48, 0.26],
      [1.69 - t * 0.9, 0.71 - t * 0.48, 0.23],
      [1.45 - t * 0.9, 0.46 - t * 0.48, 0.2],
    ],
    0.072,
    C.violet,
  );
  for (let i = 0; i < 4 + Math.floor(t * 4); i++) {
    const p = [
      -0.16 - i * 0.17,
      0.29 + i * 0.105 + 0.09 * Math.sin(i * 1.3),
      0.19 + 0.11 * Math.cos(i),
    ];
    v.ball(...p, 0.12, [C.red, C.gold, C.violet, C.teal][i % 4]);
  }
  v.label('核糖體', [0.33, -0.19, 0.24]);
  v.label('多肽鏈', [-0.58, 0.59, 0.21]);
  v.label('tRNA', [1.54 - t * 0.9, 0.74 - t * 0.48, 0.23]);
}
function mitosis(v, k, t) {
  const colors = [C.red, C.teal];
  function chromosome(x, y, idx, whole = true, sign = 1) {
    for (const d of whole ? [-1, 1] : [sign]) {
      v.tube(
        [
          [x + d * 0.15, y + 0.3, 0.22],
          [x, y, 0.2],
          [x + d * 0.18, y - 0.3, 0.22],
        ],
        0.075,
        colors[idx],
      );
    }
  }
  if (k === 3) {
    for (const side of [-1, 1]) {
      const x = side * (0.78 + 0.34 * t);
      oval(v, [x, 0, -0.13], [1.04 - 0.11 * t, 1.04, 0.62], C.light, true);
      oval(v, [x, 0.03, 0], [0.52, 0.62, 0.39], C.violet, true);
      for (let i = 0; i < 2; i++) chromosome(x + i * 0.18 - 0.1, 0.13 - 0.24 * i, i, false, side);
    }
    v.label('子細胞', [-1.34, -0.67, 0]);
    v.label('重建的細胞核', [1.22, 0.29, 0.17]);
    return;
  }
  oval(v, [0, 0, -0.24], [1.99, 1.26, 0.86], C.light, true);
  for (let i = 0; i < 2; i++) {
    const y = 0.51 - i * 0.93;
    if (k === 0) {
      chromosome(i * 0.94 - 0.48 + 0.09 * Math.sin(t * tau), y * 0.7, i);
      continue;
    }
    const x = k === 1 ? (1 - t) * 0.42 : 0;
    for (const side of [-1, 1]) {
      const dx = k === 1 ? x * (i === 0 ? -1 : 1) : side * (0.16 + 0.94 * t);
      v.tube(
        [
          [side * 1.63, 0, 0],
          [side * 1.11, y * 0.55, 0.07],
          [dx, y, 0.17],
        ],
        0.029,
        C.bone,
      );
      if (k === 2) chromosome(dx, y, i, false, side);
    }
    if (k === 1) chromosome(x * (i === 0 ? -1 : 1), y, i);
  }
  v.label(
    k === 0 ? '複製後的染色體' : '紡錘絲',
    k === 0 ? [-0.48, 0.34, 0.23] : [1.07, 0.27, 0.06],
  );
  if (k === 2) v.label('子染色體', [-(0.16 + 0.94 * t), -0.41, 0.2]);
}
function differentiate(v, k, t) {
  if (!k) {
    oval(v, [0, 0, 0], [1.28, 1.08, 0.77], C.light, true);
    oval(v, [-0.14, 0.09, 0.12], [0.5, 0.5, 0.42], C.violet);
    const p = [
      [-2.05, 1.05, 0.12],
      [-1.6, 0.81, 0.15],
      [-1.11, 0.5, 0.15],
    ];
    v.flow(p, t, C.teal, 3, 0.12);
    v.label('細胞核', [-0.14, 0.12, 0.37]);
    v.label('發育訊號', p[1]);
    return;
  }
  // The same two gene regions remain visible in both developmental paths.
  const geneY = 1.41;
  v.line([-1.23, geneY, 0], [1.24, geneY, 0], 0.043, C.violet);
  for (let i = 0; i < 2; i++) {
    const x = -0.67 + 1.33 * i,
      on = (k === 1 && i === 0) || (k === 2 && i === 1);
    v.line([x - 0.38, geneY, 0.1], [x + 0.38, geneY, 0.1], 0.084, on ? C.teal : C.violet);
    if (on)
      v.flow(
        [
          [x, geneY - 0.1, 0.13],
          [x, geneY - 0.35, 0.15],
          [x * 0.77, geneY - 0.55, 0.12],
        ],
        t,
        C.gold,
        2,
        0.05,
      );
  }
  v.label(k === 1 ? '肌肉相關基因表現' : '神經相關基因表現', [k === 1 ? -0.67 : 0.66, geneY, 0.1]);
  if (k === 1) {
    oval(v, [0, 0, -0.18], [2.04, 0.82, 0.63], C.tissue, true);
    for (let i = 0; i < 5; i++) {
      const y = (i - 2) * 0.23;
      v.tube(
        [
          [-1.67, y * 0.65, 0.14],
          [-0.52, y, 0.19],
          [0.82, y + 0.04 * Math.sin(t * tau), 0.22],
          [1.66, y * 0.61, 0.14],
        ],
        0.075,
        i % 2 ? C.red : C.light,
      );
      for (let j = 0; j < 9; j++)
        v.line(
          [-1.23 + j * 0.3, y - 0.047, 0.27],
          [-1.23 + j * 0.3, y + 0.047, 0.27],
          0.022,
          C.bone,
        );
    }
    v.label('平行排列的肌原纖維', [0.7, 0.22, 0.24]);
    return;
  }
  oval(v, [-0.58, 0.03, 0], [0.55, 0.51, 0.38], C.violet);
  v.ball(-0.6, 0.06, 0.26, 0.18, C.gold);
  for (let i = 0; i < 5; i++) {
    const a = ((i + 1) * pi) / 4 + 0.1,
      b = [-0.64 - 0.85 * Math.sin(a), 0.97 * Math.cos(a), 0.15];
    v.tube([[-0.69, 0.04, 0], b, [b[0] - 0.36, b[1] + 0.24, 0.2]], 0.065, C.violet);
    v.line(b, [b[0] - 0.28, b[1] - 0.22, 0.08], 0.044, C.violet);
  }
  const ax = [
    [-0.22, 0.02, 0.01],
    [0.41, -0.18, 0.03],
    [1.12, 0.14, 0.08],
    [1.81, 0.05, 0.08],
  ];
  v.tube(ax, 0.091, C.violet);
  v.flow(ax, t, C.gold, 1);
  for (let i = -1; i <= 1; i++) v.line(ax[3], [2.14, i * 0.35, 0.12], 0.054, C.violet);
  v.label('軸突', [1.09, 0.11, 0.1]);
  v.label('樹突', [-1.56, 0.64, 0.13]);
}
function membraneLayer(v, color = C.teal) {
  for (let i = -6; i <= 6; i++)
    for (const side of [-1, 1]) {
      const x = i * 0.3;
      v.ball(x, side * 0.24, -0.08, 0.115, color);
      v.line([x, side * 0.22, -0.11], [x + 0.07, side * 0.02, -0.16], 0.032, C.bone);
      v.line([x - 0.04, side * 0.22, -0.06], [x - 0.08, side * 0.03, -0.05], 0.029, C.gold);
    }
}
function atp(v, k, t) {
  if (!k) {
    oval(v, [0.54, 0.08, -0.1], [1.45, 0.91, 0.64], C.tissue, true);
    const folds = Array.from({ length: 38 }, (_, i) => [
      -0.52 + i * 0.061,
      -0.06 + 0.38 * Math.sin(i * 0.51),
      0.06,
    ]);
    v.tube(folds, 0.105, C.light, 46);
    const route = [
      [-2.22, 0.36, 0.23],
      [-1.74, 0.34, 0.28],
      [-1.34, 0.08, 0.24],
      [-0.82, 0.06, 0.21],
    ];
    v.ball(...route[0], 0.19, C.gold);
    for (const sign of [-1, 1]) {
      const p = mix(route[1], route[3], t);
      v.ball(p[0], p[1] + 0.17 * sign, 0.23, 0.096, C.gold);
    }
    v.label('粒線體內膜', folds[15]);
    v.label('糖解作用', route[1]);
    return;
  }
  membraneLayer(v, C.light);
  for (let i = 0; i < 3; i++) {
    const x = -1.35 + i * 0.64;
    oval(v, [x, 0, 0.06], [0.19, 0.38, 0.23], [C.violet, C.teal, C.red][i]);
  }
  for (let i = 0; i < 8; i++)
    v.ball(-1.65 + i * 0.43, 0.84 + 0.22 * Math.sin(i * 2 + t * 3), -0.12, 0.075, C.gold);
  const sx = 1.1;
  v.tube(
    [
      [sx, 0.33, 0.13],
      [sx, -0.13, 0.14],
      [sx, -0.65, 0.14],
    ],
    0.13,
    C.teal,
  );
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3 + (k === 2 ? t * tau : 0);
    oval(
      v,
      [sx + 0.24 * Math.cos(a), -0.75, 0.12 + 0.24 * Math.sin(a)],
      [0.25, 0.24, 0.23],
      C.mint,
    );
  }
  if (k === 1) {
    for (let i = 0; i < 2; i++) {
      const x = -1.35 + i * 1.28;
      v.flow(
        [
          [x, -0.86, 0.32],
          [x, -0.26, 0.35],
          [x, 0.42, 0.32],
          [x, 0.93, 0.27],
        ],
        t,
        C.gold,
        2,
        0.07,
      );
    }
    v.flow(
      [
        [-1.6, -0.04, 0.37],
        [-0.75, 0.07, 0.38],
        [-0.12, 0.02, 0.38],
        [0.38, -0.33, 0.36],
      ],
      t,
      C.mint,
      2,
      0.055,
    );
    v.label('電子傳遞鏈', [-0.76, -0.02, 0.2]);
    v.label('膜間腔的質子', [0.48, 0.92, 0.02]);
  } else {
    v.flow(
      [
        [0.63, 1.1, 0.35],
        [sx, 0.55, 0.35],
        [sx, -0.1, 0.36],
        [1.37, -0.42, 0.34],
      ],
      t,
      C.gold,
      3,
      0.074,
    );
    const joined = t >= 0.5,
      p = joined
        ? [sx + 0.7 * (t - 0.5), -0.9 - 0.62 * (t - 0.5), 0.37]
        : mix([0.16, -1.31, 0.37], [sx, -0.9, 0.37], t * 2);
    v.ball(...p, 0.14, C.violet);
    const phosphate = joined
      ? [p[0] + 0.12, p[1], p[2]]
      : mix([1.93, -1.22, 0.37], [sx + 0.12, -0.9, 0.37], t * 2);
    v.ball(...phosphate, 0.075, C.light);
    v.label('ATP 合成酶', [sx, -0.72, 0.26]);
    v.label(joined ? 'ATP' : 'ADP', p);
    if (!joined) v.label('無機磷酸', phosphate);
  }
}
function muscle(v, k, t) {
  const shift = k === 2 ? -0.42 * t : 0;
  for (let i = 0; i < 16; i++) {
    const x = -2.21 + i * 0.29 + shift;
    for (let j = 0; j < 2; j++) {
      const a = i * 0.88 + j * pi;
      v.ball(x, 0.63 + 0.105 * Math.cos(a), 0.15 * Math.sin(a), 0.167, j ? C.light : C.red);
    }
  }
  v.tube(
    [
      [-2, -0.86, 0],
      [0, -0.83, 0],
      [1.97, -0.86, 0],
    ],
    0.14,
    C.teal,
  );
  const tip =
    k === 0
      ? [0.12 + 0.18 * t, 0.46 - 0.32 * t, 0.13]
      : k === 1
        ? [0.3 + 0.51 * t, 0.14 + 0.2 * t, 0.13]
        : [0.81 - 0.42 * t, 0.45, 0.13];
  v.tube(
    [[-0.58, -0.82, 0], [-0.12, -0.51, 0.07], [tip[0] - 0.18, tip[1] - 0.24, 0.1], tip],
    0.1,
    C.teal,
  );
  oval(v, tip, [0.21, 0.16, 0.19], C.mint);
  if (k !== 2 || t < 0.48) v.ball(tip[0] + 0.18, tip[1] - 0.11, 0.22, 0.093, C.gold);
  v.label('肌動蛋白', [1.23 + shift, 0.68, 0.09]);
  v.label('肌球蛋白頭', tip);
  if (k === 0) v.label('ATP', [tip[0] + 0.18, tip[1] - 0.11, 0.22]);
}
function membrane(v, k, t) {
  membraneLayer(v);
  const down = k !== 2,
    x = k === 0 ? -0.82 : 0.29;
  if (k > 0) {
    for (const side of [-1, 1])
      oval(
        v,
        [x + side * 0.22, 0.01, 0.12],
        [0.16 + (k === 2 ? 0.05 * Math.sin(t * tau) : 0), 0.48, 0.31],
        k === 1 ? C.violet : C.red,
      );
  }
  for (let i = 0; i < 9; i++)
    v.ball(
      -1.77 + i * 0.42,
      0.83 + 0.26 * Math.sin(i * 2.6 + t * 1.3),
      -0.05 + 0.12 * Math.cos(i),
      0.076,
      C.gold,
    );
  for (let i = 0; i < 3; i++)
    v.ball(-1.12 + i * 0.96, -0.97 + 0.11 * Math.sin(t * 3 + i), -0.04, 0.076, C.gold);
  const route = [
    [x, 0.98, 0.45],
    [x, 0.35, 0.44],
    [x, -0.35, 0.44],
    [x, -1.04, 0.43],
  ];
  v.flow(down ? route : [...route].reverse(), t, C.gold, 2, 0.09);
  if (k === 2) v.ball(x + 0.49, -0.44, 0.25, 0.15, C.violet);
  v.label(
    ['磷脂雙層', '離子通道', '主動運輸幫浦'][k],
    k === 0 ? [0.83, 0.17, -0.05] : [x + 0.22, 0.02, 0.3],
  );
  v.label('高濃度側', [-1.37, 1.04, 0.1]);
}
function nerve(v, k, t) {
  if (k < 2) {
    const ax = [
      [-2.26, 0, 0],
      [-1.28, 0.13, 0.01],
      [-0.2, 0.02, 0.05],
      [1.02, -0.11, 0.05],
      [2.13, 0.03, 0.03],
    ];
    v.tube(ax, 0.31, C.violet);
    for (let i = 0; i < 6; i++) {
      const x = -1.77 + i * 0.67,
        active = k === 0 ? i === 1 : Math.floor(t * 6) === i;
      v.line([x, 0.2, 0.17], [x, 0.41, 0.19], 0.1, active ? C.gold : C.mint);
      if (active) {
        v.flow(
          [
            [x, 1.22, 0.19],
            [x, 0.63, 0.24],
            [x, 0.21, 0.34],
            [x, -0.09, 0.33],
          ],
          k === 0 ? t : (t * 6) % 1,
          C.gold,
          3,
        );
        v.label('鈉離子流入', [x, 0.64, 0.24]);
      }
      if (k === 1 && i === Math.floor(t * 6) - 1)
        v.flow(
          [
            [x, -0.02, 0.32],
            [x, -0.57, 0.21],
            [x, -0.97, 0.23],
          ],
          (t * 6) % 1,
          C.teal,
          2,
        );
    }
    v.label('軸突', [1.42, -0.17, 0.07]);
    return;
  }
  oval(v, [-0.7, 0.7, -0.12], [1.11, 0.79, 0.56], C.violet, true);
  v.tube(
    [
      [-1.72, 1.69, -0.2],
      [-1.38, 1.22, -0.19],
      [-1.03, 0.92, -0.17],
    ],
    0.26,
    C.violet,
  );
  for (let i = 0; i < 3; i++)
    oval(v, [-1.27 + i * 0.43, 0.54 - 0.11 * i, 0], [0.16, 0.17, 0.16], C.mint);
  v.tube(
    [
      [-1.94, -0.86, -0.07],
      [-0.72, -0.72, -0.04],
      [0.34, -0.66, -0.04],
      [1.64, -0.83, -0.07],
    ],
    0.16,
    C.light,
  );
  for (let i = 0; i < 3; i++) {
    const x = -1.26 + i * 0.6;
    v.tube(
      [
        [x - 0.13, -0.48, 0.05],
        [x, -0.63, 0.1],
        [x + 0.13, -0.48, 0.05],
      ],
      0.056,
      C.teal,
    );
  }
  v.flow(
    [
      [-0.44, 0.26, 0.19],
      [-0.4, -0.01, 0.22],
      [-0.51, -0.33, 0.27],
      [-0.65, -0.54, 0.19],
    ],
    t,
    C.gold,
    4,
    0.064,
  );
  v.label('突觸囊泡', [-0.84, 0.4, 0.1]);
  v.label('突觸後受體', [-0.64, -0.57, 0.1]);
}
function recycle(v, k, t) {
  const cx = k === 1 ? -0.75 + 0.77 * t : 0;
  if (k !== 2) {
    oval(v, [cx, 0.02, 0.04], [0.61, 0.32, 0.31], C.red);
    v.tube(
      [
        [cx - 0.4, 0.03, 0.29],
        [cx - 0.17, 0.14, 0.29],
        [cx, 0.02, 0.33],
        [cx + 0.19, 0.12, 0.29],
        [cx + 0.41, 0.01, 0.26],
      ],
      0.055,
      C.light,
    );
  }
  if (k === 0 || k === 1) {
    const gap = k === 0 ? 1.44 - 1.2 * t : 0.1;
    for (let ring = 0; ring < 2; ring++) {
      const r = 0.94 + ring * 0.13;
      v.surface([cx, 0, -0.06], [r, r, r * 0.72], ring ? C.teal : C.mint, {
        start: gap,
        end: tau - gap,
        warp: (x, y, z) => [x, z, -Math.abs(y)],
      });
      const pts = Array.from({ length: 43 }, (_, i) => {
        const a = gap + ((tau - 2 * gap) * i) / 42;
        return [cx + r * Math.cos(a), r * Math.sin(a), 0.1];
      });
      v.tube(pts, 0.042, ring ? C.teal : C.mint);
    }
    if (k === 1) {
      oval(v, [1.19 - 0.53 * t, 0, -0.17], [0.65, 0.65, 0.51], C.violet, true);
      v.label('溶體', [1.29 - 0.53 * t, 0.41, -0.12]);
    }
    v.label(k === 0 ? '隔離膜' : '自噬體', [cx - 0.92, 0.39, 0.03]);
    return;
  }
  oval(v, [0, 0, -0.08], [1.28, 1.01, 0.71], C.violet, true);
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12,
      p = [0.51 * Math.cos(a), 0.46 * Math.sin(a), 0.14];
    v.ball(...p, 0.08, [C.teal, C.light, C.gold][i % 3]);
  }
  v.flow(
    [
      [0.43, 0.01, 0.23],
      [0.93, 0.25, 0.27],
      [1.32, 0.29, 0.21],
      [1.96, 0.66, 0.11],
    ],
    t,
    C.gold,
    4,
    0.082,
  );
  v.label('水解後的小分子', [0.48, 0.1, 0.24]);
  v.label('回到細胞質', [1.7, 0.49, 0.15]);
}
export const cells = {
  dna,
  protein,
  mitosis,
  differentiate,
  atp,
  muscle,
  membrane,
  nerve,
  recycle,
};
