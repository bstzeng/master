"""Build index.html (player page) from script.json + build/timeline.json.

Usage: python build_page.py
"""
import html, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = json.load(open(os.path.join(HERE, "script.json"), encoding="utf-8"))
TL = json.load(open(os.path.join(HERE, "build", "timeline.json"), encoding="utf-8"))

ISLANDS = [
    ("s05_detective", "偵探島", "#4dabf7", "查原因，大多不改程式", [
        ("investigation", "只回答怎麼運作、為什麼這樣設計、該選哪個，不改程式；要改再轉別的劇本"),
        ("bug-fix", "親手重現 → 二分法找原因 → 窄範圍修正 → 用同一個重現驗證"),
        ("perf-issue", "先量基準 trace，每個修正都要對應一個量得到的數字"),
        ("runtime-forensics", "對正在跑的程式抓 CPU profile／heap，找熱點並對到檔案與行號，只診斷不修"),
        ("trace-forensics", "分析存下來的 profile（先轉成 sqlite），沒有符號資訊就不算找到原因"),
    ], "鑑識只診斷不修；大檔交給子代理拆，只帶回結論"),
    ("s06_builder", "建造島", "#ff922b", "動手寫程式", [
        ("feature", "how → architect → 流量檢查表 → 子代理實作（arena）→ 驗證 → 小 commit → interrogate → PR"),
        ("refactoring", "先把現有行為固定住（型別檢查不算），先刪再搬，不能多出新行為"),
        ("prototype", "做幾個用完就丟的版本放在切換器比較，決定後再交給 feature"),
        ("visual-parity", "換底層實作、畫面要一模一樣：截圖基準，差 1 像素就算失敗"),
        ("hillclimb", "盯一個指標：每輪只改一處、量一次，變好才留，記在 decision.tsv"),
    ], "先證明現況，再動手改"),
    ("s07_delivery", "交付島", "#9775fa", "把 PR 送到終點", [
        ("opening-a-pr", "在 worktree 工作，整理成小而有順序的 commit，Conventional Commits 標題"),
        ("babysit", "只顧最底下的 PR：衝突 → 審查意見 → CI；不穩定測試最多重跑一次；不等於可以合併"),
        ("shipping", "獨立驗證者逐一驗證，由下往上一個一個合併，用 git patch-id 確認沒被改過"),
    ], "CI 綠燈 ≠ 驗證通過；顧好 PR ≠ 可以合併"),
    ("s08_marathon", "長跑島", "#40c057", "讓 AI 長時間自己跑", [
        ("autonomous-run", "先定可檢查的終點（如測試全過），搭配 /loop 跑到達成，終點不放寬"),
        ("multi-phase-plan", "一次要開很多 PR：先寫計畫，寫完就停，等人說開始"),
        ("orchestrate", "多天大工程、上百個子代理：先跑通一個再擴大，重試兩次失敗就放棄"),
        ("autopilot-full", "每個 PR 一個負責人＋不寫程式的驗證群，驗證過才合併；人喊停就全部凍結"),
        ("autopilot-stack", "同上但不合併，驗證完交回給人"),
    ], "終點絕不放寬；不可逆的事一定要人點頭"),
    ("s09_logistics", "後勤島", "#fab005", "管理工作階段與工具", [
        ("session-pickup", "讀上一次的紀錄，找出接續點，不重做已完成的部分"),
        ("pause-safely", "被要求才暫停：存成 wip: commit，寫一份接手筆記"),
        ("worktree-cleanup", "清掉已合併又沒人用的 worktree，有未存修改的先問人；回報清理前後空間"),
        ("authoring-a-skill", "寫 SKILL.md：不確定要不要留，就刪掉"),
        ("eval", "多個候選在不知情下做同一件事，由另一家族的模型盲評"),
    ], "留下讓下一位接得起來的痕跡"),
]


def mmss(t):
    t = int(t)
    return f"{t // 60}:{t % 60:02d}"


