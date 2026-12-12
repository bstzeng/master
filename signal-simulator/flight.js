import * as T from '../nanosheet/vendor/three/three.module.min.js';
import { Parts, chambers, C } from './hardware.js';

const info = {
  usb: ['USB 接頭', '毫米', '沿接點間的差動線前進。鍵盤送出 Enter 報告，前方的控制器會接手。'],
  board: [
    'CPU 封裝剖面',
    '毫米 → 微米',
    '經過 DIMM 與散熱片，沿鍍銅通孔切入主機板內層，再從封裝剖面進入晶粒。',
  ],
  core: [
    'CPU 核心',
    '微米',
    '取指後進入解碼；也可改跟暫存器的運算元。兩條觀察路線都會抵達位址產生單元，再前往 L1 快取。',
  ],
  memory: [
    '記憶體與 PCIe',
    '毫米',
    '程式備妥加密緩衝區與描述元。網卡發起 DMA 讀取，資料沿根複合體與 PCIe 返回網路介面。',
  ],
  ethernet: [
    '乙太網路介面',
    '毫米',
    '穿過 PHY、隔離磁性元件與 RJ45 接點，沿雙絞線的差動訊號前往家中路由器。',
  ],
  antenna: [
    '無線網卡與天線',
    '毫米 → 公尺',
    '射頻前端驅動天線；視角隨輻射波前飛向基地台，接收天線再把電磁波轉成電訊號。',
  ],
  router: [
    '路由器轉送晶片',
    '公分 → 毫米',
    '入口還原訊框。轉送晶片依目的 IP 選出介面，出口重新封裝並發送；視角自動交給下一段訊號。',
  ],
  fiber: [
    '光纖接頭與纖芯',
    '毫米 → 微米',
    '穿過陶瓷插芯與包層剖面。ONT 的發射器把資料轉為光調變，光沿纖芯導引到 OLT。',
  ],
  racks: [
    '資料中心機房',
    '公尺',
    '沿機櫃冷通道抵達伺服器。網卡接收資料，服務端點解密分詞，請求等待推論排程。',
  ],
  gpu: [
    'GPU 封裝與 HBM',
    '毫米 → 晶粒',
    '兩側為堆疊記憶體與運算晶粒。追蹤資料分塊讀入、乘加及互連上的部分和交換。',
  ],
  logits: [
    'GPU 輸出層',
    '晶粒',
    '最後的隱藏向量通過輸出投影。候選分數就緒後，服務選出首個 token 並開始編碼回傳。',
  ],
  pixels: [
    '家用電腦顯示端',
    '毫米 → 子像素',
    '網卡將收到的資料寫入記憶體，瀏覽器解密並繪字。資料中心仍可同時產生後續 token。',
  ],
  logic: [
    '位元加法器',
    '邏輯閘',
    '這是低位元、進位輸入為 0 的半加器示例。兩個輸入送進 XOR 與 AND，選擇結果線或進位線跟隨。',
  ],
  transistor: [
    'CMOS 反相器剖面',
    '電晶體',
    '共用閘極控制 PMOS 與 NMOS。切換輸入，觀察哪條通道導通，以及輸出電容的充放電。',
  ],
};
export const sceneInfo = (key) => info[key];
const limits = {
  usb: 44,
  board: 48,
  core: 48,
  memory: 43,
  ethernet: 51,
  antenna: 45,
  router: 43,
  fiber: 48,
  racks: 48,
  gpu: 45,
  logits: 43,
  pixels: 43,
  logic: 44,
  transistor: 37,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function itinerary(route) {
  const link = route === 'wifi' ? 'antenna' : 'ethernet';
  return [
    ['usb'],
    ['board', 'core', 'memory'],
    [link],
    ['router', 'fiber', 'router'],
    ['racks'],
    ['gpu'],
    ['logits'],
    ['racks', 'router', 'fiber', 'router', link, 'memory'],
    ['pixels'],
  ];
}
export function travelPoint(route, stage, f, branch) {
  if (branch) return { key: branch.key, u: branch.progress, reverse: false };
  const leg = itinerary(route)[stage],
    n = Math.min(leg.length - 0.000001, Math.max(0, f) * leg.length),
    i = Math.floor(n);
  return { key: leg[i], u: n - i, reverse: stage === 7, i };
}
function points(key, lane) {
  const L = limits[key],
    entry = [0, 2.15, 0],
    exit = [0, 2.15, -L];
  if (key === 'usb')
    return [entry, [-0.6, 2.18, -7], [-0.9, 1.96, -17], [-0.8, 2.09, -24], [1.48, 2.62, -31], exit];
  if (key === 'board')
    return [
      entry,
      [0, 2.1, -9],
      [0, 0.5, -12],
      [0, -1.3, -14],
      [0.65, -1.45, -20],
      [0, -0.85, -22.8],
      [0, 1.3, -25],
      [0, 2.12, -30],
      [0, 2.15, -40],
      exit,
    ];
  if (key === 'core' || key === 'logic') {
    const x = lane * (key === 'core' ? 3.3 : 5);
    return [entry, [0, 2.15, -5], [x, 2.65, -14], [x, 2.35, -25], [x * 0.8, 2.28, -32], exit];
  }
  if (key === 'transistor')
    return [entry, [0, 4.6, -7], [-0.75, 4.4, -13], [0.72, 4.1, -20], [1.5, 3.7, -27], exit];
  if (key === 'fiber')
    return [entry, [0, 2.4, -6], [0.65, 2.8, -19], [-0.7, 2.14, -31], [0, 2.39, -40], exit];
  if (key === 'racks') return [entry, [0.9, 2.35, -9], [-0.8, 2.45, -22], [0.8, 2.3, -35], exit];
  if (key === 'gpu' || key === 'logits')
    return [entry, [-1, 3.3, -8], [-2.1, 3.6, -17], [0, 3.9, -24], [2.0, 3.2, -31], exit];
  if (key === 'antenna')
    return [entry, [0, 3, -10], [0.7, 4, -17], [0, 3.6, -28], [0, 3.1, -38], exit];
  if (key === 'pixels')
    return [entry, [1, 2.6, -8], [-1.1, 2.7, -20], [0, 3.0, -30], [0, 3, -L + 5]];
  return [entry, [0.68, 2.05, -9], [-0.45, 2.12, -19], [0.36, 2.31, -31], exit];
}
const geoTile = new T.BoxGeometry(0.6, 0.16, 0.7);
const curves = new Map();
function curve(key, lane) {
  const id = key + lane;
  if (!curves.has(id))
    curves.set(id, new T.CatmullRomCurve3(points(key, lane).map((p) => new T.Vector3(...p))));
  return curves.get(id);
}
function makeTracks(key, returning) {
  const group = new T.Group(),
    fork = key === 'core' || key === 'logic',
    color = returning || key === 'pixels' ? C.amber : C.cyan;
  const lanes = fork ? [-1, 1] : [0];
  for (const lane of lanes) {
    const path = curve(key, lane);
    const trackHeight = (p) =>
      key === 'board'
        ? p.y - 1.4
        : key === 'usb' && p.z < -9.4 && p.z > -22.6
          ? 1.15
          : key === 'router' || key === 'ethernet'
            ? 1.17
            : 0.1;
    const pts = path.getSpacedPoints(128).map((p) => new T.Vector3(p.x, trackHeight(p), p.z));
    const material = new T.MeshBasicMaterial({ color: fork && lane > 0 ? 0xffc57a : color });
    const geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, 0.087, 6, false);
    group.add(new T.Mesh(geometry, material));
    const glow = new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, 0.23, 6, false),
      new T.MeshBasicMaterial({
        color: material.color,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
    );
    group.add(glow);
    const arrowParts = new Parts();
    for (let n = 1; n < 10; n++) {
      const t = n / 10,
        p = path.getPointAt(t),
        sgn = returning ? -1 : 1;
      arrowParts.path(
        material.color.getHex(),
        [
          [p.x - 0.36, trackHeight(p) + 0.04, p.z + 0.55 * sgn],
          [p.x, trackHeight(p) + 0.04, p.z],
          [p.x + 0.36, trackHeight(p) + 0.04, p.z + 0.55 * sgn],
        ],
        0.035,
        true,
      );
    }
    group.add(arrowParts.finish());
  }
  return group;
}
const shellColor = {
  usb: 0x172a31,
  board: 0x172c29,
  core: 0x252d47,
  logic: 0x202b41,
  transistor: 0x293740,
  racks: 0x243341,
  fiber: 0x102a40,
};
export class Flight {
  constructor(canvas) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(68, 1, 0.075, 140);
    const hemi = new T.HemisphereLight(0xe1f5fa, 0x9a866d, 2.1);
    this.scene.add(hemi);
    const key = new T.DirectionalLight(0xffdfb8, 3.15);
    key.position.set(-15, 24, 6);
    this.scene.add(key);
    const rim = new T.DirectionalLight(0x62c5ff, 1.7);
    rim.position.set(12, 10, -19);
    this.scene.add(rim);
    this.headlamp = new T.PointLight(0xbbf4ed, 28, 25);
    this.scene.add(this.headlamp);
    this.active = new T.Group();
    this.scene.add(this.active);
    this.models = new Map();
    this.trackMap = new Map();
    this.lastLayout = '';
    this.pulse = new T.Mesh(
      new T.SphereGeometry(0.12, 12, 8),
      new T.MeshBasicMaterial({ color: C.cyan }),
    );
    this.scene.add(this.pulse);
    this.outputLamp = new T.Mesh(new T.SphereGeometry(0.48, 16, 12), new T.MeshBasicMaterial());
    this.scene.add(this.outputLamp);
    this.gateState = new T.Group();
    this.scene.add(this.gateState);
    this.gateState.add(
      ...[-5, 5].map((x) => {
        const m = new T.Mesh(
          new T.BoxGeometry(4.8, 0.12, 4.8),
          new T.MeshBasicMaterial({ color: C.cyan }),
        );
        m.position.set(x, 0.24, -18);
        return m;
      }),
    );
    this.logicPaths = new T.Group();
    this.scene.add(this.logicPaths);
    for (const x of [-5, 5]) {
      const rail = new T.Mesh(new T.BoxGeometry(0.36, 0.17, 15), new T.MeshBasicMaterial());
      rail.position.set(x, 1.11, -22);
      this.logicPaths.add(rail);
    }
    this.compute = new T.Group();
    this.scene.add(this.compute);
    for (let i = 0; i < 24; i++) {
      const unit = new T.Mesh(geoTile, new T.MeshBasicMaterial({ color: C.cyan }));
      this.compute.add(unit);
    }
    const display = document.createElement('canvas');
    display.width = 1024;
    display.height = 160;
    this.displayContext = display.getContext('2d');
    const map = new T.CanvasTexture(display);
    map.colorSpace = T.SRGBColorSpace;
    this.display = new T.Mesh(new T.PlaneGeometry(13, 2.03), new T.MeshBasicMaterial({ map }));
    this.display.position.set(0, 3, -limits.pixels + 1.1);
    this.scene.add(this.display);
    this.euler = new T.Euler(0, 0, 0, 'YXZ');
    this.lookAt = new T.Vector3();
  }
  model(key) {
    if (!this.models.has(key)) {
      const b = new Parts();
      chambers[key](b, limits[key]);
      this.models.set(key, b.finish());
    }
    return this.models.get(key);
  }
  tracks(key, rev) {
    const id = key + rev;
    if (!this.trackMap.has(id)) this.trackMap.set(id, makeTracks(key, rev));
    return this.trackMap.get(id);
  }
  render(canvas, state, loc) {
    const { key, u, reverse } = loc,
      { lane, yaw, pitch, charge, bit } = state;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (this.w !== w || this.h !== h) {
      this.w = w;
      this.h = h;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    // Stage neighbouring chambers along the same axis, including the return journey.
    const flat = itinerary(state.route).flat(),
      offset = itinerary(state.route).slice(0, state.stage).flat().length + (loc.i || 0);
    const next = state.branch ? null : flat[offset + 1];
    const nextRev =
      !state.branch &&
      (state.stage === 7 ? loc.i < itinerary(state.route)[7].length - 1 : state.stage === 6);
    const layout = [key, reverse, next, nextRev].join('/');
    if (layout !== this.lastLayout) {
      this.active.clear();
      this.active.add(this.model(key), this.tracks(key, reverse));
      if (next && next !== key) {
        const neighbour = new T.Group();
        neighbour.add(this.model(next), this.tracks(next, nextRev));
        // The exit plane of the current section meets the entry plane of the next one.
        const exitZ = reverse ? 0 : -limits[key],
          sign = reverse ? -1 : 1,
          nextSign = nextRev ? -1 : 1;
        const orientation = sign * nextSign;
        neighbour.rotation.y = orientation < 0 ? Math.PI : 0;
        neighbour.position.z = exitZ - (nextRev ? -limits[next] : 0) * orientation;
        this.active.add(neighbour);
      }
      this.lastLayout = layout;
      const bg = shellColor[key] || 0x192d32;
      this.scene.background = new T.Color(bg);
      this.scene.fog = new T.FogExp2(bg, 0.03);
    }
    const selected = key === 'logic' || key === 'core' ? lane : 0,
      path = curve(key, selected);
    const t = clamp(reverse ? 1 - u : u, 0, 1),
      p = path.getPointAt(t),
      tangent = path.getTangentAt(t).multiplyScalar(reverse ? -1 : 1);
    if (key === 'core' || key === 'logic') {
      const other = curve(key, -1 * selected),
        blend = state.switchWeight;
      if (blend < 1) {
        p.lerp(other.getPointAt(t), 1 - blend);
        tangent.lerp(other.getTangentAt(t), 1 - blend).normalize();
      }
    }
    this.camera.position.copy(p);
    this.camera.lookAt(this.lookAt.copy(p).add(tangent));
    this.euler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.euler.y += yaw;
    this.euler.x += pitch - (key === 'transistor' ? 0.34 : 0.09);
    this.camera.quaternion.setFromEuler(this.euler);
    this.headlamp.position.copy(p);
    this.headlamp.position.y += 2;
    const pp = path.getPointAt(clamp(t + (reverse ? -1 : 1) * 0.065, 0, 1));
    this.pulse.position.set(pp.x, pp.y - 0.93, pp.z);
    this.pulse.material.color.setHex(reverse || key === 'pixels' ? C.amber : C.cyan);
    this.compute.visible = key === 'gpu' || key === 'logits';
    if (this.compute.visible)
      this.compute.children.forEach((m, i) => {
        const side = i < 12 ? -1 : 1,
          j = i % 12;
        const phase = (u * 5 + j / 12) % 1;
        m.visible = side < 0 || state.gpus === 2;
        m.position.set(
          side * (4.9 + (j % 3) * 0.78),
          1.67,
          -limits[key] / 2 - 2.8 + Math.floor(j / 3) * 1.64,
        );
        m.material.color.setHex(phase < 0.32 ? C.amber : 0x318c87);
      });
    this.logicPaths.visible = key === 'logic';
    if (this.logicPaths.visible)
      this.logicPaths.children.forEach((m, i) =>
        m.material.color.setHex(bit === i ? C.amber : 0x24444a),
      );
    this.gateState.visible = this.outputLamp.visible = key === 'transistor';
    if (key === 'transistor') {
      this.gateState.children.forEach((m, i) => {
        m.visible = i === bit;
        m.position.y = 0.24;
        m.scale.x = 1.19;
        m.scale.z = 1.22;
      });
      this.outputLamp.position.set(0, 1.53, -30);
      this.outputLamp.material.color.setRGB(
        0.12 + charge * 0.86,
        0.17 + charge * 0.56,
        0.18 + charge * 0.17,
      );
    }
    this.display.visible = key === 'pixels';
    if (this.display.visible && this.lastReply !== state.reply) {
      const ctx = this.displayContext;
      ctx.fillStyle = '#11252c';
      ctx.fillRect(0, 0, 1024, 160);
      ctx.fillStyle = '#9cf5cf';
      ctx.font = '500 54px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.reply, 32, 80, 960);
      this.display.material.map.needsUpdate = true;
      this.lastReply = state.reply;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
