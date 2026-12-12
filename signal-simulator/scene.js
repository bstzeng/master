// Isometric hardware drawings and event-driven signal paths. All hit regions have DOM controls too.
const aqua = '#56f4dd',
  amber = '#ffb86a',
  pale = '#d5eeeb',
  muted = '#82a4a6';
function polygon(c, points, fill, stroke) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 1;
    c.stroke();
  }
}
function line(c, pts, color, width = 1) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function label(c, text, x, y, color = pale, size = 13) {
  c.fillStyle = color;
  c.textAlign = 'center';
  c.font = '600 ' + size + 'px system-ui,sans-serif';
  c.fillText(text, x, y);
}
function cube(c, x, y, w, d, h, top = '#31595a', front = '#193436', side = '#142a2c') {
  const a = [x, y - h],
    b = [x + w, y + w * 0.38 - h],
    e = [x + w - d, y + (w + d) * 0.38 - h],
    f = [x - d, y + d * 0.38 - h];
  polygon(c, [a, b, e, f], top, '#54918e');
  polygon(c, [f, e, [e[0], e[1] + h], [f[0], f[1] + h]], front, '#457473');
  polygon(c, [e, b, [b[0], b[1] + h], [e[0], e[1] + h]], side, '#365d60');
}
function device(c, type, x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  if (type === 'pc') {
    cube(c, -9, 2, 39, 26, 4);
    cube(c, 2, -1, 8, 6, 12);
    polygon(
      c,
      [
        [-33, -51],
        [27, -38],
        [27, -3],
        [-33, -16],
      ],
      '#203b40',
      '#78bdb6',
    );
    polygon(
      c,
      [
        [-29, -46],
        [23, -35],
        [23, -9],
        [-29, -20],
      ],
      '#0a181d',
      '#3b6466',
    );
    line(
      c,
      [
        [-23, -37],
        [-18, -33],
        [-23, -30],
      ],
      aqua,
      2,
    );
    line(
      c,
      [
        [-15, -30],
        [0, -27],
      ],
      aqua,
      2,
    );
    cube(c, 34, -7, 16, 13, 39);
    for (let i = 0; i < 3; i++)
      line(
        c,
        [
          [24, -36 + i * 5],
          [34, -33 + i * 5],
        ],
        '#67a09a',
        1,
      );
    cube(c, -10, 12, 28, 11, 2);
  } else if (type === 'router' || type === 'radio') {
    cube(c, -2, 1, 33, 24, 9);
    for (const dx of [-16, 16]) {
      line(
        c,
        [
          [dx, -1],
          [dx - 2, -26],
        ],
        '#7eaba8',
        3,
      );
      line(
        c,
        [
          [dx - 2, -26],
          [dx - 2, -30],
        ],
        aqua,
        2,
      );
    }
    for (let i = 0; i < 4; i++)
      line(
        c,
        [
          [-16 + i * 6, 8 + i * 2],
          [-13 + i * 6, 9 + i * 2],
        ],
        aqua,
        2,
      );
  } else if (type === 'dc' || type === 'rack') {
    const units = type === 'dc' ? 3 : 1;
    for (let j = 0; j < units; j++) {
      const dx = (j - 1) * (units === 1 ? 0 : 22),
        dy = dx * 0.24;
      cube(c, dx, dy, 18, 20, 47, '#355456', '#263d42', '#182e33');
      for (let i = 0; i < 6; i++) {
        const yy = dy - 37 + i * 6;
        line(
          c,
          [
            [dx - 17, yy],
            [dx - 4, yy + 5],
          ],
          '#8ea4a6',
          1.6,
        );
        line(
          c,
          [
            [dx - 16, yy - 1],
            [dx - 13, yy],
          ],
          i % 2 ? aqua : amber,
          2,
        );
      }
    }
  } else if (type === 'fiber') {
    for (let i = 0; i < 3; i++) {
      cube(c, -10 + i * 9, 5 + i * 2, 25, 15, 8 + i * 8);
      line(
        c,
        [
          [i * 9 - 14, -2 - i * 6],
          [i * 9 - 3, 2 - i * 6],
        ],
        aqua,
        1.5,
      );
    }
  } else if (type === 'ram') {
    for (let i = 0; i < 2; i++) {
      const y = i * 9;
      polygon(
        c,
        [
          [-31, y - 16],
          [25, y - 4],
          [25, y + 10],
          [-31, y - 2],
        ],
        '#255844',
        '#58aa85',
      );
      for (let j = 0; j < 4; j++)
        polygon(
          c,
          [
            [-25 + j * 12, y - 12 + j * 2.5],
            [-17 + j * 12, y - 10 + j * 2.5],
            [-17 + j * 12, y - 4 + j * 2.5],
            [-25 + j * 12, y - 6 + j * 2.5],
          ],
          '#0a2223',
        );
    }
  } else if (type === 'keyboard') {
    cube(c, -4, 0, 33, 20, 3);
    for (let i = 0; i < 4; i++)
      line(
        c,
        [
          [-17 + i * 4, 4 - i * 2],
          [9 + i * 4, 14 - i * 2],
        ],
        '#9ebaba',
        2,
      );
  } else {
    cube(c, 0, 4, 27, 27, 5, '#254c45');
    cube(c, 0, -1, 14, 14, 7, '#536c72', '#23383c');
    for (let i = 0; i < 6; i++) {
      line(
        c,
        [
          [-15 + i * 3, -2 + i * 1.1],
          [-21 + i * 3, 1 + i * 1.1],
        ],
        '#b1b3a2',
        1.3,
      );
      line(
        c,
        [
          [9 + i * 2, 1 - i * 0.8],
          [14 + i * 2, 3 - i * 0.8],
        ],
        '#b1b3a2',
        1.3,
      );
    }
  }
  c.restore();
}
function pointAt(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
function trace(c, a, b, live, reverse, f, returning = reverse) {
  if (reverse) [a, b] = [b, a];
  const color = returning ? amber : aqua;
  const mid = (a[0] + b[0]) / 2;
  const points = [a, [mid, a[1]], [mid, b[1]], b];
  line(c, points, live ? color : '#476366', live ? 2 : 1);
  const distances = points
    .slice(1)
    .map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  const length = distances.reduce((sum, n) => sum + n, 0);
  function at(t) {
    let left = t * length;
    for (let i = 0; i < 3; i++) {
      if (distances[i] && left <= distances[i])
        return pointAt(points[i], points[i + 1], left / distances[i]);
      left -= distances[i];
    }
    return b;
  }
  const p = at(0.78),
    q = at(0.76),
    angle = Math.atan2(p[1] - q[1], p[0] - q[0]);
  c.save();
  c.translate(...p);
  c.rotate(angle);
  polygon(
    c,
    [
      [5, 0],
      [-4, -3],
      [-4, 3],
    ],
    live ? color : '#65817e',
  );
  c.restore();
  if (live) {
    const dot = at(f);
    c.save();
    c.fillStyle = color;
    c.shadowColor = color;
    c.shadowBlur = 12;
    c.beginPath();
    c.arc(...dot, 3.6, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}
const node = (name, type, step, sub = '') => ({ name, type, step, sub });
function localNodes(stage, wifi, gpus) {
  if (stage === 0)
    return [
      node('鍵盤', 'keyboard', 0, 'Enter'),
      node('USB 主控器', 'chip', 0, '晶片組'),
      node('CPU', 'chip', 0, '按鍵事件'),
      node('主記憶體', 'ram', 1, '提示文字'),
    ];
  if (stage <= 1)
    return [
      node('USB 主控器', 'chip', 0, '晶片組'),
      node('CPU', 'chip', 1, '根複合體'),
      node('主記憶體', 'ram', 1, 'DDR'),
      node('PCIe 網卡', 'chip', 1, 'DMA'),
    ];
  if (stage === 2)
    return wifi
      ? [
          node('PCIe 網卡', 'chip', 2),
          node('射頻前端', 'chip', 2),
          node('天線', 'radio', 2),
          node('基地台', 'router', 2),
        ]
      : [
          node('MAC / PHY', 'chip', 2),
          node('隔離變壓器', 'chip', 2),
          node('RJ45', 'fiber', 2),
          node('家中路由器', 'router', 2),
        ];
  if (stage === 3)
    return [
      node('家用路由器', 'router', 3),
      node('光纖終端', 'chip', 3, 'ONT'),
      node('電信接取端', 'fiber', 3, 'OLT'),
      node('骨幹路由器', 'router', 3),
      node('機房入口', 'rack', 4),
    ];
  if (stage === 4)
    return [
      node('伺服器網卡', 'chip', 4),
      node('主機記憶體', 'ram', 4),
      node('服務端點', 'rack', 4, 'TLS / 分詞'),
      node('推論佇列', 'rack', 4),
    ];
  if (stage === 5)
    return gpus === 2
      ? [
          node('HBM 0', 'ram', 5, '分塊 0'),
          node('GPU 0', 'chip', 5, '本地乘加'),
          node('GPU 1', 'chip', 5, '本地乘加'),
          node('HBM 1', 'ram', 5, '分塊 1'),
        ]
      : [
          node('HBM', 'ram', 5),
          node('片上儲存', 'chip', 5),
          node('運算單元', 'chip', 5),
          node('結果寫回', 'ram', 5),
        ];
  if (stage === 6)
    return [
      node('最後隱藏向量', 'ram', 6),
      node('輸出投影', 'chip', 6),
      node('候選分數', 'rack', 6),
      node('首個 token', 'chip', 6),
    ];
  return [
    node('瀏覽器', 'pc', 8),
    node('網卡 / RAM', 'chip', 7),
    node('家中路由器', 'router', 7),
    node('電信網路', 'fiber', 7),
    node('資料中心', 'dc', 7),
  ];
}
export function drawScene(canvas, state) {
  const c = canvas.getContext('2d'),
    w = canvas.clientWidth,
    h = canvas.clientHeight;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const { stage, fraction: f, focus, route, started } = state,
    wifi = route === 'wifi';
  const nodes = focus
    ? localNodes(stage, wifi, state.gpus)
    : [
        node('家用電腦', 'pc', 1, 'HOST'),
        node('家中路由器', 'router', 2, wifi ? 'WI-FI' : 'ETHERNET'),
        node('電信骨幹', 'fiber', 3, 'OPTICAL'),
        node('資料中心', 'dc', 5, 'GPU CLUSTER'),
      ];
  const n = nodes.length,
    compact = w < 560;
  const positions = nodes.map((_, i) => {
    if (compact) {
      const cols = Math.ceil(n / 2),
        row = Math.floor(i / cols),
        j = row ? cols - 1 - (i % cols) : i;
      return [(w * (j + 0.5)) / cols, h * (row ? (focus && stage === 1 ? 0.63 : 0.72) : 0.32)];
    }
    return [(w * (i + 0.55)) / (n + 0.1), h * 0.52 + (i % 2 ? -0.065 : 0.065) * h];
  });
  // A quiet PCB lattice provides spatial reference while moving between scales.
  for (let x = -h * 2; x < w + h; x += 36) {
    line(
      c,
      [
        [x, h],
        [x + 2 * h, 0],
      ],
      '#152e30',
      0.65,
    );
    line(
      c,
      [
        [x, 0],
        [x + 2 * h, h],
      ],
      '#13292d',
      0.65,
    );
  }
  if (focus && stage <= 1) {
    const margin = 12,
      top = compact ? 18 : h * 0.2,
      base = h - 15;
    polygon(
      c,
      [
        [margin + 14, top],
        [w - margin - 12, top],
        [w - margin, top + 13],
        [w - margin, base - 10],
        [w - margin - 12, base],
        [margin, base],
        [margin, top + 15],
      ],
      '#102725',
      '#38605a',
    );
    // Ground vias and parallel copper runs around the board outline.
    for (let i = 0; i < 5; i++) {
      const inset = 7 + i * 3;
      line(
        c,
        [
          [margin + inset, top + 26],
          [margin + inset, base - 18 - inset],
          [margin + 14 + inset, base - 6 - inset],
          [w * 0.28, base - 6 - inset],
        ],
        '#24433e',
        1,
      );
    }
    for (const x of [margin + 16, w - margin - 16])
      for (const y of [top + 14, base - 14]) {
        c.strokeStyle = '#5e8272';
        c.beginPath();
        c.arc(x, y, 4, 0, Math.PI * 2);
        c.stroke();
      }
  }
  let edge = -1,
    localF = f,
    lit = 0;
  const reverse = stage >= 7;
  if (focus) {
    const cycles = n - 1,
      offset = Math.min(cycles - 0.00001, f * cycles);
    edge = Math.floor(offset);
    localF = offset % 1;
    if (reverse) edge = n - 2 - edge;
    lit = edge + (reverse ? 0 : 1);
  } else if (stage === 2) {
    edge = 0;
    lit = 1;
  } else if (stage === 3) {
    edge = f < 0.5 ? 1 : 2;
    lit = edge + 1;
    localF = (f * 2) % 1;
  } else if (stage === 7) {
    const offset = Math.min(2.9999, f * 3);
    edge = 2 - Math.floor(offset);
    lit = edge;
    localF = offset % 1;
  } else {
    lit = stage < 2 || stage === 8 ? 0 : 3;
  }
  const edges = positions.slice(1).map((_, i) => [i, i + 1]);
  // Show DMA data returning via the CPU root complex to the PCIe NIC.
  if (focus && stage === 1) {
    edges.splice(0, edges.length, [0, 1], [1, 2], [1, 3]);
    edge = f < 0.67 ? 1 : 2;
    localF = f < 0.4 ? f / 0.4 : f < 0.67 ? (f - 0.4) / 0.27 : (f - 0.67) / 0.33;
    lit = f < 0.4 ? 2 : f < 0.67 ? 1 : 3;
  }
  let activeEdges = null;
  if (focus && stage === 0) {
    edge = f < 0.45 ? 0 : f < 0.85 ? 1 : -1;
    lit = f < 0.45 ? 0 : f < 0.85 ? 1 : 2;
    localF = f < 0.45 ? f / 0.45 : (f - 0.45) / 0.4;
  }
  if (focus && stage === 4) {
    const arrival = Math.min(0.999, (f * 18) / 2);
    edge = f < 2 / 18 ? Math.floor(arrival * 3) : -1;
    localF = (arrival * 3) % 1;
    lit = f < 2 / 18 ? edge + 1 : 3;
  }
  if (focus && stage === 5 && state.gpus === 2) {
    const loading = f < 0.25,
      exchanging = f >= 0.67 && f < 0.91;
    activeEdges = loading || f >= 0.91 ? [0, 2] : exchanging ? [1] : [];
    lit = loading ? 0 : 1;
    localF = loading ? f / 0.25 : exchanging ? (f - 0.67) / 0.24 : (f - 0.91) / 0.09;
  }
  if (stage === 8) {
    const p = state.returnProgress;
    if (p === null) {
      edge = -1;
      lit = 0;
    } else {
      const hops = positions.length - 1,
        offset = Math.min(hops - 0.00001, p * hops);
      edge = hops - 1 - Math.floor(offset);
      localF = offset % 1;
      lit = edge;
    }
  }
  for (const [i, [a, b]] of edges.entries()) {
    const from = [positions[a][0], positions[a][1] + 12],
      to = [positions[b][0], positions[b][1] + 12];
    let rev = reverse || (focus && stage === 1 && i === 1 && f >= 0.4 && f < 0.67);
    if (activeEdges) rev = (i === 2 && f < 0.25) || (i === 0 && f >= 0.91);
    trace(c, from, to, false, rev, 0, reverse);
    if ((activeEdges ? activeEdges.includes(i) : i === edge) && started) {
      trace(c, from, to, true, rev, localF, reverse);
      if (activeEdges && i === 1)
        trace(c, [from[0], from[1] - 7], [to[0], to[1] - 7], true, true, localF, false);
    }
  }
  if (focus && stage === 3) {
    const a = [positions[1][0], positions[1][1] + 12],
      b = [positions[2][0], positions[2][1] + 12];
    const mid = (a[0] + b[0]) / 2;
    for (const dy of [-4, 4])
      line(
        c,
        [
          [a[0], a[1] + dy],
          [mid, a[1] + dy],
          [mid, b[1] + dy],
          [b[0], b[1] + dy],
        ],
        '#3d7071',
        1,
      );
  }
  const hits = [];
  nodes.forEach((item, i) => {
    const [x, y] = positions[i],
      active = i === lit || (activeEdges && i === 2 && f >= 0.25);
    const color = reverse ? amber : aqua;
    c.save();
    c.translate(x, y + 9);
    c.scale(1, 0.33);
    const r = compact ? 39 : 52,
      glow = c.createRadialGradient(0, 0, 3, 0, 0, r);
    glow.addColorStop(0, active ? '#27615c' : '#183233');
    glow.addColorStop(1, '#12242600');
    c.fillStyle = glow;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();
    const scale = compact ? 0.76 : Math.min(1.47, w / (n * 120));
    device(c, item.type, x, y, scale);
    const captionY = y + (compact ? 32 : 44);
    label(c, item.name, x, captionY, active ? color : pale, compact ? 12 : 15);
    if (item.sub) label(c, item.sub, x, captionY + 16, muted, compact ? 9 : 10);
    hits.push({ x, y, width: Math.min(96, w / Math.ceil(n / 2)), step: item.step });
  });
  if (focus && stage === 2 && wifi) {
    const [a, b] = positions.slice(-2);
    const p = pointAt(a, b, 0.48);
    c.save();
    c.strokeStyle = aqua;
    c.lineWidth = 1.4;
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.arc(p[0], p[1] - 9, 5 + j * 4 + 2 * f, angle - 0.6, angle + 0.6);
      c.stroke();
    }
    c.restore();
  }
  if (focus && stage === 1) {
    const y = h - 24,
      a = w * 0.2,
      b = a + (w * 0.6 * state.probe) / 15;
    line(
      c,
      [
        [a, y - 2],
        [w * 0.8, y - 2],
      ],
      aqua,
      1.4,
    );
    line(
      c,
      [
        [a, y + 2],
        [w * 0.8, y + 2],
      ],
      '#93aaa9',
      1.2,
    );
    for (const [name, x] of [
      ['A', a],
      ['B', b],
    ]) {
      c.fillStyle = name === 'A' ? aqua : '#adc3ff';
      c.beginPath();
      c.arc(x, y, 4, 0, Math.PI * 2);
      c.fill();
      label(c, name, x, y - 7, c.fillStyle, 11);
    }
    hits.unshift({ x: w * 0.5, y: y + 8, width: w * 0.65, step: 1, probeLine: true });
  }
  return hits;
}
