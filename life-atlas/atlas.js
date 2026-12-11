import { lessons } from './lessons.js';
import { View } from './render.js';
import { organs } from './organs.js';
import { cells } from './cells.js';
import { molecular, carbonPositions } from './molecular.js';
import { reproduction, cycleDays, hormones, dayAt } from './reproduction.js';
const models = { ...organs, ...cells, ...molecular, ...reproduction };
const groups = { organ: '器官', cell: '細胞與分子', reproduction: '生殖與發育' };
const relatedLessons = {
  chromatin: 'dna',
  carbon: 'atp',
  secretion: 'protein',
  meiosis: 'gametes',
  gametes: 'meiosis',
  'ovarian-cycle': 'fertilization',
  fertilization: 'implantation',
  implantation: 'fertilization',
};
let selectedCarbon = 3;
const $ = (id) => document.getElementById(id);
const plates = [
  '#e5e4d8',
  '#e0eae2',
  '#ece3dc',
  '#ece0d9',
  '#e4e7db',
  '#e1e7e8',
  '#e3e9df',
  '#e7e3ea',
  '#e8e0da',
];
let active = null,
  step = 0,
  phase = 0,
  playing = false,
  frame = 0,
  lastTime = 0,
  paintTime = 0,
  filter = 'all';
const main = new View($('model'));
const thumbs = new Map();
function render(view, id, step, progress) {
  if (!view.canvas.clientWidth) return;
  view.begin();
  models[id](view, step, progress, view === main ? selectedCarbon : 3);
  view.finish();
}
function preview(canvas, id, step, zoom, yaw) {
  const view = new View(canvas, yaw, 0.12);
  view.labels = false;
  view.zoom = zoom;
  thumbs.set(canvas, { view, id, step });
}
const thumbnailStep = {
  heart: 0,
  lung: 0,
  kidney: 0,
  stomach: 0,
  intestine: 1,
  eye: 2,
  dna: 0,
  protein: 2,
  mitosis: 2,
  differentiate: 2,
  atp: 2,
  muscle: 2,
  membrane: 1,
  nerve: 2,
  recycle: 0,
  chromatin: 2,
  carbon: 1,
  secretion: 1,
  meiosis: 2,
  gametes: 3,
  'ovarian-cycle': 2,
  fertilization: 2,
  implantation: 2,
};
preview($('hero-canvas'), 'heart', 0, 1.01, -0.28);
for (const [i, lesson] of lessons.entries()) {
  const card = document.createElement('a');
  card.className = 'card';
  card.href = '#' + lesson.id;
  card.dataset.group = lesson.group;
  const art = document.createElement('div');
  art.className = 'card-art plate';
  art.style.setProperty('--plate', plates[i % plates.length]);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  art.append(canvas);
  const body = document.createElement('div');
  body.className = 'card-body';
  const english = document.createElement('p');
  english.className = 'eyebrow';
  english.textContent = lesson.english;
  const title = document.createElement('h3');
  title.textContent = lesson.name;
  const arrow = document.createElement('span');
  arrow.textContent = '↗';
  arrow.setAttribute('aria-hidden', 'true');
  title.append(arrow);
  const question = document.createElement('p');
  question.textContent = lesson.question;
  body.append(english, title, question);
  card.append(art, body);
  $('cards').append(card);
  preview(canvas, lesson.id, thumbnailStep[lesson.id], 1.12, lesson.id === 'eye' ? 0.18 : -0.24);
}
const redrawThumb = (canvas) => {
  const { view, id, step } = thumbs.get(canvas);
  render(view, id, step, 0.46);
};
const visible = new Set();
const observer = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        visible.add(e.target);
        redrawThumb(e.target);
      } else visible.delete(e.target);
    }
  },
  { rootMargin: '160px' },
);
thumbs.forEach((_, canvas) => observer.observe(canvas));
function applyFilter(group) {
  filter = group;
  document
    .querySelectorAll('[data-filter]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === group)));
  document
    .querySelectorAll('.card')
    .forEach((c) => (c.hidden = group !== 'all' && c.dataset.group !== group));
}
document
  .querySelectorAll('[data-filter]')
  .forEach((b) => (b.onclick = () => applyFilter(b.dataset.filter)));
function draw() {
  if (!active) return;
  render(main, active.id, step, phase);
  if (active.id === 'ovarian-cycle') {
    const day = dayAt(step, phase);
    $('cycle-day').value = day;
    $('cycle-output').textContent = '第 ' + Math.floor(day + 0.00001) + ' 天';
    $('cycle-day').setAttribute('aria-valuetext', $('cycle-output').textContent);
    const x = 6 + ((day - 1) / 27) * 268;
    $('day-marker').setAttribute('x1', x);
    $('day-marker').setAttribute('x2', x);
  }
  if (active.id === 'carbon')
    for (const button of $('carbon-choice').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(Number(button.value) === selectedCarbon));
    }
}
function updateControls() {
  $('play').textContent = playing
    ? '暫停'
    : phase === 1 && step === active.steps.length - 1
      ? '再次播放'
      : '播放動畫';
  $('play').setAttribute('aria-pressed', String(playing));
  $('scrub').value = Math.round(phase * 100);
  $('labels').setAttribute('aria-pressed', String(main.labels));
  $('smaller').disabled = main.zoom <= 0.71;
  $('larger').disabled = main.zoom >= 1.79;
}
function setStep(n, p = 0) {
  step = n;
  phase = p;
  const [name, copy] = active.steps[n];
  $('counter').textContent = '步驟 ' + (step + 1) + ' / ' + active.steps.length;
  $('step-title').textContent = name;
  $('step-copy').textContent = copy;
  [...$('steps').children].forEach((b, i) => {
    if (i === n) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  });
  const focus = $('focus-model');
  focus.hidden = n !== 0 || active.group !== 'organ';
  focus.textContent =
    { lung: '放大肺泡', kidney: '放大腎元', intestine: '放大絨毛' }[active.id] || '觀看剖面';
  updateControls();
  draw();
}
function pause() {
  playing = false;
  cancelAnimationFrame(frame);
  if (active) updateControls();
}
function tick(time) {
  if (!playing || !active) return;
  if (!lastTime) lastTime = time;
  const dt = Math.min(120, time - lastTime);
  lastTime = time;
  phase += dt / 6800;
  if (phase >= 1) {
    if (step === active.steps.length - 1) {
      phase = 1;
      pause();
      draw();
      return;
    }
    setStep(step + 1);
  } else if (time - paintTime >= 40) {
    paintTime = time;
    draw();
    $('scrub').value = Math.round(phase * 100);
  }
  frame = requestAnimationFrame(tick);
}
function play() {
  if (playing) return;
  playing = true;
  lastTime = 0;
  paintTime = 0;
  updateControls();
  frame = requestAnimationFrame(tick);
}
$('play').onclick = () => {
  if (playing) {
    pause();
    return;
  }
  if (step === active.steps.length - 1 && phase >= 1) setStep(0);
  play();
};
$('replay').onclick = () => {
  pause();
  setStep(0);
  play();
};
$('scrub').oninput = (e) => {
  phase = Number(e.target.value) / 100;
  pause();
  draw();
};
$('focus-model').onclick = () => {
  pause();
  setStep(1, 0.35);
};
function homeView() {
  main.yaw = -0.22;
  main.pitch = 0.09;
  main.zoom = 1;
}
$('reset').onclick = () => {
  homeView();
  draw();
  updateControls();
};
$('labels').onclick = () => {
  main.labels = !main.labels;
  draw();
  updateControls();
};
function zoom(delta) {
  main.zoom = Math.max(0.7, Math.min(1.8, main.zoom + delta));
  draw();
  updateControls();
}
$('smaller').onclick = () => zoom(-0.15);
$('larger').onclick = () => zoom(0.15);
const model = $('model');
let drag = null;
model.onpointerdown = (e) => {
  if (drag || e.button !== 0) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY };
  model.setPointerCapture(e.pointerId);
};
function rotate(dx, dy) {
  main.yaw += dx;
  main.pitch = Math.max(-1.4, Math.min(1.4, main.pitch + dy));
  draw();
}
model.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  rotate((e.clientX - drag.x) * 0.012, (e.clientY - drag.y) * 0.012);
  drag.x = e.clientX;
  drag.y = e.clientY;
};
model.onpointerup = (e) => {
  if (
    active?.id !== 'carbon' ||
    drag?.id !== e.pointerId ||
    Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 5
  )
    return;
  const box = model.getBoundingClientRect();
  const hits = carbonPositions(step, phase)
    .map((p, i) => {
      const [x, y, z] = main.project(p);
      return {
        number: i + 1,
        depth: z,
        distance: Math.hypot(x - e.clientX + box.left, y - e.clientY + box.top),
      };
    })
    .filter((hit) => hit.distance <= Math.max(12, 0.2 * main.s))
    .sort((a, b) => a.distance - b.distance || b.depth - a.depth);
  if (hits.length) {
    selectedCarbon = hits[0].number;
    draw();
  }
};
model.onlostpointercapture = () => (drag = null);
model.onkeydown = (e) => {
  const d = {
    ArrowLeft: [-0.14, 0],
    ArrowRight: [0.14, 0],
    ArrowUp: [0, -0.12],
    ArrowDown: [0, 0.12],
  }[e.key];
  if (d) {
    e.preventDefault();
    rotate(...d);
  }
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
for (let i = 1; i <= 6; i++) {
  const b = document.createElement('button');
  b.type = 'button';
  b.value = i;
  b.textContent = 'C' + i;
  b.onclick = () => {
    selectedCarbon = i;
    draw();
  };
  $('carbon-choice').querySelector('.atom-buttons').append(b);
}
const traces = [
  ['FSH', '#555a9b'],
  ['LH', '#a63750'],
  ['雌二醇', '#1d7568'],
  ['黃體素', '#985a14'],
];
traces.forEach(([name, color], i) => {
  const points = Array.from({ length: 109 }, (_, j) =>
    [6 + (268 * j) / 108, 70 - 66 * hormones(1 + (27 * j) / 108)[i]].join(','),
  );
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  for (const [key, value] of Object.entries({
    points: points.join(' '),
    fill: 'none',
    stroke: color,
    'stroke-width': 2,
  })) {
    line.setAttribute(key, value);
  }
  $('curves').append(line);
  const entry = document.createElement('span');
  entry.textContent = name;
  entry.style.color = color;
  $('curve-legend').append(entry);
});
$('cycle-day').oninput = (e) => {
  const day = Number(e.target.value);
  const index = cycleDays.slice(1, -1).filter((edge) => day >= edge).length;
  pause();
  setStep(index, (day - cycleDays[index]) / (cycleDays[index + 1] - cycleDays[index]));
};
const defaultTitle = document.title;
function route(initial = false) {
  const id = location.hash.slice(1),
    lesson = lessons.find((l) => l.id === id);
  pause();
  active = lesson || null;
  $('reader').hidden = !active;
  $('catalogue').hidden = Boolean(active);
  if (!lesson) {
    document.title = defaultTitle;
    applyFilter(filter);
    if (id === 'library')
      requestAnimationFrame(() => $('library').scrollIntoView({ behavior: 'instant' }));
    return;
  }
  homeView();
  selectedCarbon = 3;
  $('carbon-choice').hidden = lesson.id !== 'carbon';
  $('cycle-chart').hidden = lesson.id !== 'ovarian-cycle';
  $('scrub').parentElement.hidden = lesson.id === 'ovarian-cycle';
  const related = lessons.find((item) => item.id === relatedLessons[lesson.id]);
  $('related').hidden = !related;
  if (related) {
    $('related').href = '#' + related.id;
    $('related').textContent = '接著探索 · ' + related.name;
  }
  main.labels = true;
  document.title = lesson.name + '｜人體生命機制 3D 動畫圖書館';
  $('stage').style.setProperty('--plate', plates[lessons.indexOf(lesson) % plates.length]);
  $('english').textContent = groups[lesson.group] + ' / ' + lesson.english;
  $('lesson-title').textContent = lesson.name;
  $('question').textContent = lesson.question;
  model.setAttribute('aria-label', lesson.name + '的三維模型，使用方向鍵旋轉');
  $('source').textContent = 'OpenStax · ' + lesson.chapter + ' ↗';
  $('source').href = lesson.source;
  $('steps').replaceChildren();
  lesson.steps.forEach(([title], i) => {
    const b = document.createElement('button');
    b.textContent = title;
    b.onclick = () => {
      pause();
      setStep(i, 0.33);
    };
    $('steps').append(b);
  });
  setStep(0);
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (!initial) $('lesson-title').focus({ preventScroll: true });
}
new ResizeObserver(() => {
  if (active) draw();
  else visible.forEach(redrawThumb);
}).observe(document.querySelector('main'));
window.addEventListener('hashchange', () => route());
route(true);
