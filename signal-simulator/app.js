import {
  defaultPrompt,
  stages,
  teachingSeconds,
  totalSeconds,
  stageTime,
  position,
  scenario,
  tokenize,
  tokenId,
  inputMatrix,
  weights,
  product,
} from './simulation.js';
import { drawScene } from './scene.js';
const $ = (id) => document.getElementById(id);
let route = 'wired',
  prompt = defaultPrompt,
  run = scenario(route, prompt);
let time = 0,
  playing = false,
  started = false,
  focus = false,
  frame = 0,
  last = null,
  shownStage = -1,
  hits = [];
let lastPaint = -Infinity;
let probe = 15,
  row = 0,
  column = 0,
  gpus = 2;
const locationNames = ['家用電腦', '家用網路', '電信骨幹', '資料中心'];
const locations = [0, 0, 1, 2, 3, 3, 3, 2, 0];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function button(text, action) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = text;
  b.onclick = action;
  return b;
}
function text(id, value) {
  const e = $(id);
  if (e.textContent !== value) e.textContent = value;
}
function go(i, f = 0) {
  pause();
  started = true;
  time = stageTime(i) + f * teachingSeconds[i];
  render();
}
function pause() {
  playing = false;
  last = null;
  cancelAnimationFrame(frame);
}
function tick(now) {
  if (!playing) return;
  if (last !== null) time = Math.min(totalSeconds, time + (now - last) / 1000);
  last = now;
  if (time >= totalSeconds) pause();
  if (now - lastPaint >= 32 || !playing) {
    render();
    lastPaint = now;
  }
  if (playing) frame = requestAnimationFrame(tick);
}
function play() {
  if (playing) return;
  if (time >= totalSeconds) time = 0;
  started = true;
  playing = true;
  last = null;
  render();
  frame = requestAnimationFrame(tick);
}
function begin() {
  const value = $('prompt').value.trim();
  if (!value) {
    $('prompt').setCustomValidity('請先輸入提示文字。');
    $('prompt').reportValidity();
    return;
  }
  pause();
  prompt = value;
  focus = true;
  run = scenario(route, prompt);
  time = 0;
  shownStage = -1;
  timing();
  play();
}
$('prompt-form').onsubmit = (e) => {
  e.preventDefault();
  begin();
};
$('prompt').oninput = () => $('prompt').setCustomValidity('');
$('prompt').onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault();
    $('prompt-form').requestSubmit();
  }
};
$('play').onclick = () => {
  if (playing) {
    pause();
    render();
  } else if (!started) begin();
  else play();
};
$('replay').onclick = () => {
  pause();
  time = 0;
  play();
};
$('prev').onclick = () => go(Math.max(0, position(time).index - 1));
$('next').onclick = () => go(Math.min(stages.length - 1, position(time).index + 1));
$('seek').max = totalSeconds;
$('seek').oninput = (e) => {
  pause();
  started = true;
  time = Number(e.target.value);
  render();
};
$('jump-first').onclick = () => go(7);
$('jump-show').onclick = () => go(8);
for (const b of document.querySelectorAll('[data-route]'))
  b.onclick = () => {
    route = b.dataset.route;
    run = scenario(route, prompt);
    shownStage = -1;
    timing();
    render();
  };
