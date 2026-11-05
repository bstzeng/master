"""Generate one narration MP3 per line of script.json with edge-tts.

Output: tts/cXX.mp3 (in script order). A segment may give a "tts" list whose
non-null entries replace the spoken text (subtitles still show "lines").
Usage: python generate_audio.py [--force]
Needs: pip install edge-tts
"""
import asyncio, json, os, sys

import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "tts")
VOICE = "zh-TW-HsiaoChenNeural"
RATE = "+0%"


def spoken_lines(script):
    for seg in script["segments"]:
        alt = seg.get("tts") or [None] * len(seg["lines"])
        for text, say in zip(seg["lines"], alt):
            yield say or text


async def make(text, path):
    for attempt in range(4):
        try:
            await edge_tts.Communicate(text=text, voice=VOICE, rate=RATE).save(path + ".tmp")
            if os.path.getsize(path + ".tmp") > 1000:
                os.replace(path + ".tmp", path)
                return
        except Exception as e:  # network hiccups: retry
            print("retry", attempt, e)
        await asyncio.sleep(1 + attempt)
    raise RuntimeError(f"TTS failed: {text}")


async def main(force):
    os.makedirs(OUT, exist_ok=True)
    script = json.load(open(os.path.join(HERE, "script.json"), encoding="utf-8"))
    for k, text in enumerate(spoken_lines(script)):
        path = os.path.join(OUT, f"c{k:02d}.mp3")
        if force or not os.path.exists(path):
            await make(text, path)
            print("generated", os.path.basename(path), text[:20])


if __name__ == "__main__":
    asyncio.run(main("--force" in sys.argv))
