"""Render the cute pstack explainer with pycairo and mux it with the narration via ffmpeg.

Usage:
  python generate_audio.py      # -> tts/cXX.mp3
  python build_audio.py         # -> build/audio.wav, build/timeline.json
  python render_video.py        # -> pstack_explained.mp4
  python render_video.py --still 30 98   # write build/still_XX.png for the given seconds (debug)
Needs: pycairo, numpy, ffmpeg (or pip install imageio-ffmpeg), a CJK font
"""
import json, math, os, random, shutil, subprocess, sys
import cairo

HERE = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(HERE, "build")
W, H, FPS = 1280, 720, 24
FONT = "Microsoft JhengHei" if os.name == "nt" else "Noto Sans CJK TC"
MONO = "Consolas" if os.name == "nt" else "DejaVu Sans Mono"

TL = json.load(open(os.path.join(BUILD, "timeline.json"), encoding="utf-8"))


# ---------------------------------------------------------------- basics
def hexc(h, a=1.0):
    h = h.lstrip("#")
    return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)


WHITE, BLACK = (1, 1, 1, 1), hexc("2b2b40")
PINK = hexc("ff8fb1", 0.7)
YELLOW, ORANGE = hexc("ffe066"), hexc("ffa94d")
GREEN, DGREEN = hexc("63d471"), hexc("2b8a3e")
RED, BLUE, PURPLE = hexc("ff6b6b"), hexc("4dabf7"), hexc("845ef7")
GREY = hexc("adb5bd")
POTATO1, POTATO2, POTATO_LINE = hexc("f3c98b"), hexc("d39a5c"), hexc("8a5a2b")
WOOD = hexc("c08552")


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def pop(x):
    """overshoot pop-in 0..1"""
    x = max(0.0, min(1.0, x))
    return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2 if x < 1 else 1.0


def setc(c, col):
    c.set_source_rgba(*col)


