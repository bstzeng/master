// Geometry is authored in each chamber's own teaching scale, facing negative Z.
// Batch repeated components so densely populated boards also run on mobile GPUs.
import * as T from '../nanosheet/vendor/three/three.module.min.js';

export const C = {
  board: 0x18483e,
  board2: 0x246052,
  substrate: 0x263238,
  chip: 0x242c33,
  iron: 0x566875,
  silver: 0xa4b6bb,
  copper: 0xb57a46,
  gold: 0xe4b76a,
  ink: 0xb9cebc,
  ceramic: 0x97836f,
  blue: 0x365778,
  cyan: 0x38f1d3,
  amber: 0xffb962,
  oxide: 0x89b8cc,
  pwell: 0xbc716c,
  nwell: 0x527ba6,
};
const geo = {
  box: new T.BoxGeometry(),
  round: new T.CylinderGeometry(1, 1, 1, 20),
  ring: new T.TorusGeometry(1, 0.08, 7, 32),
  sphere: new T.SphereGeometry(1, 12, 8),
};
const matrix = new T.Object3D();
export class Parts {
  constructor() {
    this.group = new T.Group();
    this.batches = new Map();
  }
  part(shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, lit = false) {
    const key = shape + '/' + color + '/' + lit;
    if (!this.batches.has(key)) this.batches.set(key, { shape, color, lit, instances: [] });
    matrix.position.set(x, y, z);
    matrix.scale.set(sx, sy, sz);
    matrix.rotation.set(rx, ry, rz);
    matrix.updateMatrix();
    this.batches.get(key).instances.push(matrix.matrix.clone());
  }
  box(color, x, y, z, w, h, d, lit = false) {
    this.part('box', color, x, y, z, w, h, d, 0, 0, 0, lit);
  }
  cyl(color, x, y, z, r, h) {
    this.part('round', color, x, y, z, r, h, r);
  }
  ring(color, x, y, z, r, flat = false) {
    this.part('ring', color, x, y, z, r, r, r, flat ? Math.PI / 2 : 0);
  }
  rod(color, a, b, r, lit = false) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      delta = end.clone().sub(start);
    if (!delta.lengthSq()) return;
    const length = delta.length(),
      q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
    const angles = new T.Euler().setFromQuaternion(q);
    this.part(
      'round',
      color,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      length,
      r,
      angles.x,
      angles.y,
      angles.z,
      lit,
    );
  }
  path(color, points, r, lit = false) {
    for (let i = 1; i < points.length; i++) this.rod(color, points[i - 1], points[i], r, lit);
  }
  print(text, x, y, z, width, vertical = false, color = '#c6d5cb') {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 80;
    const ctx = cv.getContext('2d');
    ctx.font = 'bold 48px monospace';
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(text, 256, 40, 500);
    const texture = new T.CanvasTexture(cv);
    texture.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(width, (width * 80) / 512),
      new T.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    mesh.position.set(x, y, z);
    if (!vertical) mesh.rotation.x = -Math.PI / 2;
    this.group.add(mesh);
  }
  finish() {
    for (const { shape, color, lit, instances } of this.batches.values()) {
      const material = lit
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({
            color,
            metalness: [C.copper, C.gold, C.iron, C.silver].includes(color) ? 0.54 : 0.17,
            roughness: 0.44,
          });
      const m = new T.InstancedMesh(geo[shape], material, instances.length);
      instances.forEach((mat, i) => m.setMatrixAt(i, mat));
      m.computeBoundingSphere();
      this.group.add(m);
    }
    this.batches.clear();
    return this.group;
  }
}
function seed(s) {
  let n = s;
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function packageIC(b, x, z, w = 3, d = 4) {
  b.box(C.chip, x, 0.49, z, w, 0.78, d);
  b.box(C.substrate, x, 0.9, z, w * 0.9, 0.07, d * 0.92);
  for (let j = 0; j < 8; j++)
    for (const s of [-1, 1]) {
      const pz = z + ((j - 3.5) * d) / 9;
      b.box(C.silver, x + s * (w * 0.5 + 0.27), 0.14, pz, 0.58, 0.18, 0.12);
    }
  b.cyl(C.ink, x - w * 0.34, 0.95, z + d * 0.34, 0.12, 0.015);
}
function capacitor(b, x, z, r = 0.7, h = 2.3) {
  b.cyl(C.iron, x, h / 2, z, r, h);
  b.cyl(C.silver, x, h + 0.02, z, r * 0.97, 0.09);
  b.box(C.chip, x, h + 0.08, z, r * 1.5, 0.02, 0.035);
  b.box(C.chip, x, h + 0.08, z, 0.035, 0.02, r * 1.4);
}
function pcb(b, L, s = 1, sectioned = false) {
  if (!sectioned) b.box(C.board, 0, -0.38, -L / 2, 52, 0.72, L);
  const r = seed(s);
  for (let i = 0; i < 54; i++) {
    const side = i % 2 ? 1 : -1,
      x = side * (5 + r() * 19),
      z = -2 - r() * (L - 5);
    const a = 1 + r() * 3,
      d = 2 + r() * 6;
    for (let j = 0; j < 3; j++)
      b.path(
        i % 4 === 0 ? C.copper : C.board2,
        [
          [x + j * 0.23, 0.025, z],
          [x + j * 0.23, 0.025, z - d],
          [x - side * a + j * 0.23, 0.025, z - d - a],
        ],
        0.047,
      );
    b.ring(C.gold, x, 0.06, z, 0.14, true);
    if (i % 4 === 0) packageIC(b, x, z, 1.4 + r() * 2, 1.6 + r() * 2);
    else if (i % 3 === 0) capacitor(b, x, z, 0.34 + r() * 0.45, 1 + r() * 1.8);
    else {
      b.box(C.ceramic, x, 0.25, z, 0.8, 0.42, 0.43);
      for (const end of [-1, 1]) b.box(C.silver, x + 0.4 * end, 0.24, z, 0.16, 0.41, 0.45);
    }
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      b.ring(C.copper, side * 20, 0.04, -4 - (i * (L - 8)) / 2, 1.06, true);
      b.cyl(C.chip, side * 20, 0.015, -4 - (i * (L - 8)) / 2, 0.81, 0.04);
    }
}
function fins(b, x, z, w = 5, d = 7) {
  b.box(C.iron, x, 0.45, z, w, 0.78, d);
  for (let i = 0; i < 11; i++) b.box(C.silver, x - w / 2 + (i * w) / 10, 2, z, 0.16, 3.2, d);
}
function plug(b, z, len, kind) {
  const w = kind === 'usb' ? 9 : 7,
    h = 5.7;
  b.box(C.iron, -w / 2, h / 2, z, 0.55, h, len);
  b.box(C.silver, w / 2, h / 2, z, 0.45, h, len);
  b.box(C.iron, 0, 0.18, z, w, 0.33, len);
  b.box(C.silver, 0, h, z, w, 0.33, len);
  b.box(kind === 'usb' ? C.blue : C.chip, 0, 0.66, z, w - 0.55, 0.86, len - 0.3);
  for (let i = 0; i < (kind === 'usb' ? 4 : 8); i++) {
    const x = w * ((i + 0.5) / (kind === 'usb' ? 4 : 8) - 0.5);
    b.box(C.gold, x, 1.12, z, 0.32, 0.08, len - 0.55);
  }
}
function usb(b, L) {
  pcb(b, L, 16);
  plug(b, -16, 13, 'usb');
  for (let i = 0; i < 5; i++) {
    capacitor(b, -7.1, -6 - i * 6, 0.92, 3.3);
    packageIC(b, 7.4, -4 - i * 7, 3.4, 4);
  }
  fins(b, -10, -33, 6, 9);
  b.print('USB 2.0   D+ / D-', 0, 0.035, -4, 8);
  b.print('XHCI', 7.4, 0.96, -11, 3.1);
}
function board(b, L) {
  pcb(b, L, 21, true);
  // Section the board between two plated vias so the internal traces remain visible from within.
  for (const side of [-1, 1]) {
    b.box(C.board, side * 14.5, -0.36, -L / 2, 23, 0.72, L);
    for (let i = 0; i < 4; i++) {
      b.box(0x524434, side * 14.5, -0.89 - i * 0.65, -L / 2, 23, 0.56, L);
      b.box(C.copper, side * 14.5, -0.59 - i * 0.65, -L / 2, 23, 0.05, L);
    }
  }
  for (const z of [-13, -23]) {
    for (let j = 0; j < 5; j++) b.ring(C.copper, 0, -0.3 - j * 0.44, z, 2.8, true);
  }
  b.box(C.board2, 0, -3.19, -L / 2, 6, 0.25, L);
  for (const side of [-1, 1])
    b.rod(C.copper, [side * 0.75, -2.69, -13], [side * 0.75, -2.69, -23], 0.09);
  for (const [z, d] of [
    [-4, 8],
    [-(L + 27) / 2, L - 27],
  ])
    b.box(C.board, 0, -0.38, z, 6, 0.72, d);
  b.print('VIA  /  L3', 3.8, 0.05, -10, 4.4);
  fins(b, 10, -13, 8, 11);
  for (let i = 0; i < 3; i++) {
    const x = -10 - i * 1.75;
    b.box(C.chip, x, 0.54, -15, 0.9, 1.05, 19);
    b.box(C.board2, x, 2.14, -15, 0.33, 3.3, 17);
    for (let j = 0; j < 7; j++) {
      b.box(C.chip, x + 0.26, 2.3, -22 + j * 2.25, 0.32, 1.85, 1.45);
      b.box(C.gold, x + 0.3, 0.82, -22 + j * 2.25, 0.26, 0.35, 0.94);
    }
  }
  // The package is sectioned through the center to reveal its substrate and silicon die.
  for (const s of [-1, 1]) {
    b.box(C.iron, s * 6.1, 0.72, -34, 5.5, 1.4, 13);
    b.box(C.board2, s * 5.8, 1.62, -34, 5.0, 0.42, 11.8);
    b.box(C.silver, s * 5.85, 3.56, -34, 5.2, 0.52, 11.9);
    b.box(C.blue, s * 4.8, 2.25, -34, 3.25, 0.73, 8.1);
    for (let j = 0; j < 15; j++) b.box(C.gold, s * 3.44, 0.67, -39 + j * 0.72, 0.14, 0.16, 0.32);
  }
  b.print('CPU  /  PACKAGE', 0, 0.05, -25, 11);
  b.print('DIMM A1', -6.8, 0.05, -12, 5);
}
function core(b, L) {
  b.box(0x263548, 0, -0.36, -L / 2, 42, 0.7, L);
  for (let j = 0; j < 5; j++)
    for (const s of [-1, 1]) {
      const x = s * (j % 2 ? 9 : 7.7),
        z = -5 - j * 9;
      b.box(j % 2 ? C.blue : C.substrate, x, 0.77, z, 6.6, 1.52, 6.7);
      for (let k = 0; k < 8; k++)
        for (let m = 0; m < 4; m++)
          b.box(
            j % 2 ? C.copper : C.silver,
            x - 2.7 + k * 0.76,
            1.59,
            z - 2.5 + m * 1.5,
            0.52,
            0.085,
            1.04,
          );
      for (let i = 0; i < 6; i++)
        b.path(
          C.copper,
          [
            [s * 1.55, 0.1 + i * 0.08, z + i * 0.31],
            [s * 3.1, 0.1 + i * 0.08, z + i * 0.31],
            [s * 4.9, 0.1 + i * 0.08, z + i * 0.31 - 1.8],
          ],
          0.085,
        );
    }
  // Upper metal layers, via stacks and the two sides of the datapath are cut open along the flight path.
  for (let layer = 0; layer < 3; layer++) {
    const y = 3.9 + layer * 1.22;
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const x = side * (10 + j * 1.25);
        b.rod(C.copper, [x, y, -2], [x, y, -L + 2], 0.13);
        for (const z of [-8, -21, -35]) b.rod(C.gold, [x, y - 1.2, z], [x, y, z], 0.19);
      }
    }
  }
  for (const z of [-8, -32]) {
    for (let j = 0; j < 5; j++)
      b.rod(C.copper, [-13, 6.58, z + j * 0.44], [13, 6.58, z + j * 0.44], 0.13);
  }
  // Decoder cells fan out on one side. Repeating word lines cross the register array opposite.
  for (let j = 0; j < 12; j++) {
    const z = -12 - j * 0.9;
    b.path(
      C.gold,
      [
        [-4.5, 1.73, z],
        [-6.4, 1.73, z],
        [-8 - j * 0.12, 1.73, z - 1.6],
      ],
      0.068,
    );
    for (let k = 0; k < 6; k++) b.box(0x46677d, 5.1 + k * 0.76, 1.87, z, 0.45, 0.49, 0.52);
  }
  b.print('DECODER', -5.5, 2.46, -12, 3.1, true);
  b.print('REG FILE', 5.5, 2.46, -12, 3.3, true);
  for (const [z, name] of [
    [-4, 'FETCH'],
    [-14, 'DECODE'],
    [-26, 'AGU'],
    [-40, 'L1 CACHE'],
  ])
    b.print(name, 0, 0.03, z, 4.8);
}
function memory(b, L) {
  pcb(b, L, 33);
  for (let j = 0; j < 4; j++) {
    packageIC(b, -5.1, -6 - j * 9, 4.5, 7);
    packageIC(b, 6, -6 - j * 9, 5, 7);
  }
  b.print('DDR  /  DMA', 0, 0.05, -12, 5.8);
}
function ethernet(b, L) {
  pcb(b, L, 12);
  packageIC(b, -5, -7, 3.7, 4.4);
  b.print('PHY', -5, 0.96, -7, 3.0);
  for (const s of [-1, 1]) {
    b.box(C.chip, s * 4.0, 1.5, -17, 2.6, 3.1, 5.5);
    for (let k = 0; k < 12; k++) {
      b.part('ring', C.copper, s * 4.0, 1.6, -19 + k * 0.34, 1.5, 1.55, 1.5);
    }
  }
  plug(b, -29, 9, 'rj45');
  for (let i = 0; i < 4; i++) {
    const pts = Array.from({ length: 37 }, (_, j) => {
      const a = j * 0.36 + i * Math.PI * 0.5;
      return [3 * Math.sin(a), 3 + 2.5 * Math.cos(a), -33 - j * 0.44];
    });
    b.path([C.blue, C.copper, C.board2, C.ceramic][i], pts, 0.24);
  }
}
function antenna(b, L) {
  pcb(b, L, 9);
  for (const s of [-1, 1]) {
    b.box(C.iron, s * 7, 0.6, -10, 5, 1.1, 8);
    b.rod(C.silver, [s * 7, 1, -10], [s * 6, 9, -11], 0.28);
    for (let j = 0; j < 6; j++)
      b.rod(C.copper, [s * 6, 2 + j, -11], [s * (6 + 1.9 - j * 0.16), 2 + j, -11], 0.11);
  }
  for (let j = 0; j < 6; j++) b.ring(C.blue, 0, 3.2, -17 - j * 4.1, 3 + j * 0.24);
  b.print('RF  /  ANT', 0, 0.04, -4, 6);
}
function router(b, L) {
  pcb(b, L, 47);
  for (let j = 0; j < 4; j++) {
    if (j === 0 || j === 3) plug(b, -5 - j * 9, 3.5, 'rj45');
    fins(b, 9, -7 - j * 9, 3.8, 6);
    packageIC(b, -8, -5 - j * 9);
  }
  for (const side of [-1, 1]) {
    b.box(C.blue, side * 4.4, 0.64, -19, 4.8, 1.24, 10);
    for (let i = 0; i < 9; i++) b.box(C.silver, side * 4.4, 1.3, -23 + i, 3.9, 0.08, 0.52);
  }
  b.print('FORWARDING TABLE', 0, 3.9, -19, 5.4, true);
  b.print('ROUTE  /  FIB', -8, 0.95, -14, 3.5);
}
function fiber(b, L) {
  // Ferrule and exposed core/cladding. Ring spacing is diagrammatic.
  for (const z of [-4, -L + 4])
    for (let i = 0; i < 6; i++) b.ring(i % 2 ? C.iron : C.silver, 0, 2.4, z + i * 0.43, 3.05);
  for (let i = 0; i < 15; i++)
    b.ring(i % 5 === 0 ? C.blue : 0x386d7d, 0, 2.4, -5 - (i * (L - 10)) / 14, 3.65);
  for (let i = 0; i < 16; i++) {
    const a = (i * 2 * Math.PI) / 16;
    const x = 3.68 * Math.cos(a),
      y = 2.4 + 3.68 * Math.sin(a);
    b.rod(0x265366, [x, y, -5], [x, y, -L + 5], 0.052);
  }
  for (let i = 0; i < 8; i++) {
    const x = 7 * Math.cos(i * 0.785),
      y = 2 + 7 * Math.sin(i * 0.785);
    b.rod(C.blue, [x, y, 0], [x, y, -L], 0.38);
  }
}
function racks(b, L) {
  b.box(C.iron, 0, -0.4, -L / 2, 38, 0.65, L);
  for (let z = -3; z > -L; z -= 3) {
    b.box(C.substrate, 0, -0.03, z, 6, 0.05, 0.05);
    for (const s of [-1, 1]) {
      const x = s * 5.8;
      b.box(C.chip, x, 3.7, z, 3.7, 7.4, 2.7);
      b.box(C.iron, x, 7.45, z, 3.8, 0.13, 2.75);
      for (let j = 0; j < 10; j++) {
        b.box(C.iron, s * 3.92, 0.52 + j * 0.65, z, 0.11, 0.45, 2.35);
        b.box(j % 4 ? C.cyan : C.amber, s * 3.84, 0.5 + j * 0.65, z + 0.76, 0.04, 0.08, 0.17, true);
        for (let k = 0; k < 4; k++)
          b.box(C.chip, s * 3.84, 0.5 + j * 0.65, z - 0.72 + k * 0.27, 0.04, 0.22, 0.09);
      }
    }
  }
  for (let i = 0; i < Math.ceil(L / 8); i++) {
    b.box(C.silver, 0, 9, -4 - i * 8, 12, 0.18, 0.65);
    b.box(0xd3e4db, 0, 8.85, -4 - i * 8, 4, 0.1, 0.32, true);
  }
}
function gpu(b, L) {
  pcb(b, L, 53);
  for (const side of [-1, 1]) {
    b.box(C.board2, side * 7, 0.4, -L / 2, 8, 0.65, 26);
    b.box(C.blue, side * 6, 1.1, -L / 2, 4.2, 0.78, 8);
    for (let i = 0; i < 6; i++) {
      b.box(C.silver, side * 6, 1.55, -L / 2 - 3.3 + i * 1.32, 3.6, 0.07, 0.85);
    }
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 5; k++)
        b.box(
          k === 4 ? C.iron : C.chip,
          side * 9,
          0.89 + k * 0.24,
          -L / 2 - 8 + j * 5.2,
          2.8,
          0.2,
          3.1,
        );
    b.print('GPU ' + (side < 0 ? '0' : '1'), side * 6, 1.63, -L / 2, 3.4);
  }
  for (let i = 0; i < 12; i++)
    b.rod(C.copper, [-6, 0.13, -8 - i * 0.36], [6, 0.13, -8 - i * 0.36], 0.078);
}
function logits(b, L) {
  gpu(b, L);
  for (const [i, score] of [3.2, 1.6, 0.9].entries()) {
    const x = 5 + i * 2.2;
    b.box(i === 0 ? C.amber : C.blue, x, score / 2, -31, 1.4, score, 1.3, i === 0);
    b.print(score.toFixed(1), x, score + 0.55, -31, 1.65, true);
  }
}
function logic(b, L) {
  b.box(C.substrate, 0, -0.26, -L / 2, 34, 0.5, L);
  for (const [x, word, z] of [
    [-5, 'XOR', -12],
    [5, 'AND', -12],
    [-6, 'SUM', -28],
    [6, 'CARRY', -28],
  ]) {
    b.box(C.blue, x, 0.5, z, 5, 0.96, 5.4);
    b.print(word, x, 1.01, z, 4.1);
    for (let i = 0; i < 6; i++) {
      b.rod(C.gold, [x - 2.2 + i * 0.8, 0.27, z + 2.7], [x - 2.2 + i * 0.8, 0.27, z + 4.1], 0.09);
    }
  }
  b.path(
    C.copper,
    [
      [-6, 0.16, -30],
      [-6, 0.16, -36],
      [0, 0.16, -42],
    ],
    0.16,
  );
  b.path(
    C.copper,
    [
      [6, 0.16, -30],
      [6, 0.16, -36],
      [0, 0.16, -42],
    ],
    0.16,
  );
}
function transistor(b, L) {
  b.box(0x36526b, 0, -1.32, -L / 2, 28, 2.1, L);
  for (const [x, well, diff, tag] of [
    [-5, C.nwell, C.pwell, 'PMOS'],
    [5, C.pwell, C.nwell, 'NMOS'],
  ]) {
    b.box(well, x, -0.18, -18, 8, 0.69, 14);
    for (const dz of [-3.6, 3.6]) {
      b.box(diff, x, 0.28, -18 + dz, 5, 0.65, 2.4);
      b.box(C.silver, x, 0.96, -18 + dz, 1.7, 0.83, 1.65);
    }
    b.box(C.oxide, x, 0.39, -18, 5, 0.2, 4.3);
    b.box(C.gold, x, 0.76, -18, 5, 0.53, 3.4);
    b.print(tag, x, 1.05, -18, 3.8);
    b.print(x < 0 ? 'N WELL' : 'P WELL', x, 0.18, -11.7, 4);
  }
  b.path(
    C.copper,
    [
      [-10, 1.9, -13],
      [-5, 1.9, -13],
      [-5, 1.35, -14.4],
    ],
    0.2,
  );
  b.path(
    C.copper,
    [
      [10, 1.9, -13],
      [5, 1.9, -13],
      [5, 1.35, -14.4],
    ],
    0.2,
  );
  b.path(
    C.silver,
    [
      [-5, 1.37, -21.6],
      [-5, 1.7, -25],
      [5, 1.7, -25],
      [5, 1.37, -21.6],
    ],
    0.18,
  );
  b.rod(C.gold, [-5, 1, -18], [5, 1, -18], 0.14);
  for (let i = 0; i < 2; i++) b.box(C.silver, 0, 0.55 + i * 0.65, -30, 4, 0.18, 3.5);
  for (const [x, tag] of [
    [-5, 'PMOS'],
    [5, 'NMOS'],
  ]) {
    b.print(tag, x, 2.55, -18, 4.2, true);
    b.print(x < 0 ? 'VDD' : 'GND', x * 1.75, 2.45, -13, 2.9, true);
  }
  b.print('OUT', 0, 2.18, -30, 2.4, true);
  b.print('VDD', -9, 0.05, -9, 3.2);
  b.print('GND', 9, 0.05, -9, 3.2);
  b.print('OUT', 0, 0.04, -33, 3.2);
}
function pixels(b, L) {
  memory(b, L);
  for (let x = -14; x <= 14; x++)
    for (let y = 0; y < 11; y++)
      for (let k = 0; k < 3; k++)
        b.box(
          [0x8a3941, 0x559976, 0x446a99][k],
          x * 0.65 + k * 0.16,
          y * 0.54 + 0.35,
          -L + 1,
          0.12,
          0.38,
          0.08,
          true,
        );
}
export const chambers = {
  usb,
  board,
  core,
  memory,
  ethernet,
  antenna,
  router,
  fiber,
  racks,
  gpu,
  logits,
  logic,
  transistor,
  pixels,
};
