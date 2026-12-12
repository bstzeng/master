// The physical clock and the teaching clock share event boundaries, not a time scale.
export const defaultPrompt = '天空為什麼是藍色的？';
export const stages = [
  [
    '按下 Enter',
    '鍵盤與 USB',
    '提示文字已在瀏覽器記憶體中。按下 Enter 只會產生按鍵報告，USB 主控器將事件交給作業系統，瀏覽器才開始送出這段文字。',
  ],
  [
    '主機板與 CPU',
    '記憶體到網卡',
    'CPU 執行瀏覽器與通訊協定程式，把文字編成 UTF-8，交給 TLS 加密。驅動程式建立傳送描述元，網卡以 DMA 讀取主記憶體中的傳送緩衝區。',
  ],
  [
    '離開家用電腦',
    '最後一段家庭鏈路',
    '同一句提示可以透過不同的實體介面傳送。切換路徑，比較訊號在哪裡換成電壓或無線電波。',
  ],
  [
    '逐跳轉送',
    '接取網與骨幹',
    '家中路由器接收訊框，查詢 IP 轉送表並選擇下一跳。實體訊號在各段鏈路上重新產生；光纖終端把乙太網路資料送上光纖接取網。',
  ],
  [
    '接收與排隊',
    '資料中心入口',
    '資料中心網卡把收到的資料寫入主記憶體。服務端點完成 TLS 解密，分詞器把文字轉為 token ID；請求接著等待推論服務排程。',
  ],
  [
    '多 GPU 運算',
    '輸入上下文 · Prefill',
    '服務一次處理輸入上下文，建立各層的 KV cache。點一格矩陣，觀察一層中的分塊運算：權重與輸入從 HBM 分批進入片上儲存，再交給運算單元乘加。',
  ],
  [
    '選出首個 token',
    '輸出層與取樣',
    '經過多層注意力與前饋網路後，輸出層產生詞彙表的候選分數。此例用預設的示意分數選出第一個 token；前一幕的矩陣只是眾多中間運算之一。',
  ],
  [
    '首批資料回程',
    '從伺服器回到家',
    '服務把可輸出的文字組成串流資料、加密並交給網卡。家中網卡接收資料並寫入記憶體，瀏覽器解密、解析完整資料後才繪出文字。',
  ],
  [
    '文字逐段顯示',
    '生成與傳輸重疊',
    'GPU 每輪使用先前的 KV cache 計算下一個 token。服務可以合併數個 token 再送出；瀏覽器收到完整資料區塊後才更新畫面。',
  ],
];
export const teachingSeconds = [8, 33, 12, 23, 10, 13, 6, 24, 8];
export const totalSeconds = teachingSeconds.reduce((a, b) => a + b, 0);
const boundaries = [0];
for (const duration of teachingSeconds) boundaries.push(boundaries.at(-1) + duration);
export const stageTime = (index) => boundaries[index];
export function position(seconds) {
  const i = teachingSeconds.findIndex((_, i) => seconds < boundaries[i + 1]);
  const index = i < 0 ? stages.length - 1 : i;
  return {
    index,
    fraction: Math.min(1, Math.max(0, (seconds - boundaries[index]) / teachingSeconds[index])),
  };
}
// A deliberately small longest-match vocabulary, with a Unicode code point fallback.
const words = [
  '天空',
  '為什麼',
  '藍色',
  '空氣',
  '分子',
  '短波長',
  '藍光',
  '散射',
  '更強',
  '這是',
  '模擬器',
  '教學',
  '回覆',
  '。',
  '？',
];
export function tokenize(text) {
  const pieces = [];
  for (let i = 0; i < text.length; ) {
    const token =
      words.find((w) => text.startsWith(w, i)) ?? String.fromCodePoint(text.codePointAt(i));
    pieces.push(token);
    i += token.length;
  }
  return pieces;
}
export function tokenId(token) {
  const n = words.indexOf(token);
  return n < 0 ? 100 + token.codePointAt(0) : n + 1;
}
export function scenario(route, prompt) {
  const wifi = route === 'wifi';
  const net = wifi ? 7 : 4,
    ingress = net + 18,
    prefill = ingress + 18,
    sample = prefill + 52,
    first = sample + 2;
  const returnDelay = wifi ? 25 : 22;
  const tokens = tokenize(
    prompt === defaultPrompt ? '空氣分子讓短波長的藍光散射得更強。' : '這是模擬器的教學回覆。',
  );
  const generated = tokens.map((_, i) => first + i * 12);
  const chunks = [];
  for (let start = 0; start < tokens.length; ) {
    const end = Math.min(tokens.length, start + (start === 0 ? 1 : 2));
    chunks.push({
      text: tokens.slice(start, end).join(''),
      end,
      send: generated[end - 1],
      show: generated[end - 1] + returnDelay,
    });
    start = end;
  }
  return {
    first,
    shown: first + returnDelay,
    returnDelay,
    tokens,
    generated,
    chunks,
    ms: [0, 1, 3, net, ingress, prefill, sample, first, first + returnDelay, chunks.at(-1).show],
  };
}
export const inputMatrix = [
  [2, 3, 1, 4],
  [1, 2, 0, 3],
];
export const weights = [
  [1, 2],
  [2, 0],
  [3, 4],
  [1, 2],
];
export function product(row, column) {
  const terms = inputMatrix[row].map((a, i) => a * weights[i][column]);
  const partial = [terms[0] + terms[1], terms[2] + terms[3]];
  return { terms, partial, sum: partial[0] + partial[1] };
}