def esc(s):
    return html.escape(s, quote=True)


def main():
    segs = {s["id"]: s for s in SCRIPT["segments"]}
    tl = {s["id"]: s for s in TL["segments"]}
    dur = TL["duration"]

    chapters = []
    for i, s in enumerate(TL["segments"]):
        chapters.append(
            f'      <li><button type="button" data-t="{s["start"]:.1f}"><span class="time">{mmss(s["start"])}</span>'
            f'<b>{i + 1}. {esc(s["title"])}</b></button>\n        <p>{esc(segs[s["id"]]["scene"])}</p></li>')

    islands = []
    for sid, nm, col, sub, books, rule in ISLANDS:
        rows = "\n".join(f'          <li><code>{esc(b)}</code>{esc(d)}</li>' for b, d in books)
        islands.append(f'''      <article class="isle" style="--c:{col}">
        <button type="button" data-t="{tl[sid]["start"]:.1f}"><span class="time">{mmss(tl[sid]["start"])}</span><b>{nm}</b><small>{len(books)} 本 · {esc(sub)}</small></button>
        <ul>
{rows}
        </ul>
        <p class="rule">島上規則：{esc(rule)}</p>
      </article>''')

    narration = "\n".join(
        f'      <section><h3>{i + 1}. {esc(s["title"])}</h3><p>{esc("".join(s["lines"]))}</p></section>'
        for i, s in enumerate(SCRIPT["segments"]))

    page = f'''<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>小薯指揮官的 pstack 大冒險｜pstack 技能動畫解說</title>
  <style>
    :root {{ --ink:#2b2b40; --accent:#e8590c; --blue:#1971c2; --card:#fff; --muted:#555; --bg1:#fff0f6; --bg2:#ffe8cc; }}
    * {{ box-sizing:border-box; }}
    body {{ margin:0; font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif; color:var(--ink);
           background:linear-gradient(var(--bg1), #fff9db 40%, var(--bg2)); min-height:100vh; }}
    header, main, footer {{ max-width:1040px; margin:0 auto; padding:0 16px; }}
    header {{ padding-top:28px; }}
    .back {{ color:var(--blue); text-decoration:none; font-weight:700; }}
    h1 {{ font-size:clamp(30px,5.5vw,52px); color:var(--accent); margin:12px 0 4px; text-shadow:0 3px 0 #fff; line-height:1.2; }}
    .lead {{ font-size:18px; margin:0 0 20px; line-height:1.7; }}
    video {{ width:100%; border-radius:22px; box-shadow:0 12px 30px rgba(232,89,12,.22); background:#000; display:block; }}
    .tags span {{ display:inline-block; background:#fff; border:2px solid #ffd8a8; border-radius:999px; padding:4px 12px; margin:10px 6px 0 0; font-weight:700; color:var(--accent); }}
    h2 {{ margin-top:38px; color:var(--blue); }}
    .time {{ background:#ffd43b; border-radius:8px; padding:2px 8px; font-weight:700; font-size:14px; color:var(--ink); }}
    ol.chapters {{ list-style:none; padding:0; display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:12px; }}
    ol.chapters li {{ background:var(--card); border-radius:18px; padding:14px 16px; box-shadow:0 4px 12px rgba(0,0,0,.06); }}
    button {{ all:unset; cursor:pointer; display:flex; gap:10px; align-items:center; flex-wrap:wrap; font-size:18px; }}
    button:hover b, button:focus-visible b {{ color:var(--accent); }}
    button:focus-visible {{ outline:3px solid #ffa94d; border-radius:8px; }}
    ol.chapters p {{ margin:8px 0 0; font-size:15px; line-height:1.6; color:var(--muted); }}
    .islands {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(300px,1fr)); gap:14px; }}
    .isle {{ background:var(--card); border-radius:20px; padding:14px 16px; border-top:8px solid var(--c); box-shadow:0 4px 12px rgba(0,0,0,.06); }}
    .isle b {{ font-size:22px; }}
    .isle small {{ color:var(--muted); font-size:14px; width:100%; }}
    .isle ul {{ padding-left:0; list-style:none; margin:10px 0; }}
    .isle li {{ margin:8px 0; font-size:15px; line-height:1.6; }}
    .isle code {{ display:inline-block; background:#f1f3f5; border-radius:6px; padding:0 6px; margin-right:6px; color:var(--blue); font-weight:700; }}
    .rule {{ background:#fff4e6; border:2px dashed var(--c); border-radius:12px; padding:6px 10px; font-weight:700; font-size:15px; margin:0; }}
    .try {{ background:#1f2335; color:#ffd43b; border-radius:16px; padding:16px 18px; font-family:Consolas,Menlo,monospace; font-size:18px; overflow-x:auto; }}
    .try small {{ display:block; color:#adb5bd; font-family:inherit; margin-top:6px; font-size:14px; }}
    .narration section {{ background:var(--card); border-radius:18px; padding:4px 18px 10px; margin:10px 0; }}
    .narration p {{ line-height:1.9; font-size:17px; }}
    footer {{ padding:30px 16px 50px; color:#777; font-size:14px; line-height:1.7; }}
    footer a {{ color:var(--blue); }}
  </style>
</head>
<body>
  <header>
    <a class="back" href="../index.html">← 回到主題總覽</a>
    <h1>小薯指揮官的 pstack 大冒險</h1>
    <p class="lead">跟著馬鈴薯總指揮「小薯」、豆豆工人、驗收貓和兩台模型機器人，認識 pstack 的四層結構、<code>/poteto-mode</code> 的 7 個步驟、5 座島上的 23 本劇本，再用兩個實戰例子把流程完整走一遍。（約 {mmss(dur)}，中文旁白＋字幕）</p>
  </header>
  <main>
    <video id="v" controls preload="metadata" poster="poster.jpg" src="pstack_explained.mp4"></video>
    <div class="tags"><span>AI 寫程式</span><span>Claude Code / Cursor</span><span>15 個段落</span><span>23 本劇本</span><span>兩個實戰例子</span></div>

    <h2>開始用</h2>
    <div class="try">/poteto-mode 表單為什麼會寄兩封信？<small>在 Claude Code 裡指令是 /pstack:poteto-mode；第一次使用先跑 /setup-pstack 選模型與思考預算。</small></div>

    <h2>劇本地圖：5 座島 · 23 本劇本</h2>
    <div class="islands">
{chr(10).join(islands)}
    </div>

    <h2>影片段落</h2>
    <ol class="chapters">
{chr(10).join(chapters)}
    </ol>

    <h2>旁白全文</h2>
    <div class="narration">
{narration}
    </div>
  </main>
  <footer>
    內容整理自 pstack 官方說明：<a href="https://github.com/cursor/plugins/tree/main/pstack">cursor/plugins · pstack</a>（README、poteto-mode SKILL.md 與 playbooks）。
    例子一、二是為了說明流程而設計的情境。動畫以 Python（pycairo）逐格繪製、ffmpeg 合成；旁白為 edge-tts 語音。原始檔與重新產生方式見本資料夾 README。
  </footer>
  <script>
    const v = document.getElementById('v');
    document.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => {{
      v.currentTime = parseFloat(b.dataset.t); v.play(); v.scrollIntoView({{behavior:'smooth', block:'center'}});
    }}));
    const q = new URLSearchParams(location.search).get('t');
    if (q) v.addEventListener('loadedmetadata', () => {{ v.currentTime = parseFloat(q) || 0; }}, {{once:true}});
  </script>
</body>
</html>
'''
    open(os.path.join(HERE, "index.html"), "w", encoding="utf-8", newline="\n").write(page)
    print("wrote index.html")


if __name__ == "__main__":
    main()
