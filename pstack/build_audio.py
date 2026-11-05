"""Build narration + soft background music and a timeline for the pstack video.

Input : script.json, tts/cXX.mp3 (one clip per narration line, in order)
Output: build/audio.wav, build/timeline.json
Needs : ffmpeg (on PATH, or pip install imageio-ffmpeg), numpy
"""
import json, os, shutil, subprocess, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(HERE, "build")
SR = 44100
LINE_GAP = 0.32      # seconds between lines
SEG_GAP = 1.0        # extra seconds between segments
HEAD = 1.4           # silence before first line
TAIL = 3.0           # after last line


def ffmpeg_exe():
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def decode(path):
    raw = subprocess.run(
        [ffmpeg_exe(), "-v", "error", "-i", path, "-af", "loudnorm=I=-16:TP=-1.5",
         "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        check=True, capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).copy()
    idx = np.where(np.abs(x) > 0.01)[0]
    if len(idx):
        x = x[max(0, idx[0] - 800): idx[-1] + 2500]
    return x


def music(n):
    """Light, bouncy marimba-ish loop + soft bass, kept quiet under the voice."""
    t_beat = 0.36
    notes = [0, 7, 4, 7, 9, 7, 4, 2, 0, 4, 7, 12, 11, 7, 4, 7]   # semitones above C5
    bass = [0, 0, 5, 5, -3, -3, -5, -5]
    out = np.zeros(n, dtype=np.float32)
    total_beats = int(n / SR / t_beat) + 1

    def pluck(freq, dur, amp, decay):
        m = int(dur * SR)
        tt = np.arange(m) / SR
        env = np.exp(-tt * decay) * np.minimum(1, tt * 300)
        s = np.sin(2 * np.pi * freq * tt) + 0.25 * np.sin(8 * np.pi * freq * tt) * np.exp(-tt * 18)
        return (amp * env * s).astype(np.float32)

    for b in range(total_beats):
        st = int(b * t_beat * SR)
        if b % 16 not in (15,):
            f = 523.25 * 2 ** (notes[b % len(notes)] / 12)
            p = pluck(f, 0.6, 0.04, 7.0)
            e = min(n, st + len(p)); out[st:e] += p[: e - st]
        if b % 2 == 0:
            fb = 130.81 * 2 ** (bass[(b // 2) % len(bass)] / 12)
            p = pluck(fb, 0.9, 0.06, 4.0)
            e = min(n, st + len(p)); out[st:e] += p[: e - st]
    fade = int(2 * SR)
    out[:fade] *= np.linspace(0, 1, fade)
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


def main():
    os.makedirs(BUILD, exist_ok=True)
    script = json.load(open(os.path.join(HERE, "script.json"), encoding="utf-8"))
    clips, timeline = [], {"title": script["title"], "segments": []}
    t = HEAD
    k = 0
    for si, seg in enumerate(script["segments"]):
        if si > 0:
            t += SEG_GAP
        seg_start = max(0.0, t - (SEG_GAP / 2 if si > 0 else HEAD))
        pauses = seg.get("pause_after", [0] * len(seg["lines"]))
        lines = []
        for li, text in enumerate(seg["lines"]):
            x = decode(os.path.join(HERE, "tts", f"c{k:02d}.mp3"))
            k += 1
            clips.append((t, x))
            d = len(x) / SR
            lines.append({"text": text, "start": round(t, 3), "end": round(t + d, 3)})
            t += d + LINE_GAP + pauses[li]
        timeline["segments"].append({"id": seg["id"], "title": seg["title"],
                                     "start": round(seg_start, 3), "lines": lines})
    total = t + TAIL
    for i, s in enumerate(timeline["segments"]):
        s["end"] = timeline["segments"][i + 1]["start"] if i + 1 < len(timeline["segments"]) else round(total, 3)
    timeline["duration"] = round(total, 3)

    n = int(total * SR) + SR
    voice = np.zeros(n, dtype=np.float32)
    for st, x in clips:
        a = int(st * SR); voice[a:a + len(x)] += x
    # moving average of "voice is on" over 0.3 s (cumsum: O(n), unlike np.convolve)
    m = int(0.3 * SR)
    cs = np.concatenate([[0.0], np.cumsum((np.abs(voice) > 0.02).astype(np.float64))])
    lo = np.clip(np.arange(n) - m // 2, 0, n); hi = np.clip(lo + m, 0, n)
    env = ((cs[hi] - cs[lo]) / m).astype(np.float32)
    duck = 1.0 - 0.6 * np.clip(env * 3, 0, 1)
    mix = np.clip(voice * 0.95 + music(n) * duck, -1, 1)
    with wave.open(os.path.join(BUILD, "audio.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())
    json.dump(timeline, open(os.path.join(BUILD, "timeline.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print(f"duration {total:.1f}s, lines {k}")


if __name__ == "__main__":
    main()
