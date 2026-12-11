// A small orthographic 3D renderer. All lesson geometry uses world coordinates.
export const C = {
  tissue: '#d97b79',
  light: '#f7af9e',
  dark: '#9a4960',
  red: '#dc536b',
  vein: '#678ac0',
  teal: '#54b3a7',
  mint: '#9ddccb',
  gold: '#f4c967',
  bone: '#f5dfce',
  violet: '#9384bf',
  ink: '#34324b',
};
const TAU = Math.PI * 2;
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export function along(points, t) {
  const f = Math.max(0, Math.min(0.999999, t)) * (points.length - 1),
    i = Math.floor(f);
  const a = points[Math.max(0, i - 1)],
    b = points[i],
    c = points[i + 1],
    d = points[Math.min(i + 2, points.length - 1)],
    u = f - i;
  return b.map(
    (v, j) =>
      0.5 *
      (2 * v +
        (-a[j] + c[j]) * u +
        (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * u * u +
        (-a[j] + 3 * v - 3 * c[j] + d[j]) * u * u * u),
  );
}
const palette = new Map();
function paint(hex, light) {
  const key = Math.round(Math.min(1.25, Math.max(0.48, light)) * 28);
  if (!palette.has(hex)) palette.set(hex, new Map());
  const shades = palette.get(hex);
  if (!shades.has(key)) {
    const rgb = [1, 3, 5].map((i) =>
      Math.min(255, Math.round((parseInt(hex.slice(i, i + 2), 16) * key) / 28)),
    );
    shades.set(key, 'rgb(' + rgb.join(',') + ')');
  }
  return shades.get(key);
}
export class View {
  constructor(canvas, yaw = -0.22, pitch = 0.09) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.yaw = yaw;
    this.pitch = pitch;
    this.zoom = 1;
    this.labels = true;
  }
  begin() {
    const { canvas, ctx } = this,
      w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    this.w = w;
    this.h = h;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.s = Math.min(w / 6.9, h / 4.7) * this.zoom;
    this.cy = Math.cos(this.yaw);
    this.sy = Math.sin(this.yaw);
    this.cp = Math.cos(this.pitch);
    this.sp = Math.sin(this.pitch);
    this.items = [];
    this.notes = [];
  }
  project([x, y, z]) {
    const side = x * this.cy + z * this.sy,
      depth = -x * this.sy + z * this.cy;
    return [
      this.w / 2 + this.s * side,
      this.h / 2 - this.s * (y * this.cp - depth * this.sp),
      depth * this.cp + y * this.sp,
    ];
  }
  face(points, color) {
    const p = points.map((v) => this.project(v)),
      a = p[0],
      b = p[1],
      c = p[2],
      s = this.s;
    const u = [(b[0] - a[0]) / s, (a[1] - b[1]) / s, b[2] - a[2]],
      v = [(c[0] - a[0]) / s, (a[1] - c[1]) / s, c[2] - a[2]];
    let nx = u[1] * v[2] - u[2] * v[1],
      ny = u[2] * v[0] - u[0] * v[2],
      nz = u[0] * v[1] - u[1] * v[0];
    if (nz < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const light =
      0.78 + ((-nx * 0.35 + ny * 0.62 + nz * 0.4) / (Math.hypot(nx, ny, nz) || 1)) * 0.44;
    this.items.push({
      p,
      color: paint(color, light),
      z: p.reduce((sum, v) => sum + v[2], 0) / p.length,
    });
  }
  surface(
    center,
    size,
    color,
    { cut = false, warp, lat = 12, lon = 24, start = -Math.PI, end = Math.PI } = {},
  ) {
    const rings = [];
    for (let i = 0; i <= lat; i++) {
      const b = -Math.PI / 2 + (Math.PI * i) / lat,
        ring = [];
      for (let j = 0; j <= lon; j++) {
        const a = start + ((end - start) * j) / lon;
        const base = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
        const v = warp ? warp(...base) : base;
        ring.push(v.map((e, k) => center[k] + e * size[k]));
      }
      rings.push(ring);
    }
    for (let i = 0; i < lat; i++)
      for (let j = 0; j < lon; j++) {
        if (cut && Math.sin(start + ((end - start) * (j + 0.5)) / lon) > 0.13) continue;
        const row = rings[i],
          next = rings[i + 1];
        this.face([row[j], row[j + 1], next[j + 1], next[j]], color);
      }
  }
  ball(x, y, z, r, color) {
    this.surface([x, y, z], [r, r, r], color, { lat: 5, lon: 9 });
  }
  line(a, b, r, color) {
    const p = this.project(a),
      q = this.project(b);
    this.items.push({ p: [p, q], z: (p[2] + q[2]) / 2, color, r: Math.max(0.65, r * this.s) });
  }
  tube(points, r, color, segments = 26) {
    const centers = Array.from({ length: segments + 1 }, (_, i) => along(points, i / segments));
    const normalize = (a) => {
      const length = Math.hypot(...a) || 1;
      return a.map((x) => x / length);
    };
    const cross = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    let normal = null,
      previous = null;
    for (let i = 0; i <= segments; i++) {
      const before = centers[Math.max(0, i - 1)],
        after = centers[Math.min(segments, i + 1)];
      const tangent = normalize(after.map((x, j) => x - before[j]));
      if (!normal) normal = Math.abs(tangent[2]) < 0.85 ? [0, 0, 1] : [0, 1, 0];
      const binormal = normalize(cross(tangent, normal));
      normal = normalize(cross(binormal, tangent));
      const ring = Array.from({ length: 8 }, (_, j) => {
        const a = (j * TAU) / 8;
        return centers[i].map(
          (x, k) => x + r * (normal[k] * Math.cos(a) + binormal[k] * Math.sin(a)),
        );
      });
      if (previous)
        for (let j = 0; j < 8; j++) {
          const next = (j + 1) % 8;
          this.face([previous[j], previous[next], ring[next], ring[j]], color);
        }
      if (i === 0 || i === segments) this.face(ring, color);
      previous = ring;
    }
  }
  flow(points, t, color = C.gold, count = 4, r = 0.075) {
    for (let i = 0; i < count; i++) {
      const p = along(points, (t + i / count) % 1);
      this.ball(...p, r, color);
    }
  }
  label(name, p) {
    if (this.labels) this.notes.push([name, this.project(p)]);
  }
  finish() {
    const ctx = this.ctx;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    this.items.sort((a, b) => a.z - b.z);
    for (const item of this.items) {
      const { p, color, r } = item;
      ctx.beginPath();
      ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
      if (r) {
        ctx.strokeStyle = color;
        ctx.lineWidth = r * 2;
        ctx.stroke();
      } else {
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.55;
        ctx.stroke();
      }
    }
    const bySide = [[], []],
      font = this.w < 400 ? 11 : 13;
    ctx.font = '600 ' + font + 'px system-ui,sans-serif';
    this.notes.forEach(([name, p]) => bySide[Number(p[0] >= this.w / 2)].push({ name, p }));
    bySide.forEach((side, right) => {
      side.sort((a, b) => a.p[1] - b.p[1]);
      let prev = 8;
      side.forEach(({ name, p }, i) => {
        const y = Math.min(
          this.h - 16 - (side.length - i - 1) * 24,
          Math.max(20, prev + 24, p[1] - 12),
        );
        prev = y;
        const width = ctx.measureText(name).width + 12,
          x = right ? this.w - width - 10 : 10,
          edge = right ? x : x + width;
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(edge, y);
        ctx.strokeStyle = '#9994a6';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#fff8ef';
        ctx.fillRect(x, y - 10, width, 21);
        ctx.fillStyle = '#423647';
        ctx.fillText(name, x + 6, y + 5);
        ctx.beginPath();
        ctx.arc(p[0], p[1], 2.1, 0, TAU);
        ctx.fill();
      });
    });
  }
}
