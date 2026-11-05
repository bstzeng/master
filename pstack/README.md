# 小薯指揮官的 pstack 大冒險（pstack/）

介紹 pstack（Cursor 外掛、作者 poteto，也能裝在 Claude Code）的可愛風動畫解說影片，繁體中文旁白＋字幕，約 9 分鐘，1280×720、24fps MP4。
主持角色是馬鈴薯總指揮「小薯」，配角有豆豆工人（子代理）、驗收貓（只驗證、不寫程式的獨立驗證者），以及 Opus（思考型）、Grok（快手型）兩台模型機器人。

內容整理自 [cursor/plugins · pstack](https://github.com/cursor/plugins/tree/main/pstack) 的 README、`poteto-mode` SKILL.md 與 23 本 playbooks；例子一（表單寄兩封信）與例子二（加 JSON feed）是為了說明流程而設計的情境。

- `index.html`：影片播放頁（劇本地圖：五座島的 23 本劇本與島上規則、15 個段落跳轉、旁白全文；網址加 `?t=秒數` 可直接跳到某個畫面）
- `pstack_explained.mp4`：成品影片
- `poster.jpg`：影片封面
- `outline.md`：分段大綱（每段畫面描述＋旁白）
- `script.json`：腳本來源（段落、畫面描述、每句旁白；`tts` 可指定與字幕不同的念法，例如把 `/poteto-mode` 念成「斜線 poteto mode」）
- `tts/cXX.mp3`：每句一個的旁白（edge-tts，`zh-TW-HsiaoChenNeural`）
- `generate_audio.py`：依 `script.json` 產生 `tts/`
- `build_audio.py`：排時間軸、合成輕快背景音樂（旁白時自動壓低）→ `build/audio.wav`、`build/timeline.json`
- `render_video.py`：用 pycairo 逐格畫出所有角色與場景，再用 ffmpeg 與音軌合成 MP4
- `build_page.py`：依 `script.json` 與 `build/timeline.json` 產生 `index.html`（段落時間會自動對上）
- `build/timeline.json`：每段、每句旁白的起訖秒數（字幕與動畫同步用）

## 段落

1. 開場（AI 小車沒驗證就撞牆；口號「想走得快，先走得深」）
2. pstack 是什麼（四層：24 條原則、技能、23 本劇本、子代理；安裝與主指令）
3. 先設定：setup-pstack（思考預算、角色分給 Opus／Grok）
4. 總指揮 poteto-mode 的 7 步
5. 劇本地圖總覽（5 座島、figure-it-out）
6. 偵探島：investigation、bug-fix、perf-issue、runtime-forensics、trace-forensics
7. 建造島：feature、refactoring、prototype、visual-parity、hillclimb
8. 交付島：opening-a-pr、babysit、shipping
9. 長跑島：autonomous-run、multi-phase-plan、orchestrate、autopilot-full、autopilot-stack
10. 後勤島：session-pickup、pause-safely、worktree-cleanup、authoring-a-skill、eval
11. 例子一：表單寄兩封信（bug-fix 流程）
12. 例子二：加 JSON feed（feature 流程、arena、interrogate）
13. 原則精選（6 條＋量測／推論／猜測標記）
14. 什麼時候用
15. 結尾：就打 `/poteto-mode` 加上你的問題

## 重新產生

```bash
pip install pycairo numpy edge-tts imageio-ffmpeg   # 已有 ffmpeg 在 PATH 上可不裝 imageio-ffmpeg；另需中文字型（Windows 用微軟正黑體）
python generate_audio.py        # script.json -> tts/cXX.mp3（已存在的檔案會跳過，加 --force 全部重做）
python build_audio.py           # -> build/audio.wav, build/timeline.json
python render_video.py          # -> pstack_explained.mp4（約 10 分鐘）
python render_video.py --still 30 98   # 只輸出某幾秒的畫面到 build/still_XX.png 方便檢查
python build_page.py            # -> index.html
```

改旁白文字後，要用 `generate_audio.py --force`（或刪掉對應的 `tts/cXX.mp3`）重新產生語音，再依序重跑後面幾步；`tts/` 的檔名是依句子順序編號，增刪句子會讓後面的編號整個位移。