def rrect(c, x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    c.new_sub_path()
    c.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    c.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    c.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    c.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    c.close_path()


def box(c, x, y, w, h, r, fill, stroke=None, lw=4):
    rrect(c, x, y, w, h, r); setc(c, fill)
    if stroke:
        c.fill_preserve(); setc(c, stroke); c.set_line_width(lw); c.stroke()
    else:
        c.fill()


def circle(c, x, y, r, col, stroke=None, lw=4):
    c.new_sub_path(); c.arc(x, y, r, 0, 2 * math.pi)
    setc(c, col)
    if stroke:
        c.fill_preserve(); setc(c, stroke); c.set_line_width(lw); c.stroke()
    else:
        c.fill()


def ellipse(c, x, y, rx, ry, col, stroke=None, lw=4):
    c.save(); c.translate(x, y); c.scale(rx, ry)
    c.new_sub_path(); c.arc(0, 0, 1, 0, 2 * math.pi); c.restore()
    setc(c, col)
    if stroke:
        c.fill_preserve(); setc(c, stroke); c.set_line_width(lw); c.stroke()
    else:
        c.fill()


def line(c, x0, y0, x1, y1, col, lw=4):
    setc(c, col); c.set_line_width(lw); c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.move_to(x0, y0); c.line_to(x1, y1); c.stroke()


def font_for(s, mono):
    if mono and all(ord(ch) < 128 for ch in s):
        return MONO
    return FONT


def text(c, s, x, y, size, col=BLACK, bold=True, align="center", outline=None, ow=6, mono=False, maxw=None):
    c.select_font_face(font_for(s, mono), cairo.FONT_SLANT_NORMAL,
                       cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(size)
    ext = c.text_extents(s)
    if maxw and ext.x_advance > maxw:
        size = size * maxw / ext.x_advance
        c.set_font_size(size); ext = c.text_extents(s)
    x0 = x - ext.x_advance / 2 if align == "center" else (x - ext.x_advance if align == "right" else x)
    c.move_to(x0, y + size * 0.35)
    c.text_path(s)
    if outline:
        setc(c, outline); c.set_line_width(ow); c.set_line_join(cairo.LINE_JOIN_ROUND)
        c.stroke_preserve()
    setc(c, col); c.fill()
    return ext.x_advance


def text_w(c, s, size, bold=True, mono=False):
    c.select_font_face(font_for(s, mono), cairo.FONT_SLANT_NORMAL,
                       cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(size)
    return c.text_extents(s).x_advance


def wrap(c, s, size, maxw):
    lines, cur = [], ""
    for ch in s:
        if text_w(c, cur + ch, size) > maxw and cur:
            lines.append(cur); cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    for i in range(1, len(lines)):
        if lines[i] and lines[i][0] in "，。！？、：；」）":
            lines[i - 1] += lines[i][0]; lines[i] = lines[i][1:]
    # keep latin words together: move a split word to the next line
    for i in range(len(lines) - 1):
        a, b = lines[i], lines[i + 1]
        if a and b and a[-1].isascii() and a[-1].isalnum() and b[0].isascii() and b[0].isalnum():
            j = len(a)
            while j > 0 and a[j - 1].isascii() and (a[j - 1].isalnum() or a[j - 1] in "-_"):
                j -= 1
            if j > 0:
                lines[i], lines[i + 1] = a[:j], a[j:] + b
    return [l for l in lines if l]


def label(c, s, x, y, size=34, bg=WHITE, fg=BLACK, scale=1.0, alpha=1.0, mono=False):
    if scale <= 0.01 or alpha <= 0.01:
        return
    c.save(); c.translate(x, y); c.scale(scale, scale)
    w = text_w(c, s, size, mono=mono) + size * 0.9
    h = size * 1.5
    rrect(c, -w / 2, -h / 2, w, h, h / 2)
    setc(c, (bg[0], bg[1], bg[2], bg[3] * alpha)); c.fill_preserve()
    setc(c, (BLACK[0], BLACK[1], BLACK[2], 0.15 * alpha)); c.set_line_width(3); c.stroke()
    text(c, s, 0, 0, size, (fg[0], fg[1], fg[2], alpha), mono=mono)
    c.restore()


def arrow(c, x0, y0, x1, y1, col, lw=8, head=22, dash=None, t=0):
    setc(c, col); c.set_line_width(lw); c.set_line_cap(cairo.LINE_CAP_ROUND)
    ang = math.atan2(y1 - y0, x1 - x0)
    ex, ey = x1 - math.cos(ang) * head * 0.8, y1 - math.sin(ang) * head * 0.8
    if dash:
        c.set_dash(dash, -t * 60)
    c.move_to(x0, y0); c.line_to(ex, ey); c.stroke(); c.set_dash([])
    c.move_to(x1, y1)
    c.line_to(x1 - math.cos(ang - 0.45) * head, y1 - math.sin(ang - 0.45) * head)
    c.line_to(x1 - math.cos(ang + 0.45) * head, y1 - math.sin(ang + 0.45) * head)
    c.close_path(); c.fill()


def check(c, x, y, s, col=DGREEN, lw=None):
    setc(c, col); c.set_line_width(lw or s * 0.22); c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.set_line_join(cairo.LINE_JOIN_ROUND)
    c.move_to(x - s * 0.5, y); c.line_to(x - s * 0.15, y + s * 0.35); c.line_to(x + s * 0.55, y - s * 0.4); c.stroke()


def cross(c, x, y, s, col=RED, lw=None):
    line(c, x - s / 2, y - s / 2, x + s / 2, y + s / 2, col, lw or s * 0.2)
    line(c, x - s / 2, y + s / 2, x + s / 2, y - s / 2, col, lw or s * 0.2)


def star(c, x, y, r, col, rot=0.0):
    c.save(); c.translate(x, y); c.rotate(rot); c.new_path()
    for i in range(5):
        a = i * 2 * math.pi / 5 - math.pi / 2
        c.line_to(math.cos(a) * r, math.sin(a) * r)
        a2 = a + math.pi / 5
        c.line_to(math.cos(a2) * r * 0.45, math.sin(a2) * r * 0.45)
    c.close_path(); setc(c, col); c.fill(); c.restore()


def bg_grad(c, top, bot):
    g = cairo.LinearGradient(0, 0, 0, H)
    g.add_color_stop_rgba(0, *top); g.add_color_stop_rgba(1, *bot)
    c.set_source(g); c.paint()


def dots_bg(c, top, bot, t, dot=(1, 1, 1, 0.35)):
    bg_grad(c, top, bot)
    setc(c, dot)
    off = math.fmod(t * 8, 60)
    for yy in range(-60, H + 60, 60):
        for xx in range(-60, W + 60, 60):
            sx = xx + (30 if (yy // 60) % 2 else 0) + off
            c.new_sub_path(); c.arc(sx, yy + off * 0.5, 4, 0, 2 * math.pi)
    c.fill()


def sea(c, y, t, amp=8, col1=hexc("74c0fc"), col2=hexc("339af0")):
    c.move_to(0, H)
    for x in range(0, W + 10, 10):
        c.line_to(x, y + math.sin(x / 60 + t * 2.2) * amp + math.sin(x / 23 - t * 3) * amp * 0.3)
    c.line_to(W, H); c.close_path()
    g = cairo.LinearGradient(0, y - amp, 0, H)
    g.add_color_stop_rgba(0, *col1); g.add_color_stop_rgba(1, *col2)
    c.set_source(g); c.fill()


# ---------------------------------------------------------------- characters
def face(c, x, y, r, t, talk=False, blink_off=0.0, cheek=True, eye_col=BLACK, happy=False):
    blink = (math.fmod(t + blink_off, 3.7) < 0.12)
    ex, ey, er = r * 0.36, r * 0.12, r * 0.13
    for sx in (-1, 1):
        if happy:
            c.set_line_width(max(2, r * 0.07)); setc(c, eye_col); c.set_line_cap(cairo.LINE_CAP_ROUND)
            c.new_sub_path(); c.arc(x + sx * ex, y - ey + er * 0.5, er, math.pi * 1.1, math.pi * 1.9); c.stroke()
        elif blink:
            line(c, x + sx * ex - er, y - ey, x + sx * ex + er, y - ey, eye_col, max(2, r * 0.06))
        else:
            circle(c, x + sx * ex, y - ey, er, eye_col)
            circle(c, x + sx * ex + er * 0.35, y - ey - er * 0.35, er * 0.38, WHITE)
    if cheek:
        for sx in (-1, 1):
            ellipse(c, x + sx * r * 0.58, y + r * 0.18, r * 0.15, r * 0.09, PINK)
    mo = (0.5 + 0.5 * math.sin(t * 22)) if talk else 0.0
    if mo > 0.15:
        ellipse(c, x, y + r * 0.28, r * 0.16, r * 0.16 * (0.4 + mo * 0.9), hexc("c2185b"))
    else:
        c.set_line_width(max(2, r * 0.06)); setc(c, eye_col); c.set_line_cap(cairo.LINE_CAP_ROUND)
        c.new_sub_path(); c.arc(x, y + r * 0.12, r * 0.2, 0.15 * math.pi, 0.85 * math.pi); c.stroke()


def potato(c, x, y, s, t, talk=False, wave=False, baton=False, magnifier=False, thumbs=False):
    """小薯: a potato conductor with a headset."""
    c.save(); c.translate(x, y + math.sin(t * 3) * 4 * s); c.scale(s, s)
    # feet
    for sx in (-1, 1):
        ellipse(c, sx * 28, 82, 20, 10, POTATO_LINE)
    # arms (behind body)
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    la = -40 + math.sin(t * 8) * 20 if wave else 40
    line(c, -62, 20, -100, la, POTATO_LINE, 9)
    if baton:
        bx, by = 104, -20 + math.sin(t * 6) * 10
        line(c, 62, 20, bx, by, POTATO_LINE, 9)
        line(c, bx, by, bx + 34, by - 46, WHITE, 6)
        circle(c, bx + 34, by - 46, 6, YELLOW)
    elif thumbs:
        line(c, 62, 20, 100, -10, POTATO_LINE, 9)
        circle(c, 102, -14, 11, POTATO2, POTATO_LINE, 3)
        line(c, 104, -22, 104, -40, POTATO_LINE, 7)
    else:
        line(c, 62, 20, 100, 40, POTATO_LINE, 9)
    # body
    c.save(); c.scale(1.0, 1.12)
    g = cairo.RadialGradient(-20, -30, 10, 0, 0, 80)
    g.add_color_stop_rgba(0, *POTATO1); g.add_color_stop_rgba(1, *POTATO2)
    c.new_sub_path(); c.arc(0, 0, 70, 0, 2 * math.pi); c.restore()
    c.set_source(g); c.fill_preserve(); setc(c, POTATO_LINE); c.set_line_width(5); c.stroke()
    for sx, sy, r in ((-40, -40, 5), (38, -50, 4), (45, 40, 5), (-48, 30, 4), (10, -62, 3)):
        circle(c, sx, sy, r, hexc("b07a43"))
    # headset
    c.set_line_width(8); setc(c, hexc("495057"))
    c.new_sub_path(); c.arc(0, -8, 76, math.pi * 1.08, math.pi * 1.92); c.stroke()
    for sx in (-1, 1):
        box(c, sx * 74 - 11, -30, 22, 34, 9, hexc("ff6b6b"), hexc("c92a2a"), 3)
    c.set_line_width(4); setc(c, hexc("495057"))
    c.move_to(-70, 2); c.curve_to(-70, 40, -50, 50, -26, 46); c.stroke()
    circle(c, -24, 46, 6, hexc("495057"))
    face(c, 4, 6, 56, t, talk)
    if magnifier:
        c.set_line_width(7); setc(c, hexc("495057"))
        line(c, 90, 40, 120, 80, hexc("495057"), 10)
        circle(c, 80, 26, 24, hexc("e7f5ff", 0.7), hexc("495057"), 6)
    c.restore()


def bean(c, x, y, s, t, hat=YELLOW, talk=False, phase=0.0, run=False, happy=False):
    """豆豆工人: a little green bean with a hard hat."""
    bob = abs(math.sin(t * (9 if run else 4) + phase)) * (8 if run else 3)
    c.save(); c.translate(x, y - bob * s); c.scale(s, s)
    for sx in (-1, 1):
        k = math.sin(t * 12 + phase + (0 if sx < 0 else math.pi)) * (8 if run else 0)
        line(c, sx * 12, 34, sx * 14 + k, 50, hexc("2f9e44"), 7)
    ellipse(c, 0, 0, 30, 40, hexc("8ce99a"), hexc("2f9e44"), 4)
    face(c, 0, 4, 26, t, talk, phase, happy=happy)
    # hard hat
    c.new_sub_path(); c.arc(0, -22, 26, math.pi, 2 * math.pi); c.close_path()
    setc(c, hat); c.fill_preserve(); setc(c, hexc("e67700")); c.set_line_width(3); c.stroke()
    box(c, -32, -24, 64, 7, 3, hat, hexc("e67700"), 2)
    c.restore()


def cat(c, x, y, s, t, talk=False, stamp=False):
    """驗收貓: a grey inspector cat with a clipboard."""
    c.save(); c.translate(x, y + math.sin(t * 2.5) * 3 * s); c.scale(s, s)
    ellipse(c, 0, 62, 42, 36, hexc("ced4da"), hexc("868e96"), 4)
    c.set_line_width(7); setc(c, hexc("868e96")); c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.move_to(40, 75); c.curve_to(80, 70, 70, 30, 85 + math.sin(t * 3) * 6, 20); c.stroke()
    for sx in (-1, 1):
        c.move_to(sx * 18, -28); c.line_to(sx * 40, -58); c.line_to(sx * 44, -14); c.close_path()
        setc(c, hexc("ced4da")); c.fill_preserve(); setc(c, hexc("868e96")); c.set_line_width(4); c.stroke()
    circle(c, 0, 0, 44, hexc("dee2e6"), hexc("868e96"), 4)
    face(c, 0, 4, 40, t, talk, 0.9)
    for sx in (-1, 1):
        for dy in (-3, 6):
            line(c, sx * 22, 14 + dy, sx * 48, 10 + dy * 1.6, hexc("868e96"), 2)
    # clipboard
    box(c, -26, 52, 40, 48, 5, hexc("fff3bf"), hexc("e67700"), 3)
    check(c, -6, 76, 22, DGREEN, 4)
    if stamp:
        box(c, 30, 40, 44, 26, 6, RED)
        text(c, "PASS", 52, 53, 13, WHITE)
    c.restore()


def robot(c, x, y, s, t, kind="opus", talk=False, ok=False):
    """模型機器人: Opus wears glasses (thinker), Grok wears sneakers (fast)."""
    col = hexc("d0bfff") if kind == "opus" else hexc("96f2d7")
    edge = hexc("7048e8") if kind == "opus" else hexc("0ca678")
    c.save(); c.translate(x, y + math.sin(t * 2.2 + (0 if kind == "opus" else 1)) * 4 * s); c.scale(s, s)
    line(c, 0, -62, 0, -84, edge, 4); circle(c, 0, -88, 7, YELLOW, edge, 2)
    # legs / shoes
    for sx in (-1, 1):
        line(c, sx * 18, 60, sx * 18, 86, edge, 8)
        if kind == "grok":
            box(c, sx * 18 - 16, 82, 34, 14, 7, RED, hexc("c92a2a"), 2)
            line(c, sx * 18 - 8, 89, sx * 18 + 8, 89, WHITE, 2)
        else:
            ellipse(c, sx * 18, 88, 13, 6, edge)
    box(c, -42, 6, 84, 58, 14, col, edge, 4)
    circle(c, 0, 34, 10, YELLOW if kind == "opus" else hexc("ffa8a8"))
    box(c, -55, -62, 110, 72, 22, col, edge, 4)
    box(c, -42, -50, 84, 48, 14, hexc("212529"))
    blink = math.fmod(t + (0.4 if kind == "grok" else 0), 3.3) < 0.12
    for sx in (-1, 1):
        if blink:
            line(c, sx * 18 - 7, -28, sx * 18 + 7, -28, hexc("8ce99a"), 3)
        else:
            circle(c, sx * 18, -28, 7, hexc("8ce99a"))
        if kind == "opus":
            circle(c, sx * 18, -28, 13, (0, 0, 0, 0), WHITE, 3)
    if kind == "opus":
        line(c, -5, -28, 5, -28, WHITE, 3)
    mo = (0.5 + 0.5 * math.sin(t * 20)) if talk else 0
    box(c, -10, -14, 20, 3 + mo * 6, 2, hexc("8ce99a"))
    # arms
    if ok:
        line(c, 42, 20, 70, -20, edge, 7)
        circle(c, 74, -28, 11, (0, 0, 0, 0), edge, 4)
    else:
        line(c, 42, 20, 62, 50, edge, 7)
    line(c, -42, 20, -62, 50, edge, 7)
    c.restore()


def car(c, x, y, s, t, dizzy=False):
    c.save(); c.translate(x, y); c.scale(s, s)
    box(c, -80, -40, 160, 50, 18, hexc("ff8787"), hexc("c92a2a"), 4)
    box(c, -45, -72, 90, 40, 16, hexc("ffc9c9"), hexc("c92a2a"), 4)
    box(c, -34, -64, 30, 24, 6, hexc("e7f5ff"))
    box(c, 4, -64, 30, 24, 6, hexc("e7f5ff"))
    for sx in (-1, 1):
        circle(c, sx * 50, 12, 20, hexc("343a40")); circle(c, sx * 50, 12, 8, GREY)
    if dizzy:
        for k in range(3):
            a = t * 4 + k * 2.1
            star(c, math.cos(a) * 60, -95 + math.sin(a) * 14, 12, YELLOW, t * 3)
    face(c, 55, -16, 22, t, False, cheek=False)
    c.restore()


# ---------------------------------------------------------------- props & icons
def terminal(c, x, y, w, h, rows, p=1.0, title="terminal", size=22):
    """rows: list of (text, color) or text."""
    if p <= 0.01:
        return
    c.save(); c.translate(x + w / 2, y + h / 2); c.scale(p, p); c.translate(-w / 2, -h / 2)
    box(c, 0, 0, w, h, 16, hexc("1f2335"), hexc("495057"), 3)
    rrect(c, 0, 0, w, 34, 16); setc(c, hexc("343a40")); c.fill()
    c.rectangle(0, 20, w, 14); c.fill()
    for i, col in enumerate(("ff6b6b", "ffd43b", "69db7c")):
        circle(c, 22 + i * 22, 17, 7, hexc(col))
    text(c, title, w / 2, 17, 16, hexc("ced4da"), bold=False, mono=True)
    for i, r in enumerate(rows):
        s, col = (r, hexc("e9ecef")) if isinstance(r, str) else r
        text(c, s, 20, 56 + i * (size * 1.45), size, col, bold=False, align="left", mono=True, maxw=w - 40)
    c.restore()


def card(c, x, y, w, h, title, body=None, col=WHITE, edge=hexc("dee2e6"), p=1.0, tsize=28, bsize=22, tcol=BLACK):
    if p <= 0.01:
        return
    c.save(); c.translate(x + w / 2, y + h / 2); c.scale(p, p); c.translate(-w / 2, -h / 2)
    box(c, 0, 0, w, h, 20, col, edge, 5)
    if body:
        text(c, title, w / 2, 40, tsize, tcol, maxw=w - 30)
        for i, b in enumerate(body):
            text(c, b, w / 2, 40 + tsize * 0.9 + 14 + i * bsize * 1.45, bsize, hexc("495057"), bold=False, maxw=w - 30)
    else:
        text(c, title, w / 2, h / 2, tsize, tcol, maxw=w - 30)
    c.restore()


def sign(c, s, x, y, p, size=34):
    """wooden island-rule sign"""
    if p <= 0.01:
        return
    c.save(); c.translate(x, y); c.scale(p, p)
    w = text_w(c, s, size) + 80
    line(c, -w / 2 + 40, 0, -w / 2 + 40, 70, hexc("8d5524"), 12)
    line(c, w / 2 - 40, 0, w / 2 - 40, 70, hexc("8d5524"), 12)
    box(c, -w / 2, -38, w, 76, 14, WOOD, hexc("8d5524"), 5)
    for k in (-14, 14):
        line(c, -w / 2 + 14, k, -w / 2 + 40, k, hexc("a0703c"), 2)
    text(c, s, 0, 0, size, WHITE, outline=hexc("8d5524"), ow=6)
    c.restore()


def balloon(c, x, y, r, col, s, t, popped=0.0):
    if popped > 0:
        if popped < 1:
            for k in range(8):
                a = k * math.pi / 4
                d = r * (0.6 + popped * 1.2)
                line(c, x + math.cos(a) * d * 0.6, y + math.sin(a) * d * 0.6, x + math.cos(a) * d, y + math.sin(a) * d,
                     (col[0], col[1], col[2], 1 - popped), 5)
        text(c, s, x, y + 8, 22, (0.5, 0.5, 0.55, 1), bold=True)
        cross(c, x, y - 30, 30, RED)
        return
    yy = y + math.sin(t * 2 + x) * 6
    c.set_line_width(2); setc(c, GREY); c.move_to(x, yy + r * 1.15)
    c.curve_to(x - 10, yy + r * 1.6, x + 10, yy + r * 1.9, x, yy + r * 2.3); c.stroke()
    ellipse(c, x, yy, r, r * 1.15, col, hexc("ffffff", 0.6), 3)
    ellipse(c, x - r * 0.35, yy - r * 0.45, r * 0.18, r * 0.28, (1, 1, 1, 0.6))
    for i, part in enumerate(wrap(c, s, 22, r * 1.6)):
        text(c, part, x, yy - 10 + i * 28, 22, WHITE)


def mailbox(c, x, y, n, s=1.0):
    c.save(); c.translate(x, y); c.scale(s, s)
    line(c, 0, 20, 0, 90, hexc("8d5524"), 12)
    box(c, -60, -50, 120, 70, 30, hexc("4dabf7"), hexc("1971c2"), 5)
    line(c, 60, -40, 60, -80, hexc("c92a2a"), 5)
    box(c, 60, -84, 26, 18, 3, RED)
    for k in range(n):
        xx = -40 + k * 34
        box(c, xx - 22, -96 - k * 6, 50, 34, 4, WHITE, hexc("868e96"), 3)
        c.set_line_width(2); setc(c, hexc("868e96"))
        c.move_to(xx - 22, -96 - k * 6); c.line_to(xx + 3, -78 - k * 6); c.line_to(xx + 28, -96 - k * 6); c.stroke()
    c.restore()


def house(c, x, y, s, col, roof, crown=False):
    c.save(); c.translate(x, y); c.scale(s, s)
    box(c, -50, -40, 100, 80, 6, col, hexc("495057"), 4)
    c.move_to(-64, -36); c.line_to(0, -92); c.line_to(64, -36); c.close_path()
    setc(c, roof); c.fill_preserve(); setc(c, hexc("495057")); c.set_line_width(4); c.stroke()
    box(c, -14, 0, 28, 40, 4, hexc("8d5524"))
    box(c, -42, -24, 22, 20, 3, hexc("e7f5ff"), hexc("495057"), 2)
    box(c, 20, -24, 22, 20, 3, hexc("e7f5ff"), hexc("495057"), 2)
    if crown:
        c.move_to(-26, -100); c.line_to(-26, -126); c.line_to(-13, -112); c.line_to(0, -132)
        c.line_to(13, -112); c.line_to(26, -126); c.line_to(26, -100); c.close_path()
        setc(c, YELLOW); c.fill_preserve(); setc(c, hexc("f08c00")); c.set_line_width(3); c.stroke()
    c.restore()


def icon(c, name, x, y, s, t):
    """23 playbook icons + a few extras, drawn in a ~100px box centered at (x, y)."""
    c.save(); c.translate(x, y); c.scale(s, s)
    dk = hexc("495057")
    if name == "magnifier":
        line(c, 18, 18, 46, 46, dk, 12)
        circle(c, -6, -6, 32, hexc("e7f5ff"), dk, 7)
        circle(c, -14, -14, 8, (1, 1, 1, 0.9))
    elif name == "bugnet":
        line(c, -40, 46, 4, 2, hexc("8d5524"), 7)
        circle(c, 18, -16, 28, hexc("ffffff", 0.5), dk, 5)
        c.set_line_width(2); setc(c, GREY)
        for k in range(-2, 3):
            c.move_to(18 + k * 10, -42); c.line_to(18 + k * 10, 10); c.stroke()
        ellipse(c, 18, -12, 10, 13, hexc("2b2b40"))
        circle(c, 18, -28, 6, hexc("2b2b40"))
        for sy in (-14, -6, 2):
            line(c, 6, sy, -2, sy - 4, BLACK, 2); line(c, 30, sy, 38, sy - 4, BLACK, 2)
    elif name == "stopwatch":
        circle(c, 0, 6, 40, WHITE, dk, 6)
        box(c, -9, -46, 18, 12, 3, dk)
        a = -math.pi / 2 + t * 3
        line(c, 0, 6, math.cos(a) * 30, 6 + math.sin(a) * 30, RED, 5)
        circle(c, 0, 6, 5, dk)
    elif name == "stethoscope":
        box(c, -44, -30, 88, 60, 10, hexc("1f2335"))
        setc(c, hexc("69db7c")); c.set_line_width(4); c.move_to(-38, 0)
        for k in range(0, 77, 4):
            xx = -38 + k
            ph = math.fmod(k / 76 - t * 0.6, 1.0)
            c.line_to(xx, -22 * math.exp(-((ph - 0.5) ** 2) * 200) + 12 * math.exp(-((ph - 0.55) ** 2) * 300))
        c.stroke()
        c.set_line_width(5); setc(c, dk); c.move_to(-30, 34); c.curve_to(-30, 56, 30, 56, 30, 40); c.stroke()
        circle(c, 30, 40, 9, GREY, dk, 3)
    elif name == "evidence":
        box(c, -38, -44, 54, 64, 6, hexc("fff3bf", 0.9), hexc("e67700"), 3)
        text(c, ".prof", -11, -14, 13, hexc("e67700"), mono=True)
        box(c, -6, -6, 50, 44, 4, WHITE, hexc("1971c2"), 3)
        for k in range(1, 3):
            line(c, -6, -6 + k * 14, 44, -6 + k * 14, hexc("1971c2"), 2)
        line(c, 12, -6, 12, 38, hexc("1971c2"), 2)
    elif name == "blocks":
        for (bx, by, col) in ((-40, 10, RED), (0, 10, BLUE), (-20, -28, YELLOW), (24, -28, GREEN)):
            box(c, bx - 2, by - 2, 38, 38, 6, col, dk, 3)
            circle(c, bx + 17, by + 17, 6, (1, 1, 1, 0.5))
    elif name == "movebox":
        box(c, -44, -30, 88, 64, 6, hexc("e0b07a"), hexc("8d5524"), 4)
        box(c, -50, -10, 100, 18, 4, hexc("ffe066"), hexc("f08c00"), 2)
        text(c, "行為鎖定", 0, -1, 14, hexc("c92a2a"))
    elif name == "clay":
        for k, col in enumerate((hexc("ffa8a8"), hexc("a5d8ff"), hexc("b2f2bb"))):
            ellipse(c, -34 + k * 34, -8 + (k % 2) * 6, 16, 20, col, dk, 3)
        box(c, -40, 26, 80, 20, 10, hexc("dee2e6"), dk, 3)
        circle(c, -26 + (math.floor(t) % 3) * 26, 36, 9, PURPLE)
    elif name == "spotdiff":
        for k in (-1, 1):
            box(c, k * 25 - 22, -26, 44, 52, 4, WHITE, dk, 3)
            circle(c, k * 25, -6, 9, BLUE)
            box(c, k * 25 - 14, 8, 28, 8, 2, GREEN)
        circle(c, 28, 12, 10, (0, 0, 0, 0), RED, 4)
    elif name == "mountain":
        c.move_to(-48, 40); c.line_to(-8, -30); c.line_to(10, -4); c.line_to(24, -20); c.line_to(52, 40); c.close_path()
        setc(c, hexc("8ce99a")); c.fill_preserve(); setc(c, DGREEN); c.set_line_width(3); c.stroke()
        line(c, -8, -30, -8, -56, dk, 3)
        c.move_to(-8, -56); c.line_to(14, -49); c.line_to(-8, -42); c.close_path(); setc(c, RED); c.fill()
        circle(c, -26 + math.fmod(t * 8, 18), 6 - math.fmod(t * 8, 18) * 1.6, 7, POTATO2)
    elif name == "gift":
        for k in range(3):
            yy = 26 - k * 24
            box(c, -40 + k * 8, yy - 12, 80 - k * 16, 24, 4, (BLUE, PURPLE, RED)[k], dk, 3)
            line(c, 0, yy - 12, 0, yy + 12, YELLOW, 4)
        c.set_line_width(4); setc(c, YELLOW)
        c.new_sub_path(); c.arc(-8, -54, 8, 0, 2 * math.pi); c.stroke()
        c.new_sub_path(); c.arc(8, -54, 8, 0, 2 * math.pi); c.stroke()
    elif name == "stroller":
        c.new_sub_path(); c.arc(0, 0, 40, math.pi, 2 * math.pi); c.close_path()
        setc(c, hexc("ffc9c9")); c.fill_preserve(); setc(c, dk); c.set_line_width(3); c.stroke()
        c.move_to(-40, 0); c.line_to(0, 0); c.line_to(0, -40); c.close_path(); setc(c, hexc("ff8787")); c.fill()
        line(c, 40, 0, 56, -26, dk, 4)
        for sx in (-24, 24):
            circle(c, sx, 22, 12, dk); circle(c, sx, 22, 4, GREY)
        for k, col in enumerate((RED, YELLOW, GREEN)):
            circle(c, -20 + k * 20, -54, 7, col if math.fmod(t, 3) >= k else GREY)
    elif name == "stamp":
        cat(c, -6, -12, 0.55, t, stamp=True)
    elif name == "finish":
        for k in range(2):
            line(c, -46 + k * 92, 44, -46 + k * 92, -40, dk, 5)
        for i in range(6):
            for j in range(2):
                box(c, -46 + i * 15.3, -40 + j * 12, 15.3, 12, 0, BLACK if (i + j) % 2 else WHITE)
        text(c, "測試全過", 0, 10, 18, DGREEN)
    elif name == "blueprint":
        box(c, -46, -36, 92, 72, 4, hexc("1c7ed6"), hexc("1864ab"), 3)
        c.set_line_width(2); setc(c, (1, 1, 1, 0.8))
        c.rectangle(-34, -24, 30, 22); c.stroke(); c.rectangle(6, -24, 28, 46); c.stroke()
        c.rectangle(-34, 6, 30, 16); c.stroke()
        circle(c, 34, 30, 10, hexc("ffd43b") if math.fmod(t, 1) < 0.5 else hexc("e67700"))
    elif name == "orchestra":
        for i in range(4):
            for j in range(2):
                bean(c, -42 + i * 28, -4 + j * 30, 0.32, t, hat=(YELLOW, BLUE, RED, GREEN)[i], phase=i + j)
        line(c, 0, -40, 22, -60, WHITE, 4)
    elif name == "autocar":
        car(c, -6, 14, 0.42, t)
        circle(c, 34, -32, 16, RED, hexc("c92a2a"), 3)
        text(c, "停", 34, -32, 16, WHITE)
    elif name == "parking":
        box(c, -46, -40, 92, 80, 8, hexc("e7f5ff"), hexc("1971c2"), 3)
        text(c, "P", -24, -14, 34, hexc("1971c2"))
        car(c, 10, 22, 0.32, t)
        c.set_line_width(3); c.set_dash([6, 5]); setc(c, hexc("1971c2"))
        c.move_to(-46, 0); c.line_to(46, 0); c.stroke(); c.set_dash([])
    elif name == "baton":
        c.save(); c.rotate(-0.5)
        box(c, -40, -9, 80, 18, 9, ORANGE, hexc("e8590c"), 3)
        c.restore()
        for k in range(3):
            line(c, -46, -20 + k * 14, -60, -20 + k * 14, GREY, 3)
    elif name == "savepoint":
        line(c, -30, 40, -30, -42, dk, 4)
        c.move_to(-30, -42); c.line_to(6, -32); c.line_to(-30, -20); c.close_path(); setc(c, GREEN); c.fill()
        box(c, -6, 4, 50, 36, 4, hexc("e0b07a"), hexc("8d5524"), 3)
        text(c, "wip:", 19, 22, 15, hexc("8d5524"), mono=True)
    elif name == "vacuum":
        circle(c, 0, 10, 36, hexc("dee2e6"), dk, 4)
        circle(c, 0, 10, 14, hexc("74c0fc"))
        box(c, -40, -48, 80, 14, 7, hexc("e9ecef"), dk, 2)
        f = 0.5 + 0.5 * math.sin(t)
        box(c, -38, -46, 76 * f, 10, 5, GREEN if f > 0.5 else RED)
    elif name == "recipe":
        box(c, -42, -44, 84, 88, 6, WHITE, dk, 3)
        for k in range(5):
            line(c, -30, -28 + k * 14, 30 - (k % 2) * 16, -28 + k * 14, GREY, 3)
        line(c, -34, -14, 34, -14, RED, 4); line(c, -34, 14, 30, 14, RED, 4)
    elif name == "blindtest":
        for k in range(3):
            bean(c, -36 + k * 36, 4, 0.42, t, hat=(YELLOW, BLUE, RED)[k], phase=k)
            box(c, -36 + k * 36 - 13, -6, 26, 7, 3, BLACK)
        box(c, 20, -54, 34, 24, 4, WHITE, dk, 2)
        text(c, "9.5", 37, -42, 14, PURPLE)
    elif name == "cake":
        for k, col in enumerate((hexc("ffc9c9"), hexc("ffe066"), hexc("a5d8ff"), hexc("b2f2bb"))):
            box(c, -44 + k * 6, 26 - k * 20, 88 - k * 12, 20, 6, col, dk, 2)
    elif name == "lights":
        for k in range(7):
            circle(c, -45 + k * 15, 0, 6, YELLOW, hexc("f08c00"), 2)
    elif name == "map":
        box(c, -46, -36, 92, 72, 6, hexc("ffec99"), hexc("e67700"), 3)
        for (ix, iy) in ((-24, -14), (14, -18), (-10, 12), (24, 14), (-30, 18)):
            ellipse(c, ix, iy, 9, 6, hexc("8ce99a"))
    elif name == "feed":
        box(c, -40, -40, 80, 80, 14, ORANGE, hexc("e8590c"), 3)
        circle(c, -20, 20, 7, WHITE)
        c.set_line_width(7); setc(c, WHITE)
        c.new_sub_path(); c.arc(-20, 20, 24, -math.pi / 2, 0); c.stroke()
        c.new_sub_path(); c.arc(-20, 20, 42, -math.pi / 2, 0); c.stroke()
    c.restore()


# ---------------------------------------------------------------- scene helpers
def cur_line(seg, t):
    idx, speaking = -1, False
    for i, ln in enumerate(seg["lines"]):
        if t >= ln["start"] - 0.05:
            idx = i
            speaking = t <= ln["end"]
    return idx, speaking


def lt(seg, i, t):
    """seconds since line i started"""
    return t - seg["lines"][i]["start"]


def lfrac(seg, i, t):
    ln = seg["lines"][i]
    return (t - ln["start"]) / max(0.1, ln["end"] - ln["start"])


def appear(seg, i, t, d=0.5, idx=None):
    """pop-in factor for something that appears with line i and stays"""
    return pop(lt(seg, i, t) / d)


def only(seg, i, t, idx, d=0.5):
    """pop-in factor for something shown only while line i is current"""
    return pop(lt(seg, i, t) / d) if idx == i else 0.0


def title_banner(c, s, t0, t, y=92, size=48, bg=YELLOW, fg=BLACK):
    label(c, s, W / 2, y, size, bg=bg, fg=fg, scale=pop((t - t0) / 0.6))


# ---------------------------------------------------------------- scenes
def s00_intro(c, seg, t):
    idx, speaking = cur_line(seg, t)
    dots_bg(c, hexc("fff0f6"), hexc("ffe8cc"), t)
    # title
    p = pop((t - seg["start"] - 0.2) / 0.8)
    c.save(); c.translate(W / 2, 110 + math.sin(t * 2) * 5); c.scale(p, p)
    text(c, "小薯指揮官的 pstack 大冒險", 0, 0, 64, hexc("e8590c"), outline=WHITE, ow=14)
    c.restore()
    # road
    box(c, -20, 430, W + 40, 120, 0, hexc("495057"))
    c.set_line_width(6); setc(c, WHITE); c.set_dash([40, 30], -t * 200)
    c.move_to(0, 490); c.line_to(W, 490); c.stroke(); c.set_dash([])
    for k in range(6):
        text(c, ("if", "for", "{ }", "=>", "def", "()")[k], 80 + k * 210, 470, 20, hexc("ced4da"), mono=True)
    if idx <= 0:
        pp = pop(lt(seg, 0, t) / 0.7)
        if pp > 0:
            potato(c, W / 2, 330 + (1 - pp) * 300, 1.25, t, talk=speaking, wave=True)
            label(c, "pstack 總指揮", W / 2 + 200, 230, 30, bg=WHITE, scale=pp)
    elif idx == 1:
        L = seg["lines"][1]
        f = (t - L["start"]) / max(0.1, L["end"] - L["start"])
        wall_x = 1000
        cx = min(wall_x - 90, -100 + f * 2.2 * (wall_x + 10))
        crashed = cx >= wall_x - 90
        for k in range(4):
            for j in range(3):
                box(c, wall_x + (j % 2) * 20, 300 + k * 36 + 0, 80, 34, 3, hexc("e8590c"), hexc("a33e00"), 3)
        if crashed:
            car(c, cx, 440, 1.0, t, dizzy=True)
            label(c, "撞牆！沒驗證", 760, 250, 36, bg=hexc("ffc9c9"), fg=hexc("c92a2a"),
                  scale=pop((f - (wall_x - 90 + 100) / (2.2 * (wall_x + 10))) / 0.08))
        else:
            car(c, cx, 440, 1.0, t)
            for k in range(3):
                line(c, cx - 110 - k * 30, 400 + k * 15, cx - 160 - k * 30, 400 + k * 15, hexc("adb5bd"), 5)
        if f > 0.25:
            label(c, "完成！", cx + 20 if not crashed else cx, 300, 34, bg=WHITE, scale=1 if not crashed else 0.85)
        potato(c, 160, 330, 0.7, t, talk=speaking)
    else:
        pp = pop(lt(seg, 2, t) / 0.6)
        potato(c, 260, 360, 1.05, t, talk=speaking, baton=True)
        c.save(); c.translate(800, 300); c.scale(pp, pp)
        box(c, -330, -80, 660, 160, 40, WHITE, hexc("e8590c"), 8)
        text(c, "想走得快，", 0, -28, 54, hexc("e8590c"))
        text(c, "先走得深", 0, 40, 54, hexc("1971c2"))
        c.restore()


def s01_what(c, seg, t):
    idx, speaking = cur_line(seg, t)
    dots_bg(c, hexc("e7f5ff"), hexc("f3f0ff"), t)
    # cake (layers appear during line 1)
    layers = [("24 條原則", hexc("ffc9c9")), ("一組技能", hexc("ffe066")), ("23 本劇本", hexc("a5d8ff")),
              ("子代理", hexc("b2f2bb"))]
    cx, base = 330, 520
    for k, (nm, col) in enumerate(layers):
        if idx < 1:
            break
        f = lfrac(seg, 1, t)
        p = pop((f - 0.12 - k * 0.2) / 0.12) if idx == 1 else 1.0
        if p <= 0.01:
            continue
        w = 400 - k * 50
        y = base - (k + 1) * 78 + (1 - p) * -60
        box(c, cx - w / 2, y, w, 70, 18, col, hexc("495057"), 4)
        for d in range(5):
            circle(c, cx - w / 2 + 30 + d * (w - 60) / 4, y + 4, 9, (1, 1, 1, 0.9))
        text(c, nm, cx, y + 38, 30)
        if k == 3 and p > 0.9:
            for b in range(3):
                bean(c, cx - 60 + b * 60, y - 42, 0.6, t, hat=(YELLOW, BLUE, RED)[b], phase=b)
    if idx < 1:
        potato(c, 330, 380, 1.0, t, talk=speaking)
    else:
        potato(c, 1225, 600, 0.4, t, talk=speaking)
    # right side cards
    rx = 650
    if idx >= 0:
        card(c, rx, 120, 560, 130, "pstack", ["給 AI 寫程式用的工作方法", "作者：poteto（React 核心團隊）"],
             p=appear(seg, 0, t), tsize=40, bsize=24, tcol=hexc("1971c2"))
    if idx >= 2:
        terminal(c, rx, 280, 560, 150, [("# Claude Code", hexc("868e96")),
                                        ("/plugin install pstack@cursor-plugins", hexc("e9ecef")),
                                        ("/pstack:poteto-mode", hexc("ffd43b"))],
                 p=appear(seg, 2, t), title="Claude Code")
    if idx >= 3:
        p = appear(seg, 3, t)
        card(c, rx + 60, 460, 440, 90, "最好的規格 ＝ 程式碼", None, col=hexc("fff3bf"), edge=hexc("f08c00"), p=p, tsize=32)


def s02_setup(c, seg, t):
    idx, speaking = cur_line(seg, t)
    dots_bg(c, hexc("f8f0fc"), hexc("e6fcf5"), t)
    terminal(c, 60, 110, 420, 90, [("/setup-pstack", hexc("ffd43b"))], p=appear(seg, 0, t), title="first run", size=30)
    # budget dial
    if idx >= 1:
        p = appear(seg, 1, t)
        c.save(); c.translate(270, 390); c.scale(p, p)
        circle(c, 0, 0, 120, WHITE, hexc("495057"), 6)
        opts = ["small", "medium", "large", "unlimited"]
        for k, o in enumerate(opts):
            a = math.pi + (k + 0.5) * math.pi / 4
            circle(c, math.cos(a) * 92, math.sin(a) * 92, 9, (GREEN, YELLOW, ORANGE, RED)[k])
            text(c, o, math.cos(a) * 175, math.sin(a) * 150 - 6, 20, hexc("495057"))
        f = lfrac(seg, 1, t) if idx == 1 else 1.0
        a = math.pi + (0.5 + (min(3.0, f * 5.0) if f < 0.6 else 3.0 - (f - 0.6) * 2.5)) * math.pi / 4 if idx == 1 else math.pi + 2.5 * math.pi / 4
        line(c, 0, 0, math.cos(a) * 80, math.sin(a) * 80, hexc("e8590c"), 8)
        circle(c, 0, 0, 12, hexc("495057"))
        text(c, "思考預算", 0, 50, 28)
        c.restore()
    # robots + role cards
    if idx >= 2:
        p = appear(seg, 2, t)
        f = lfrac(seg, 2, t) if idx == 2 else 1.0
        for k, (kind, nm, roles, rx) in enumerate((("opus", "Opus 思考型", ["判斷", "寫文件", "最難的改動"], 760),
                                                    ("grok", "Grok 快手型", ["寫功能", "修 bug", "平行工作"], 1080))):
            c.save(); c.translate(rx, 400); c.scale(p, p)
            robot(c, 0, 0, 1.15, t, kind, talk=False)
            label(c, nm, 0, 140, 26, bg=WHITE)
            c.restore()
            for j, r in enumerate(roles):
                st = (0.08 + j * 0.1) if k == 0 else (0.5 + j * 0.1)
                q = ease((f - st) / 0.12)
                if q <= 0:
                    continue
                sx, sy = 620, 150 + j * 52
                tx, ty = rx - 170 + k * 5, 320 + j * 48
                x = sx + (tx - sx) * q; y = sy + (ty - sy) * q - math.sin(q * math.pi) * 60
                label(c, r, x, y, 22, bg=hexc("fff3bf") if k == 0 else hexc("d3f9d8"))
    if idx >= 3:
        p = appear(seg, 3, t)
        blink = 0.75 + 0.25 * math.sin(t * 8)
        label(c, "+ 開新對話，設定才生效", 270, 640 - 70, 28, bg=(1, 0.83, 0.23, blink), scale=p)
    potato(c, 1190, 110, 0.42, t, talk=speaking)


STEPS = ["重講目標", "讀原則", "選劇本", "抄進待辦", "叫技能", "派豆豆", "驗證＋PR"]


def s03_poteto_mode(c, seg, t):
    idx, speaking = cur_line(seg, t)
    dots_bg(c, hexc("fff9db"), hexc("fff0f6"), t)
    # step lit index from line index
    lit = 0
    if idx >= 1: lit = 1
    if idx >= 2: lit = 2 + (1 if lfrac(seg, 2, t) > 0.45 or idx > 2 else 0)
    if idx >= 3: lit = 4
    if idx >= 4: lit = 5
    if idx >= 5: lit = 6
    if idx >= 7: lit = 7
    # path of 7 lights
    xs = [140 + k * 166 for k in range(7)]
    y0 = 190
    c.set_line_width(10); setc(c, hexc("e9ecef")); c.move_to(xs[0], y0); c.line_to(xs[-1], y0); c.stroke()
    if lit > 1:
        c.set_line_width(10); setc(c, YELLOW); c.move_to(xs[0], y0); c.line_to(xs[lit - 1], y0); c.stroke()
    for k, x in enumerate(xs):
        on = k < lit
        cur = k == lit - 1
        r = 30 + (4 * math.sin(t * 6) if cur else 0)
        circle(c, x, y0, r, YELLOW if on else WHITE, hexc("f08c00") if on else GREY, 5)
        text(c, str(k + 1), x, y0 - 2, 28, hexc("e8590c") if on else GREY)
        text(c, STEPS[k], x, y0 + 52, 22, BLACK if on else GREY)
    # conductor walks along
    px = xs[max(0, lit - 1)] if lit else 60
    potato(c, px, 92, 0.42, t, talk=speaking, baton=True)
    # detail panel for current step
    box(c, 90, 290, W - 180, 270, 26, WHITE, hexc("ffd43b"), 5)
    if idx <= 0:
        text(c, "總指揮的 7 個步驟", W / 2, 425, 50, hexc("e8590c"))
        return
    if lit == 1:
        p = appear(seg, 1, t)
        card(c, 150, 320, 470, 200, "目標", ["用自己的話重講一次", "最小需要的改動是？"], col=hexc("e7f5ff"), p=p, tsize=36, bsize=30)
        card(c, 660, 320, 470, 200, "證據說不該改？", ["那就直接說：不改"], col=hexc("fff5f5"), edge=hexc("ffa8a8"),
             p=pop((lfrac(seg, 1, t) - 0.5) / 0.1), tsize=36, bsize=30)
    elif lit in (2, 3):
        for k in range(5):
            ix = 170 + k * 70
            ellipse(c, ix, 420, 28, 28, (hexc("ffc9c9"), hexc("ffe066"), hexc("a5d8ff"), hexc("b2f2bb"),
                                         hexc("d0bfff"))[k], hexc("495057"), 3)
            star(c, ix, 420, 12, WHITE)
        text(c, "讀相關原則", 310, 490, 28)
        if lit == 3:
            p = pop((lfrac(seg, 2, t) - 0.45) / 0.1) if idx == 2 else 1
            c.save(); c.translate(850, 425); c.scale(p, p)
            for k in range(5):
                box(c, -200 + k * 80, -70 + (0 if k != 2 else -20), 64, 110, 6,
                    (hexc("4dabf7"), hexc("ff8787"), hexc("ffd43b"), hexc("69db7c"), hexc("b197fc"))[k], hexc("495057"), 3)
            text(c, "23 本劇本挑 1 本", 0, 80, 28)
            c.restore()
    elif lit == 4:
        rows = [("1. 重現問題", True), ("2. 找出原因", True), ("3. 寫失敗測試（跳過：太貴，改用手動重現）", False),
                ("4. 修正", True), ("5. 同處驗證", True)]
        f = lfrac(seg, 3, t)
        for k, (r, keep) in enumerate(rows):
            p = pop((f - k * 0.12) / 0.1)
            if p <= 0:
                continue
            y = 330 + k * 44
            box(c, 170, y + 2, 26, 26, 5, WHITE, hexc("495057"), 3)
            if keep:
                check(c, 183, y + 15, 20, DGREEN, 4)
            text(c, r, 214, y + 15, 26, BLACK if keep else GREY, align="left")
            if not keep:
                line(c, 214, y + 15, 214 + text_w(c, r, 26), y + 15, GREY, 2)
        text(c, "跳過也要留著＋寫理由", 960, 425, 30, hexc("e8590c"))
    elif lit == 5:
        f = lfrac(seg, 4, t)
        for k, (nm, why, col) in enumerate((("architect", "跨函式的設計", hexc("d0bfff")),
                                            ("interrogate", "有爭議的設計", hexc("ffc9c9")),
                                            ("unslop", "寫文字去廢話", hexc("d3f9d8")))):
            card(c, 150 + k * 340, 340, 300, 170, nm, [why], col=col, p=pop((f - 0.15 - k * 0.25) / 0.1), tsize=34,
                 bsize=26)
    elif lit == 6:
        if idx == 5:
            f = lfrac(seg, 5, t)
            for k in range(3):
                bx = 200 + ((f * 900 + k * 160) % 900)
                bean(c, bx, 430, 0.9, t, hat=(YELLOW, BLUE, RED)[k], run=True, phase=k)
                box(c, bx - 40, 360, 80, 28, 4, hexc("fff3bf"), hexc("e67700"), 2)
                text(c, "src/a.ts", bx, 374, 14, hexc("e67700"), mono=True)
            label(c, "只給檔案位置", 300, 330, 26, bg=hexc("fff3bf"))
            label(c, "每個角色指定模型", 960, 330, 26, bg=hexc("e7f5ff"))
        else:
            terminal(c, 520, 315, 560, 220, [("  feed.ts", hexc("868e96")), ("- if (fmt === 'rss') {", hexc("ff8787")),
                                             ("+ const out = FORMATS[fmt]", hexc("69db7c")),
                                             ("+ return out(items)", hexc("69db7c"))], p=appear(seg, 6, t),
                     title="git diff")
            potato(c, 330, 440, 0.9, t, talk=speaking, magnifier=True)
            label(c, "豆豆說好了不算數", 330, 330, 28, bg=hexc("ffc9c9"), fg=hexc("c92a2a"), scale=appear(seg, 6, t))
    elif lit == 7:
        p = appear(seg, 7, t)
        c.save(); c.translate(W / 2, 425); c.scale(p, p)
        circle(c, -220, 0, 80, hexc("d3f9d8"), DGREEN, 6); check(c, -220, 0, 80, DGREEN)
        text(c, "真實環境驗證", -220, 110, 28)
        arrow(c, -110, 0, 90, 0, hexc("495057"), 8, 26)
        icon(c, "gift", 220, 0, 1.4, t)
        text(c, "開 PR", 220, 110, 28)
        c.restore()


def island_shape(c, x, y, rx, ry, col):
    ellipse(c, x, y + 8, rx * 1.05, ry * 1.1, hexc("ffffff", 0.6))
    ellipse(c, x, y, rx, ry, hexc("ffe8a3"), hexc("e0b05c"), 3)
    ellipse(c, x, y - ry * 0.25, rx * 0.75, ry * 0.6, col)


def palm(c, x, y, s, t):
    c.save(); c.translate(x, y); c.scale(s, s)
    c.set_line_width(10); setc(c, hexc("8d5524")); c.move_to(0, 0); c.curve_to(6, -30, 0, -60, 10, -90); c.stroke()
    for k in range(5):
        a = -math.pi / 2 + (k - 2) * 0.55 + math.sin(t * 2 + k) * 0.05
        c.move_to(10, -90); c.curve_to(10 + math.cos(a) * 30, -90 + math.sin(a) * 30 - 10,
                                       10 + math.cos(a) * 55, -90 + math.sin(a) * 55, 10 + math.cos(a) * 60,
                                       -90 + math.sin(a) * 60 + 18)
        c.set_line_width(9); setc(c, hexc("40c057")); c.stroke()
    c.restore()


ISLE_INFO = {
    "s05_detective": ("偵探島", hexc("74c0fc"), "magnifier"),
    "s06_builder": ("建造島", hexc("ffa94d"), "blocks"),
    "s07_delivery": ("交付島", hexc("b197fc"), "gift"),
    "s08_marathon": ("長跑島", hexc("69db7c"), "finish"),
    "s09_logistics": ("後勤島", hexc("ffd43b"), "baton"),
}


def s04_map(c, seg, t):
    idx, speaking = cur_line(seg, t)
    bg_grad(c, hexc("a5d8ff"), hexc("74c0fc"))
    # parchment
    p = pop((t - seg["start"]) / 0.7)
    c.save(); c.translate(W / 2, 300); c.scale(p, p)
    box(c, -560, -230, 1120, 440, 30, hexc("fff3bf"), hexc("e0b05c"), 8)
    c.set_line_width(3); c.set_dash([12, 10]); setc(c, hexc("e0b05c"))
    pos = [(-380, -100), (-110, -150), (170, -90), (380, 60), (-200, 110)]
    c.move_to(*pos[0])
    for q in pos[1:]:
        c.line_to(*q)
    c.stroke(); c.set_dash([])
    f = lfrac(seg, 0, t) if idx <= 0 else 1.0
    for k, (sid, (nm, col, ic)) in enumerate(ISLE_INFO.items()):
        q = pop((f - 0.15 - k * 0.15) / 0.12) if idx <= 0 else 1.0
        if q <= 0.01:
            continue
        x, y = pos[k]
        c.save(); c.translate(x, y); c.scale(q, q)
        island_shape(c, 0, 20, 110, 42, col)
        icon(c, ic, 0, -10, 0.6, t)
        label(c, nm, 0, 72, 26, bg=WHITE)
        c.restore()
    # compass
    c.save(); c.translate(470, -170)
    circle(c, 0, 0, 40, WHITE, hexc("e0b05c"), 4)
    c.move_to(0, -34); c.line_to(9, 0); c.line_to(0, 34); c.line_to(-9, 0); c.close_path(); setc(c, RED); c.fill()
    text(c, "N", 0, -50, 18, hexc("e0b05c"))
    c.restore()
    c.restore()
    label(c, "劇本地圖：5 座島 · 23 本劇本", W / 2, 50, 34, bg=WHITE, scale=p)
    # boat
    if idx >= 1:
        q = appear(seg, 1, t)
        bx = 1060 if idx == 1 else 1060 - ease(lt(seg, 2, t) / 2.5) * 900
        by = 545 + math.sin(t * 2) * 6
        c.save(); c.translate(bx, by); c.scale(q * 0.8, q * 0.8)
        c.move_to(-90, 0); c.line_to(90, 0); c.line_to(65, 40); c.line_to(-65, 40); c.close_path()
        setc(c, hexc("e8590c")); c.fill()
        line(c, 0, 0, 0, -110, hexc("8d5524"), 6)
        c.move_to(4, -105); c.line_to(80, -30); c.line_to(4, -30); c.close_path(); setc(c, WHITE); c.fill()
        potato(c, -40, -40, 0.4, t, talk=speaking)
        text(c, "figure-it-out", 0, 20, 18, WHITE, mono=True)
        c.restore()
        if idx == 1:
            label(c, "找不到合適的？量身訂做一本", 760, 640 - 80, 26, bg=WHITE, scale=pop((lfrac(seg, 1, t) - 0.4) / 0.1))
    else:
        potato(c, 1225, 600, 0.4, t, talk=speaking)


ISLAND_CARDS = {
    "s05_detective": [("investigation", "調查：只回答不改", "magnifier"), ("bug-fix", "修 bug（例子一）", "bugnet"),
                      ("perf-issue", "效能：先量基準", "stopwatch"), ("runtime-forensics", "現場鑑識", "stethoscope"),
                      ("trace-forensics", "證物鑑識", "evidence")],
    "s06_builder": [("feature", "新功能（例子二）", "blocks"), ("refactoring", "重構：行為不變", "movebox"),
                    ("prototype", "原型：用完就丟", "clay"), ("visual-parity", "視覺：差 1 像素就失敗", "spotdiff"),
                    ("hillclimb", "爬坡：一次改一處", "mountain")],
    "s07_delivery": [("opening-a-pr", "開 PR：小 commit", "gift"), ("babysit", "顧 PR：衝突→審查→CI", "stroller"),
                     ("shipping", "上線：驗收貓逐一驗證", "stamp")],
    "s08_marathon": [("autonomous-run", "自主執行到終點", "finish"), ("multi-phase-plan", "計畫寫完就停", "blueprint"),
                     ("orchestrate", "上百個豆豆", "orchestra"), ("autopilot-full", "驗證後合併", "autocar"),
                     ("autopilot-stack", "驗證完交回給人", "parking")],
    "s09_logistics": [("session-pickup", "接手：不重做", "baton"), ("pause-safely", "安全暫停：wip", "savepoint"),
                      ("worktree-cleanup", "清理 worktree", "vacuum"), ("authoring-a-skill", "寫技能：不確定就刪", "recipe"),
                      ("eval", "評測：盲評", "blindtest")],
}
ISLAND_RULES = {
    "s05_detective": "鑑識只診斷不修 · 大檔交給豆豆拆",
    "s06_builder": "先證明現況，再動手改",
    "s07_delivery": "綠燈 ≠ 驗證通過 · 顧好 ≠ 可以合併",
    "s08_marathon": "終點絕不放寬 · 不可逆要人點頭",
    "s09_logistics": "留下讓下一位接得起來的痕跡",
}


def island_scene(c, seg, t):
    idx, speaking = cur_line(seg, t)
    nm, col, ic = ISLE_INFO[seg["id"]]
    cards = ISLAND_CARDS[seg["id"]]
    bg_grad(c, hexc("d0ebff"), hexc("e7f5ff"))
    sea(c, 470, t, 7)
    ellipse(c, W / 2, 545, 640, 95, hexc("ffe8a3"), hexc("e0b05c"), 4)
    palm(c, 70, 520, 0.9, t); palm(c, 1215, 525, 0.8, t + 1)
    # island title
    p = pop((t - seg["start"]) / 0.6)
    c.save(); c.translate(W / 2, 80); c.scale(p, p)
    w = text_w(c, nm, 48) + 150
    box(c, -w / 2, -40, w, 80, 40, col, hexc("495057"), 4)
    icon(c, ic, -w / 2 + 52, 0, 0.5, t)
    text(c, nm, 28, 0, 48, WHITE, outline=hexc("495057"), ow=6)
    c.restore()
    if idx <= 0:
        potato(c, W / 2, 380, 1.0, t, talk=speaking, wave=True)
    else:
        potato(c, 1185, 105, 0.42, t, talk=speaking)
    n = len(cards)
    cw = 212 if n == 5 else 320
    gap = (W - 80 - n * cw) / (n - 1)
    y0, ch = 160, 280
    rule_i = len(seg["lines"]) - 1
    for k, (en, zh, ik) in enumerate(cards):
        li = k + 1
        if idx < li:
            continue
        x = 40 + k * (cw + gap)
        active = idx == li
        q = pop(lt(seg, li, t) / 0.5)
        lift = -12 - 4 * math.sin(t * 5) if active else 0
        c.save(); c.translate(x + cw / 2, y0 + ch / 2 + lift); s = q * (1.05 if active else 1.0); c.scale(s, s)
        c.translate(-cw / 2, -ch / 2)
        box(c, 0, 0, cw, ch, 24, WHITE, col if active else hexc("dee2e6"), 8 if active else 4)
        if active:
            box(c, 0, 0, cw, 8, 4, col)
        icon(c, ik, cw / 2, 92, 1.15 if n == 5 else 1.4, t)
        text(c, en, cw / 2, 190, 24, hexc("1864ab"), mono=True, maxw=cw - 24)
        for j, part in enumerate(wrap(c, zh, 22, cw - 30)):
            text(c, part, cw / 2, 228 + j * 30, 22, hexc("495057"))
        c.restore()
    if idx >= rule_i:
        sign(c, "島上規則：" + ISLAND_RULES[seg["id"]], W / 2, 500, pop(lt(seg, rule_i, t) / 0.6), 30)


def browser(c, x, y, w, h, clicking=0.0):
    box(c, x, y, w, h, 16, WHITE, hexc("adb5bd"), 3)
    rrect(c, x, y, w, 40, 16); setc(c, hexc("e9ecef")); c.fill()
    c.rectangle(x, y + 24, w, 16); c.fill()
    box(c, x + 70, y + 9, w - 90, 22, 11, WHITE)
    text(c, "my-blog.dev/contact", x + 82, y + 20, 14, hexc("868e96"), align="left", mono=True)
    for i, col in enumerate(("ff6b6b", "ffd43b", "69db7c")):
        circle(c, x + 18 + i * 16, y + 20, 5, hexc(col))
    text(c, "聯絡我們", x + 30, y + 75, 28, align="left")
    for k, nm in enumerate(("姓名", "Email", "訊息")):
        text(c, nm, x + 30, y + 120 + k * 62, 18, hexc("868e96"), align="left")
        box(c, x + 30, y + 132 + k * 62, w - 60, 34 if k < 2 else 40, 8, hexc("f8f9fa"), hexc("ced4da"), 2)
    bx, by = x + w - 170, y + h - 62
    press = 1 - 0.08 * clicking
    c.save(); c.translate(bx + 70, by + 22); c.scale(press, press)
    box(c, -70, -22, 140, 44, 22, BLUE if clicking < 0.5 else hexc("1971c2"))
    text(c, "送出", 0, 0, 22, WHITE)
    c.restore()
    if clicking > 0:
        cx, cy = bx + 90, by + 30
        c.move_to(cx, cy); c.line_to(cx, cy + 34); c.line_to(cx + 9, cy + 26); c.line_to(cx + 17, cy + 40)
        c.line_to(cx + 22, cy + 37); c.line_to(cx + 14, cy + 24); c.line_to(cx + 25, cy + 22); c.close_path()
        setc(c, WHITE); c.fill_preserve(); setc(c, BLACK); c.set_line_width(2); c.stroke()


def s10_bugfix_example(c, seg, t):
    idx, speaking = cur_line(seg, t)
    dots_bg(c, hexc("fff5f5"), hexc("fff9db"), t)
    label(c, "例子一：表單寄兩封信", 250, 70, 30, bg=hexc("ff8787"), fg=WHITE, scale=appear(seg, 0, t))
    potato(c, 1225, 600, 0.4, t, talk=speaking, magnifier=idx in (3, 4))
    click = 0.0
    if idx == 2:
        ph = lt(seg, 2, t)
        click = 1.0 if 0.6 < ph < 0.9 else (0.3 if ph > 0.3 else 0)
    browser(c, 50, 120, 470, 420, click)
    RX, RW = 560, 670
    if idx == 0:
        mailbox(c, 890, 380, 2, 1.4)
        label(c, "按一次送出 → 收到 2 封！", 890, 200, 34, bg=WHITE, fg=hexc("c92a2a"), scale=appear(seg, 0, t))
    elif idx == 1:
        p = appear(seg, 1, t)
        c.save(); c.translate(RX + RW / 2, 330); c.scale(p, p)
        box(c, -300, -100, 600, 200, 40, hexc("e7f5ff"), hexc("1971c2"), 6)
        text(c, "目標", 0, -50, 30, hexc("1971c2"))
        text(c, "送出一次，只寄一封", 0, 20, 46)
        c.restore()
    elif idx == 2:
        f = lfrac(seg, 2, t)
        rows = [("$ 在瀏覽器按一次「送出」", hexc("ced4da"))]
        if f > 0.35:
            rows.append(("[mail] sendMail to=me@my-blog.dev", hexc("ff8787")))
        if f > 0.5:
            rows.append(("[mail] sendMail to=me@my-blog.dev", hexc("ff8787")))
        terminal(c, RX, 130, RW, 220, rows, title="重現")
        if f > 0.6:
            label(c, "重現成功：寄出 2 次", RX + RW / 2, 420, 34, bg=hexc("ffc9c9"), fg=hexc("c92a2a"),
                  scale=pop((f - 0.6) / 0.1))
    elif idx in (3, 4):
        names = [("連點兩下", hexc("ff8787")), ("佇列重試", hexc("ffa94d")), ("監聽器註冊兩次", hexc("845ef7"))]
        for k, (nm, colb) in enumerate(names):
            x = RX + 120 + k * 215
            if idx == 3:
                q = pop((lfrac(seg, 3, t) - 0.25 - k * 0.18) / 0.12)
                if q > 0:
                    c.save(); c.translate(x, 260); c.scale(q, q); balloon(c, 0, 0, 70, colb, nm, t); c.restore()
            else:
                f = lfrac(seg, 4, t)
                pk = (f - 0.3 - k * 0.15) / 0.08 if k < 2 else 0
                if pk > 0:
                    balloon(c, x, 200, 70, colb, nm, t, popped=min(1.0, pk) if pk < 1 else 1.0)
                else:
                    balloon(c, x, 200 if k < 2 else 200, 70, colb, nm, t)
                if k == 2 and f > 0.7:
                    label(c, "真兇！", x, 90, 30, bg=YELLOW, scale=pop((f - 0.7) / 0.1))
        if idx == 4:
            rows = [("click#1 → handler A → sendMail", hexc("e9ecef")),
                    ("click#1 → handler B → sendMail", hexc("ffd43b")),
                    ("queue.retries = 0", hexc("69db7c"))]
            terminal(c, RX, 360, RW, 175, rows, p=appear(seg, 4, t), title="加上 log")
    elif idx == 5:
        f = lfrac(seg, 5, t)
        label(c, "沒跨函式邊界 → 不用 architect", RX + RW / 2, 170, 30, bg=hexc("e7f5ff"), scale=appear(seg, 5, t))
        bx = RX + 60 + f * (RW - 120)
        bean(c, bx, 380, 1.2, t, run=True)
        box(c, bx - 110, 270, 220, 44, 8, hexc("fff3bf"), hexc("e67700"), 3)
        text(c, "fix: 監聽器只註冊一次", bx, 292, 20, hexc("e67700"))
        label(c, "範圍很窄的修正", RX + RW / 2, 500, 28, bg=WHITE)
    elif idx == 6:
        f = lfrac(seg, 6, t)
        rows = [("$ 同一個重現，再跑一次", hexc("ced4da"))]
        if f > 0.3:
            rows.append(("[mail] sendMail to=me@my-blog.dev", hexc("69db7c")))
        terminal(c, RX, 130, RW, 160, rows, title="驗證")
        if f > 0.45:
            mailbox(c, RX + 200, 450, 1, 1.0)
            q = pop((f - 0.5) / 0.1)
            c.save(); c.translate(RX + 480, 420); c.scale(q, q)
            circle(c, 0, 0, 70, hexc("d3f9d8"), DGREEN, 6); check(c, 0, 0, 70)
            text(c, "2 封 → 1 封", 0, 100, 28, DGREEN)
            c.restore()
    else:
        terminal(c, RX, 130, RW, 190, [("$ git log --oneline", hexc("ced4da")),
                                       ("2  fix: 送出監聽器只註冊一次", hexc("69db7c")),
                                       ("1  test: 重現表單寄兩封信（會失敗）", hexc("ff8787"))],
                 p=appear(seg, 7, t), title="commits")
        label(c, "先放會失敗的重現，再放修正", RX + RW / 2, 380, 28, bg=YELLOW, scale=appear(seg, 7, t))
        card(c, RX + 40, 430, RW - 80, 100, "回覆附上：修正前 / 修正後的輸出", None, col=hexc("e7f5ff"),
             p=pop((lfrac(seg, 7, t) - 0.5) / 0.1), tsize=26)


FEAT_CHIPS = ["how", "architect", "檢查表", "資料形狀", "arena", "驗證", "interrogate", "PR"]
FEAT_LIT = {0: 0, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 8}


def s11_feature_example(c, seg, t):
    idx, speaking = cur_line(seg, t)
    dots_bg(c, hexc("ebfbee"), hexc("e7f5ff"), t)
    label(c, "例子二：加 JSON feed", 230, 70, 30, bg=hexc("40c057"), fg=WHITE, scale=appear(seg, 0, t))
    potato(c, 1225, 600, 0.4, t, talk=speaking, baton=True)
    lit = FEAT_LIT.get(idx, 0)
    if idx == 1 and lfrac(seg, 1, t) < 0.45:
        lit = 1
    for k, ch in enumerate(FEAT_CHIPS):
        x = 460 + k * 88
        on = k < lit
        box(c, x - 42, 124, 84, 32, 16, hexc("69db7c") if on else WHITE, hexc("2f9e44") if on else GREY, 2)
        text(c, ch, x, 140, 15, WHITE if on else GREY, mono=True, maxw=76)
    if idx == 0:
        icon(c, "feed", 300, 360, 1.8, t)
        card(c, 520, 220, 640, 120, "GET /feed.json", ["回傳 20 筆文章"], col=hexc("e7f5ff"), p=appear(seg, 0, t),
             tsize=36, bsize=26, tcol=hexc("1864ab"))
        card(c, 520, 370, 640, 120, "RSS：一個字都不能變", ["rss.xml 前後要一模一樣"], col=hexc("fff5f5"),
             edge=hexc("ffa8a8"), p=pop((lfrac(seg, 0, t) - 0.55) / 0.1), tsize=34, bsize=26)
    elif idx == 1:
        f = lfrac(seg, 1, t)
        for k, nm in enumerate(("posts", "feed builder", "rss.xml")):
            x = 150 + k * 300
            box(c, x - 110, 220, 220, 70, 14, hexc("e7f5ff"), hexc("1971c2"), 3)
            text(c, nm, x, 255, 24, hexc("1864ab"), mono=True)
            if k:
                arrow(c, x - 190, 255, x - 116, 255, hexc("1971c2"), 5, 16)
        label(c, "how：摸清楚 feed 模組", 450, 330, 26, bg=WHITE)
        for k in range(3):
            q = pop((f - 0.45 - k * 0.12) / 0.1)
            if q <= 0:
                continue
            c.save(); c.translate(980, 260 + k * 85); c.rotate(-0.05 + k * 0.05); c.scale(q, q)
            box(c, -150, -36, 300, 72, 8, WHITE, hexc("845ef7"), 3)
            text(c, "設計 " + "ABC"[k], -80, 0, 24, PURPLE)
            for j in range(3):
                box(c, 10 + j * 40, -14 + (j % 2) * 8, 30, 20, 3, hexc("e5dbff"))
            c.restore()
        if f > 0.45:
            label(c, "architect：同時想 3 種", 980, 510, 26, bg=hexc("e5dbff"))
    elif idx == 2:
        f = lfrac(seg, 2, t)
        rows = ["哪些檢查要先跑", "哪些工作能平行", "共用狀態怎麼處理", "最少要幾個豆豆"]
        box(c, 300, 190, 680, 340, 20, WHITE, hexc("2f9e44"), 5)
        text(c, "流量檢查表", 640, 225, 30, DGREEN)
        for k, r in enumerate(rows):
            y = 285 + k * 60
            box(c, 350, y - 17, 34, 34, 6, WHITE, hexc("495057"), 3)
            if f > 0.15 + k * 0.2:
                check(c, 367, y, 26)
            text(c, r, 410, y, 30, align="left")
        for k in range(2):
            bean(c, 1080 + k * 70, 420, 0.9, t, hat=(YELLOW, BLUE)[k], phase=k, happy=True)
    elif idx == 3:
        f = lfrac(seg, 3, t)
        terminal(c, 70, 200, 520, 220, [("if (fmt === 'rss') {", hexc("e9ecef")), ("  ...", hexc("868e96")),
                                        ("} else if (fmt === 'json') {", hexc("e9ecef")), ("  ...", hexc("868e96")),
                                        ("} else if ...", hexc("e9ecef"))], title="之前")
        if f > 0.5:
            cross(c, 330, 310, 150, hexc("ff6b6b", 0.85), 16)
        arrow(c, 610, 310, 680, 310, hexc("495057"), 6, 20)
        terminal(c, 700, 200, 510, 220, [("type FeedItem = {", hexc("69db7c")), ("  title, url, date }", hexc("69db7c")),
                                         ("const FORMATS = {", hexc("ffd43b")), ("  rss: toRss,", hexc("ffd43b")),
                                         ("  json: toJson }", hexc("ffd43b"))],
                 p=pop((f - 0.2) / 0.1), title="先定資料形狀")
        label(c, "型別 ＋ 對照表，取代一堆 if", W / 2, 480, 30, bg=YELLOW, scale=pop((f - 0.55) / 0.1))
    elif idx == 4:
        f = lfrac(seg, 4, t)
        for k in range(3):
            x = 300 + k * 340
            q = pop((f - 0.1 - k * 0.1) / 0.1)
            if q <= 0:
                continue
            c.save(); c.translate(x, 330); c.scale(q, q)
            house(c, 0, 0, 1.1, (hexc("ffe3e3"), hexc("fff3bf"), hexc("e7f5ff"))[k],
                  (RED, ORANGE, BLUE)[k], crown=(k == 1 and f > 0.6))
            bean(c, -90, 40, 0.7, t, hat=(RED, YELLOW, BLUE)[k], phase=k)
            c.restore()
            text(c, "版本 " + "ABC"[k], x, 420, 24)
        if f > 0.5:
            cat(c, 640, 500, 0.7, t, stamp=True)
            label(c, "評審：選 B 當底", 820, 500, 24, bg=WHITE)
        if f > 0.75:
            arrow(c, 380, 270, 520, 270, hexc("e8590c"), 5, 18, dash=[10, 8], t=t)
            arrow(c, 900, 270, 760, 270, hexc("e8590c"), 5, 18, dash=[10, 8], t=t)
            label(c, "接上 A、C 的優點", 400, 500, 26, bg=hexc("ffe8cc"))
    elif idx == 5:
        f = lfrac(seg, 5, t)
        box(c, 280, 200, 720, 300, 24, WHITE, hexc("2f9e44"), 6)
        text(c, "驗證", 640, 240, 32, DGREEN)
        for k, (a, b) in enumerate((("JSON 筆數", "20 / 20"), ("RSS 前後差異", "0 行"))):
            y = 320 + k * 90
            text(c, a, 330, y, 32, align="left")
            text(c, b, 820, y, 32, hexc("1864ab"), align="right", mono=True)
            if f > 0.3 + k * 0.3:
                circle(c, 900, y, 30, hexc("d3f9d8"), DGREEN, 4); check(c, 900, y, 32)
    else:
        f = lfrac(seg, 6, t)
        for k, kind in enumerate(("opus", "grok", "opus")):
            robot(c, 260 + k * 220, 360, 0.95, t, kind, ok=f > 0.3 + k * 0.1)
        label(c, "interrogate：多模型一起審", 480, 210, 28, bg=hexc("e5dbff"))
        if f > 0.6:
            q = pop((f - 0.6) / 0.1)
            c.save(); c.translate(1000, 360); c.scale(q, q)
            icon(c, "gift", 0, 0, 1.6, t)
            text(c, "開 PR！", 0, 110, 32, hexc("e8590c"))
            c.restore()


PRINCIPLES = [("真實證明", "prove-it-works"), ("修根本原因", "fix-root-causes"), ("先刪再加", "subtract-before-you-add"),
              ("領域模型", "model-the-domain"), ("保護上下文", "guard-the-context-window"),
              ("不卡著等人", "never-block-on-the-human")]


def s12_principles(c, seg, t):
    idx, speaking = cur_line(seg, t)
    dots_bg(c, hexc("f3f0ff"), hexc("fff0f6"), t)
    title_banner(c, "24 條原則 · 精選 6 個", seg["start"], t, 80, 40, bg=hexc("b197fc"), fg=WHITE)
    potato(c, 400, 480, 0.55, t, talk=speaking)
    cols = [hexc("ffc9c9"), hexc("ffe066"), hexc("a5d8ff"), hexc("b2f2bb"), hexc("d0bfff"), hexc("ffd8a8")]
    for k, (zh, en) in enumerate(PRINCIPLES):
        if idx < 1:
            break
        f = lfrac(seg, 1, t) if idx == 1 else 1.0
        q = pop((f - k * 0.15) / 0.1)
        if q <= 0:
            continue
        r, cc = divmod(k, 3)
        x, y = 250 + cc * 390, 210 + r * 150
        c.save(); c.translate(x, y); c.scale(q, q); c.rotate(math.sin(t * 2 + k) * 0.03)
        box(c, -175, -55, 350, 110, 55, cols[k], hexc("495057"), 4)
        star(c, -130, 0, 24, WHITE, t * 0.5)
        text(c, zh, 20, -16, 32)
        text(c, en, 20, 24, 16, hexc("495057"), mono=True, maxw=250)
        c.restore()
    if idx >= 2:
        f = lfrac(seg, 2, t)
        for k, (s, col) in enumerate((("量測", hexc("69db7c")), ("推論", hexc("ffd43b")), ("猜測", hexc("ff8787")))):
            q = pop((f - 0.35 - k * 0.15) / 0.1)
            label(c, s, 860 + k * 110, 480, 28, bg=col, scale=q)


def s13_when(c, seg, t):
    idx, speaking = cur_line(seg, t)
    dots_bg(c, hexc("f8f9fa"), hexc("e9ecef"), t)
    title_banner(c, "什麼時候用 pstack？", seg["start"], t, 80, 40)
    # traffic light
    box(c, 120, 150, 140, 360, 40, hexc("343a40"))
    red_on = idx <= 0
    circle(c, 190, 240, 50, RED if red_on else hexc("5c2b2b"))
    circle(c, 190, 420, 50, GREEN if not red_on else hexc("2b4a32"))
    line(c, 190, 510, 190, 600, hexc("495057"), 14)
    card(c, 330, 170, 420, 150, "改一行的小事", ["不用 pstack · 很花 token"], col=hexc("fff5f5"), edge=hexc("ffa8a8"),
         p=appear(seg, 0, t), tsize=34, bsize=24)
    if idx >= 1:
        f = lfrac(seg, 1, t)
        card(c, 330, 350, 520, 150, "大任務", ["說清楚：要什麼結果、怎麼驗證", "劇本會幫你排順序"], col=hexc("ebfbee"),
             edge=hexc("69db7c"), p=appear(seg, 1, t), tsize=34, bsize=24)
        q = pop((f - 0.6) / 0.1)
        if q > 0:
            c.save(); c.translate(1040, 300); c.rotate(0.06); c.scale(q, q)
            box(c, -150, -90, 300, 180, 6, hexc("fff3bf"), hexc("f08c00"), 3)
            text(c, "一個人推 main？", 0, -30, 28)
            text(c, "先說一聲！", 0, 25, 32, hexc("e8590c"))
            c.restore()
    potato(c, 1225, 600, 0.4, t, talk=speaking)


def s14_outro(c, seg, t):
    idx, speaking = cur_line(seg, t)
    dots_bg(c, hexc("fff0f6"), hexc("ffe8cc"), t)
    if idx <= 0:
        f = lfrac(seg, 0, t)
        items = [("cake", "四層"), ("lights", "七個步驟"), ("map", "五座島"), ("bugnet", "例子一"), ("feed", "例子二")]
        for k, (ic, nm) in enumerate(items):
            q = pop((f - 0.1 - k * 0.15) / 0.1)
            if q <= 0:
                continue
            x = 180 + k * 230
            c.save(); c.translate(x, 300); c.scale(q, q)
            circle(c, 0, 0, 90, WHITE, hexc("ffa94d"), 6)
            icon(c, ic, 0, -5, 1.0, t)
            c.restore()
            label(c, nm, x, 420, 28, bg=YELLOW, scale=q)
        potato(c, 640, 505, 0.45, t, talk=speaking)
    elif idx == 1:
        f = lfrac(seg, 1, t)
        cmd = "/poteto-mode 表單為什麼會寄兩封信？"
        n = int(len(cmd) * min(1.0, max(0.0, (f - 0.15) / 0.5)))
        typed = cmd[:n] + ("▌" if math.fmod(t, 0.8) < 0.4 else " ")
        p = appear(seg, 1, t)
        c.save(); c.translate(W / 2, 270); c.scale(p, p)
        box(c, -520, -110, 1040, 220, 30, hexc("1f2335"), hexc("495057"), 4)
        text(c, "> ", -480, 0, 40, hexc("69db7c"), align="left", mono=True)
        text(c, typed, -430, 0, 40, hexc("ffd43b"), align="left")
        c.restore()
        text(c, "Claude Code 裡是 /pstack:poteto-mode", W / 2, 420, 24, hexc("868e96"), bold=False)
        if f > 0.7:
            label(c, "按 Enter", W / 2 + 420, 420, 26, bg=WHITE, scale=pop((f - 0.7) / 0.1))
            for k in range(3):
                bx = 400 + ((f - 0.7) * 3000 + k * 180) % 900
                bean(c, bx, 530, 0.8, t, hat=(YELLOW, BLUE, RED)[k], run=True, phase=k)
        potato(c, 150, 470, 0.6, t, talk=speaking, baton=True)
    else:
        p = appear(seg, 2, t)
        c.save(); c.translate(W / 2, 150); c.scale(p, p)
        text(c, "想走得快，先走得深", 0, 0, 72, hexc("e8590c"), outline=WHITE, ow=16)
        c.restore()
        robot(c, 170, 400, 0.85, t, "opus", ok=True)
        cat(c, 360, 410, 0.9, t, stamp=True)
        potato(c, 640, 390, 1.1, t, talk=speaking, thumbs=True)
        for k in range(3):
            bean(c, 860 + k * 70, 440, 0.8, t, hat=(YELLOW, BLUE, RED)[k], phase=k, happy=True)
        robot(c, 1140, 400, 0.85, t, "grok", ok=True)
        rnd = random.Random(5)
        for i in range(30):
            x = rnd.random() * W
            y = math.fmod(rnd.random() * H + (t - seg["lines"][2]["start"]) * 120 * (0.5 + rnd.random()), H)
            star(c, x, y, 7, hexc(rnd.choice(["ff8787", "74c0fc", "ffd43b", "8ce99a", "da77f2"])), t + i)


SCENES = {"s00_intro": s00_intro, "s01_what": s01_what, "s02_setup": s02_setup, "s03_poteto_mode": s03_poteto_mode,
          "s04_map": s04_map, "s05_detective": island_scene, "s06_builder": island_scene, "s07_delivery": island_scene,
          "s08_marathon": island_scene, "s09_logistics": island_scene, "s10_bugfix_example": s10_bugfix_example,
          "s11_feature_example": s11_feature_example, "s12_principles": s12_principles, "s13_when": s13_when,
          "s14_outro": s14_outro}


def subtitle(c, seg, t):
    for ln in seg["lines"]:
        if ln["start"] - 0.1 <= t <= ln["end"] + 0.25:
            lines = wrap(c, ln["text"], 32, W - 260)
            h = 18 + 46 * len(lines)
            y0 = H - 24 - h
            rrect(c, 110, y0, W - 220, h, 22); setc(c, (0.1, 0.1, 0.25, 0.66)); c.fill()
            for i, s in enumerate(lines):
                text(c, s, W / 2, y0 + 32 + i * 46, 32, WHITE)
            return


def badge(c, seg, t):
    if seg["id"] in ("s00_intro", "s14_outro") or seg["id"] in ISLE_INFO:
        return
    s = seg["title"]
    w = text_w(c, s, 22) + 36
    rrect(c, 16, 20, w, 40, 20); setc(c, (1, 1, 1, 0.85)); c.fill()
    text(c, s, 34, 40, 22, hexc("e8590c"), align="left")


def render_frame(c, t):
    seg = TL["segments"][-1]
    for s in TL["segments"]:
        if s["start"] <= t < s["end"]:
            seg = s; break
    c.save()
    SCENES[seg["id"]](c, seg, t)
    c.restore()
    if seg["id"] not in ("s01_what", "s04_map", "s10_bugfix_example", "s11_feature_example"):
        badge(c, seg, t)
    subtitle(c, seg, t)
    last = seg is TL["segments"][-1]
    a = max(0.0, 1 - (t - seg["start"]) / 0.35)
    a = max(a, 1 - (seg["end"] - t) / (1.0 if last else 0.25))
    if a > 0:
        c.set_source_rgba(1, 1, 1, min(1, a) * (1 if last and t > seg["end"] - 1 else 0.85))
        c.paint()


def ffmpeg_exe():
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def main():
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    c = cairo.Context(surf)
    c.set_antialias(cairo.ANTIALIAS_GOOD)
    if "--still" in sys.argv:
        os.makedirs(BUILD, exist_ok=True)
        for i, a in enumerate(sys.argv[sys.argv.index("--still") + 1:]):
            c.set_source_rgb(1, 1, 1); c.paint()
            render_frame(c, float(a))
            surf.write_to_png(os.path.join(BUILD, f"still_{i:02d}.png"))
        return
    dur = TL["duration"]
    nframes = int(dur * FPS)
    out = os.path.join(HERE, "pstack_explained.mp4")
    ff = subprocess.Popen(
        [ffmpeg_exe(), "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}", "-r", str(FPS),
         "-i", "-", "-i", os.path.join(BUILD, "audio.wav"),
         "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", out],
        stdin=subprocess.PIPE)
    for f in range(nframes):
        c.set_source_rgb(1, 1, 1); c.paint()
        render_frame(c, f / FPS)
        surf.flush()
        ff.stdin.write(surf.get_data())
        if f % (FPS * 30) == 0:
            print(f"{f / FPS:.0f}s / {dur:.0f}s", flush=True)
    ff.stdin.close(); ff.wait()
    print("wrote", out)


if __name__ == "__main__":
    main()