function setFocus(value) {
  focus = value;
  render();
}
$('overview').onclick = () => setFocus(false);
$('focus').onclick = () => setFocus(true);
stages.forEach(([name], i) => $('steps').append(button(name, () => go(i))));
locationNames.forEach((name, i) =>
  $('mini').append(
    button(name, () => {
      focus = true;
      go([1, 2, 3, 5][i]);
    }),
  ),
);
$('scene').onclick = (e) => {
  const r = $('scene').getBoundingClientRect();
  const hit = hits.find(
    (h) =>
      Math.abs(e.clientX - r.left - h.x) < h.width / 2 &&
      e.clientY - r.top > h.y - 57 &&
      e.clientY - r.top < h.y + 48,
  );
  if (hit?.probeLine) {
    pause();
    render();
    $('wave-step').focus();
  } else if (hit) {
    focus = true;
    go(hit.step);
  }
};
function timing() {
  const m = run.ms;
  const rows = [
    ['本機處理', 0, m[2]],
    ['家庭鏈路', m[2], m[3]],
    ['電信傳輸', m[3], m[4]],
    ['接收與分詞', m[4], m[4] + 2],
    ['排隊', m[4] + 2, m[5]],
    ['Prefill', m[5], m[6]],
    ['首個 token', m[6], m[7]],
    ['解碼後續', m[7], run.generated.at(-1)],
    ['首批回程', m[7], run.shown],
    ['後續串流', run.chunks[1].send, m.at(-1)],
  ];
  $('bars').replaceChildren();
  for (const [name, start, end] of rows) {
    const item = document.createElement('div');
    item.className = 'bar-row';
    const tag = document.createElement('span');
    tag.textContent = name;
    const track = document.createElement('i'),
      fill = document.createElement('b');
    fill.style.left = (start / m.at(-1)) * 100 + '%';
    fill.style.width = (100 * (end - start)) / m.at(-1) + '%';
    track.append(fill);
    if (name.includes('回程') || name === '後續串流') fill.className = 'return';
    const amount = document.createElement('small');
    amount.textContent = end - start;
    item.append(tag, track, amount);
    $('bars').append(item);
  }
  text(
    'timing-summary',
    '本例從 Enter 到首段顯示共 ' +
      run.shown +
      ' ms，其中 Prefill 的 52 ms 最長。解碼與回傳可同時進行。',
  );
}
function buildInspector(index) {
  const box = $('experiment');
  box.replaceChildren();
  if (index === 0) {
    box.innerHTML =
      '<div class="readouts"><div><small>鍵盤事件</small><b>Enter ↵</b></div><div><small>提示文字 · UTF-8</small><b id="bytes"></b></div></div><p class="note">起點假設：瀏覽器已有可用的 HTTPS 連線，提示文字已在記憶體。可直接送出預設問題，或輸入自訂文字觀察編碼與分詞。</p>';
    text('bytes', new TextEncoder().encode(prompt).length + ' bytes');
  } else if (index === 1) {
    box.innerHTML =
      '<h3>板上雙探點 · PCIe 差動走線</h3><div class="switches" id="probes"></div><canvas id="wave" aria-label="探點 A 和 B 在共用奈秒時間軸上的差動電壓"></canvas><div class="actions"><button id="wave-step">逐格 +0.25 ns</button><output id="difference"></output></div><p class="note">A 放在起點，B 放在所選距離。兩條波形都顯示 V+ − V−；傳播速度假設為 15 cm/ns。電場沿走線向前傳播，導體內電子主要在局部移動。</p>';
    for (const cm of [7.5, 15]) {
      const b = button('A → B　' + cm + ' cm', () => {
        probe = cm;
        focus = true;
        render();
      });
      b.dataset.cm = cm;
      $('probes').append(b);
    }
    $('wave-step').onclick = () => {
      const f = position(time).fraction;
      go(1, f >= 0.993 ? 0 : Math.min(0.999, f + 0.25 / 4));
    };
  } else if (index === 2) {
    box.innerHTML =
      '<h3>介質與訊號</h3><div class="chain" id="media"></div><p class="note" id="media-note"></p>';
    const names =
      route === 'wifi'
        ? ['PCIe 網卡', '射頻電路', '天線／無線電波', '基地台', '家中路由器']
        : ['網路控制器 MAC', 'PHY', '隔離變壓器', 'RJ45／雙絞線', '家中路由器'];
    for (const name of names) {
      const s = document.createElement('span');
      s.textContent = name;
      $('media').append(s);
    }
    text(
      'media-note',
      route === 'wifi'
        ? '射頻前端調變並驅動天線，接收天線把電磁波轉成電訊號。基地台收到無線訊框後交給同機的路由器。'
        : 'PHY 把符號對應到雙絞線上的差動電壓。隔離變壓器提供電氣隔離；RJ45 接頭連接實體網路線。',
    );
  } else if (index === 3) {
    box.innerHTML =
      '<h3>封包探點 · 電信商骨幹路由器</h3><button id="packet">檢視承載 TLS 密文的 IP 封包</button><div id="packet-detail" class="packet-grid"></div><p class="note">示例假設此骨幹節點的進出鏈路均為乙太網路，觀察同一 IP 封包；路由器遞減 TTL 並更新 IPv4 標頭檢查碼。家用閘道若執行 NAT，還會改寫對應位址與連接埠。</p>';
    for (const [i, [title, body]] of [
      ['入口 · 光收發器', '光 → 電；移除本跳訊框，TTL 59。'],
      ['轉送 · 查表', '目的 IP 最長前綴匹配，選擇下一跳與出口。'],
      ['出口 · 新訊框', '下一跳 MAC、TTL 58；電 → 光，重新發射。'],
    ].entries()) {
      const b = button(title, () => go(3, [0.69, 0.78, 0.92][i]));
      const s = document.createElement('small');
      s.textContent = body;
      b.append(s);
      $('packet-detail').append(b);
    }
    $('packet').onclick = () => {
      focus = true;
      go(3, 0.69);
    };
  } else if (index === 4) {
    box.innerHTML =
      '<h3>端點解密後 · 示範 token ID</h3><div id="tokens" class="tokens"></div><p class="note">小型詞表採最長匹配，未收錄字元依 Unicode 碼點切分。真實模型使用對應的 tokenizer。網路中間節點只能觀察傳輸標頭與加密後的負載。</p>';
    for (const token of tokenize(prompt)) {
      const s = document.createElement('span');
      s.textContent = token + ' · ' + tokenId(token);
      $('tokens').append(s);
    }
  } else if (index === 5) {
    box.innerHTML =
      '<div class="lab-head"><h3>矩陣乘法實驗</h3><div class="segments" id="devices"></div></div><div class="matrices" id="matrices"></div><div id="compute-phase" class="phase"></div><div class="formula" id="math"></div><p class="note">雙 GPU 沿內積維度各取兩項，分別產生部分和，以 AllReduce 加總並把結果送回兩端。真實 GPU 以區塊和多個執行緒並行處理。</p>';
    for (const n of [1, 2]) {
      const b = button(n + ' GPU', () => {
        gpus = n;
        focus = true;
        render();
      });
      b.dataset.n = n;
      $('devices').append(b);
    }
    for (const [name, matrix] of [
      ['輸入 X', inputMatrix],
      ['權重 W', weights],
      ['輸出 Y', Array.from({ length: 2 }, (_, r) => [product(r, 0).sum, product(r, 1).sum])],
    ]) {
      const block = document.createElement('div'),
        title = document.createElement('small'),
        grid = document.createElement('div');
      title.textContent = name;
      grid.className = 'matrix';
      grid.style.setProperty('--cols', matrix[0].length);
      matrix.forEach((values, r) =>
        values.forEach((value, c) => {
          const cell =
            name === '輸出 Y'
              ? button(value, () => {
                  row = r;
                  column = c;
                  render();
                })
              : document.createElement('span');
          cell.textContent = value;
          cell.dataset.r = r;
          cell.dataset.c = c;
          grid.append(cell);
        }),
      );
      block.append(title, grid);
      $('matrices').append(block);
    }
  } else if (index === 6) {
    box.innerHTML =
      '<h3>示意候選分數 · 選擇最高分</h3><div class="readouts" id="scores"></div><p class="note">輸出層為每個詞彙給出 logit。本例使用固定分數與貪婪選擇；正式服務也可以按機率取樣。</p>';
    for (const [word, score] of [
      [run.tokens[0], 3.2],
      ['光', 1.6],
      ['因', 0.9],
    ]) {
      const cell = document.createElement('div'),
        s = document.createElement('small'),
        b = document.createElement('b');
      s.textContent = 'logit ' + score;
      b.textContent = word;
      cell.append(s, b);
      $('scores').append(cell);
    }
  } else {
    box.innerHTML =
      '<h3>串流到達紀錄</h3><table><thead><tr><th>資料區塊</th><th>token 數</th><th>生成完畢</th><th>螢幕顯示</th></tr></thead><tbody id="chunks"></tbody></table><p class="note">本例首個 token 單獨送出，後續每兩個合成一個 SSE 區塊。TCP 提供位元組串流，一個區塊可能跨多個封包，一個封包也可攜帶多個區塊的資料。</p>';
    for (const [i, ch] of run.chunks.entries()) {
      const tr = document.createElement('tr');
      for (const value of [
        i + 1,
        ch.end - (i ? run.chunks[i - 1].end : 0),
        ch.send + ' ms',
        ch.show + ' ms',
      ]) {
        const td = document.createElement('td');
        td.textContent = value;
        tr.append(td);
      }
      $('chunks').append(tr);
    }
  }
}
function wave(f) {
  const cv = $('wave'),
    w = cv.clientWidth,
    h = cv.clientHeight,
    d = Math.min(devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
  }
  const c = cv.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  c.clearRect(0, 0, w, h);
  const x = (t) => 33 + (t * (w - 57)) / 4;
  c.font = '11px monospace';
  for (let t = 0; t <= 4; t++) {
    c.fillStyle = '#809d9f';
    c.fillText(t + ' ns', x(t) - 6, h - 7);
    c.strokeStyle = '#244247';
    c.beginPath();
    c.moveTo(x(t), 7);
    c.lineTo(x(t), h - 22);
    c.stroke();
  }
  for (const [label, y, delay, color] of [
    ['A', 36, 0, '#60f3da'],
    ['B', 81, probe / 15, '#adc3ff'],
  ]) {
    const value = (t) => (t >= 0.5 + delay && t < 1.5 + delay ? y - 18 : y);
    c.strokeStyle = color;
    c.fillStyle = color;
    c.fillText(label, 9, y);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x(0), y);
    for (const t of [0.5 + delay, 1.5 + delay]) {
      c.lineTo(x(t), value(t - 0.001));
      c.lineTo(x(t), value(t));
    }
    c.lineTo(x(4), y);
    c.stroke();
    c.beginPath();
    c.arc(x(f * 4), value(f * 4), 3.3, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = '#e2eae4';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x(4 * f), 5);
  c.lineTo(x(4 * f), h - 20);
  c.stroke();
  for (const b of $('probes').children)
    b.setAttribute('aria-pressed', Number(b.dataset.cm) === probe);
  text(
    'difference',
    'Δt = ' + (probe / 15).toFixed(2) + ' ns · 游標 ' + (f * 4).toFixed(2) + ' ns',
  );
}
function inspect(index, f, ms) {
  if (index === 1) wave(f);
  if (index === 2) {
    const cells = [...$('media').children];
    cells.forEach((el, i) =>
      el.classList.toggle('active', i === Math.min(cells.length - 1, Math.floor(f * cells.length))),
    );
  }
  if (index === 3) {
    [...$('packet-detail').children].forEach((b, i) =>
      b.setAttribute('aria-pressed', f >= 0.65 && i === (f < 0.75 ? 0 : f < 0.86 ? 1 : 2)),
    );
  }
  if (index === 5) {
    const { partial, sum, terms } = product(row, column);
    for (const b of $('devices').children)
      b.setAttribute('aria-pressed', Number(b.dataset.n) === gpus);
    [...$('matrices').children].forEach((block, i) => {
      for (const e of block.querySelector('.matrix').children) {
        const r = Number(e.dataset.r),
          c = Number(e.dataset.c);
        const selected = i === 0 ? r === row : i === 1 ? c === column : r === row && c === column;
        e.classList.toggle('selected', selected);
        if (i === 2) e.setAttribute('aria-pressed', selected);
      }
    });
    const formula = inputMatrix[row].map((a, i) => a + '×' + weights[i][column]);
    text(
      'math',
      gpus === 1
        ? formula.join(' + ') + ' = ' + sum
        : 'GPU 0　' +
            formula.slice(0, 2).join(' + ') +
            ' = ' +
            partial[0] +
            '\nGPU 1　' +
            formula.slice(2).join(' + ') +
            ' = ' +
            partial[1] +
            '\nAllReduce　' +
            partial.join(' + ') +
            ' = ' +
            sum,
    );
    text(
      'compute-phase',
      f < 0.25
        ? '讀取 HBM → 片上儲存'
        : f < 0.67
          ? '並行乘加 · ' + terms.join('，')
          : gpus === 2 && f < 0.91
            ? '等待與交換部分和 · GPU 0 ⇄ GPU 1'
            : '寫回矩陣輸出 · ' + sum,
    );
  }
  if (index >= 7)
    [...$('chunks').children].forEach((tr, i) =>
      tr.classList.toggle('arrived', ms >= run.chunks[i].show),
    );
}
function render() {
  const { index, fraction } = position(time);
  const ms = run.ms[index] + (run.ms[index + 1] - run.ms[index]) * fraction;
  if (shownStage !== index) {
    shownStage = index;
    text('detail-title', stages[index][1]);
    text('detail-copy', stages[index][2]);
    buildInspector(index);
  }
  text(
    'state',
    !started ? '待送出' : playing ? '傳送模擬中' : time === totalSeconds ? '已完成' : '已暫停',
  );
  text('play', playing ? 'Ⅱ 暫停' : time === totalSeconds ? '▶ 再播一次' : '▶ 播放');
  $('prev').disabled = index === 0;
  $('next').disabled = index === 8;
  $('seek').value = time;
  text('clock', time.toFixed(1) + ' / ' + totalSeconds + ' s');
  text('physical', ms.toFixed(1) + ' ms');
  text('step-count', String(index + 1).padStart(2, '0') + ' / 09');
  text('step-name', stages[index][0]);
  text('scene-title', focus ? stages[index][1] : '全程訊號路徑');
  text('location', started ? stages[index][0] : '等待 Enter');
  const result = run.chunks
    .filter((ch) => ms >= ch.show)
    .map((ch) => ch.text)
    .join('');
  const n = run.generated.filter((t) => ms >= t).length;
  text('reply', result || '等待首批回覆');
  $('reply').classList.toggle('received', !!result);
  text(
    'generated',
    n ? run.tokens.slice(0, n).join(' · ') : index === 5 ? '處理輸入上下文…' : '等待',
  );
  $('generated').classList.toggle('received', n > 0);
  [...$('steps').children].forEach((b, i) =>
    b.setAttribute('aria-current', i === index ? 'step' : 'false'),
  );
  const miniPosition =
    index === 7 ? [3, 2, 1, 0][Math.min(3, Math.floor(fraction * 4))] : locations[index];
  [...$('mini').children].forEach((b, i) =>
    b.setAttribute('aria-current', i === miniPosition ? 'location' : 'false'),
  );
  for (const b of document.querySelectorAll('[data-route]'))
    b.setAttribute('aria-pressed', b.dataset.route === route);
  $('overview').setAttribute('aria-pressed', !focus);
  $('focus').setAttribute('aria-pressed', focus);
  $('scene').setAttribute(
    'aria-label',
    (focus ? stages[index][1] : '全程路徑') + '，目前位於' + stages[index][0],
  );
  const inFlight = run.chunks.find((ch) => ch.send <= ms && ch.show > ms);
  hits = drawScene($('scene'), {
    stage: index,
    fraction,
    focus,
    route,
    started,
    gpus,
    probe,
    returnProgress: inFlight ? (ms - inFlight.send) / run.returnDelay : null,
  });
  inspect(index, fraction, ms);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    render();
  }
});
new ResizeObserver(render).observe($('scene'));
timing();
render();
