#!/usr/bin/env python3
"""
Tarjuma MP3s par gentle "auto-tune" (natural human feel) lagata hai.

Wajah: raw TTS awaz thodi robotic / dry lagti hai. Ye script sirf halka,
professional polish karta hai — pitch ya lehja nahi badalta:

  1. highpass 65Hz        — neeche ki gandgi / rumble saaf
  2. EQ warmth +2dB @160Hz, harshness -1.5dB @3.2kHz, -1dB @7.2kHz
  3. gentle compressor 2:1 — awaz barabar, munh se door/bilkul qareeb wala farq kam
  4. loudnorm -16 LUFS    — har ayah ek jaisi bulandi par (app mein achanak tez/halkay nahi)
  5. boht halki room echo — dry studio wali robotic feel kam, natural lagti hai
  6. fade in/out          — click / jhatka khatam

Dobara process se bachao: `tarjuma-audio/.autotune-state.json` mein har file
ke processed hash saved hain. Jo file pehle se processed hai wo skip hogi;
jo nayi/regenerated hai sirf wohi process hogi.

ffmpeg chahiye: system par `ffmpeg` ya pip package `imageio-ffmpeg`.

Usage:
    python3 scripts/tarjuma-audio/autotune.py --para 1
    python3 scripts/tarjuma-audio/autotune.py tarjuma-audio/para-03/0262.mp3
    python3 scripts/tarjuma-audio/autotune.py --all --force
"""

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "tarjuma-audio"
STATE = BASE / ".autotune-state.json"
ENDFIX_STATE = BASE / ".endfix-state.json"
# Ayah ke end wali robotic feel: aakhiri lafz ke baad awaz achanak kat'ti hai.
# Hal: tail ko thoda waqt de kar naram (qsin) fade se decay karna — last
# word ke aakhiri hisse par halka fade, phir 0.6s khamosh tail.
END_FADE_BEFORE_SPEECH_END = 0.25
END_FADE_DURATION = 0.85
END_PAD = 0.6

PRE_FILTER = (
    "highpass=f=65:poles=1,"
    "equalizer=f=160:width_type=o:width=1.1:g=2.0,"
    "equalizer=f=3200:width_type=o:width=1.6:g=-1.5,"
    "equalizer=f=7200:width_type=o:width=1.4:g=-1.0,"
    "acompressor=threshold=0.1:ratio=2:attack=25:release=260:makeup=1.25:knee=3"
)
# loudnorm hamesha 2-pass mein lagta hai (pehle measure, phir apply) warna
# single-pass target hit nahi karta.
LOUDNORM_TARGET = "I=-16:TP=-1.5:LRA=11"
POST_FILTER = "aecho=1.0:1.0:57|91:0.06|0.035"


def ffmpeg_exe() -> str:
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    try:
        import imageio_ffmpeg  # type: ignore

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        sys.exit("ffmpeg nahi mila. Install: pip install imageio-ffmpeg (ya system ffmpeg)")


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    h.update(p.read_bytes())
    return h.hexdigest()


def duration(ff: str, p: Path) -> float:
    r = subprocess.run([ff, "-hide_banner", "-i", str(p)], capture_output=True, text=True)
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr)
    if not m:
        return 5.0
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def speech_end(ff: str, p: Path) -> float:
    """Aakhiri awaz kahan khatm hoti hai (trailing silence se pehle)."""
    dur = duration(ff, p)
    r = subprocess.run(
        [ff, "-hide_banner", "-i", str(p), "-af", "silencedetect=noise=-45dB:d=0.2", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    starts = [float(x) for x in re.findall(r"silence_start:\s*([\d.]+)", r.stderr)]
    trailing = [s for s in starts if s > dur - 1.5]
    return trailing[-1] if trailing else max(dur - 0.4, 0.5)


def end_chain(ff: str, p: Path) -> str:
    se = speech_end(ff, p)
    start = max(se - END_FADE_BEFORE_SPEECH_END, 0.0)
    return f"apad=pad_dur={END_PAD},afade=t=out:st={start:.2f}:d={END_FADE_DURATION}:c=qsin"


def process(ff: str, p: Path) -> None:
    fade_out_start = max(duration(ff, p) - 0.18, 0.1)  # neeche end_chain istemal hota hai
    # Pass 1: PRE_FILTER ke baad loudness measure karo
    measure_cmd = [
        ff, "-hide_banner", "-i", str(p),
        "-af", PRE_FILTER + ",loudnorm=" + LOUDNORM_TARGET + ":print_format=json",
        "-f", "null", "-",
    ]
    mr = subprocess.run(measure_cmd, capture_output=True, text=True)
    m = re.search(r'"input_i"\s*:\s*"([^"]+)"', mr.stderr)
    ln = LOUDNORM_TARGET
    if m:
        vals = dict(re.findall(r'"(\w+)"\s*:\s*"([^"]+)"', mr.stderr[mr.stderr.rfind("{"):]))
        if "measured_I" not in vals:  # json block se saaray measured_* uthao
            block = mr.stderr[mr.stderr.rfind("{"):]
            vals = dict(re.findall(r'"(\w+)"\s*:\s*"([^"]+)"', block))
        keys = ["input_i", "input_tp", "input_lra", "input_thresh", "target_offset"]
        if all(k in vals for k in keys):
            ln += (f":measured_I={vals['input_i']}:measured_TP={vals['input_tp']}"
                   f":measured_LRA={vals['input_lra']}:measured_thresh={vals['input_thresh']}"
                   f":offset={vals['target_offset']}:linear=true")
    chain = PRE_FILTER + ",loudnorm=" + ln + "," + POST_FILTER + \
        f",afade=t=in:st=0:d=0.08:c=qsin," + end_chain(ff, p)
    tmp = p.with_suffix(".autotune.tmp.mp3")
    cmd = [
        ff, "-hide_banner", "-y", "-i", str(p),
        "-af", chain,
        "-ar", "24000", "-ac", "1", "-b:a", "48k",
        str(tmp),
    ]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(f"ffmpeg fail {p.name}:\n{r.stderr[-1500:]}")
    tmp.replace(p)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("files", nargs="*", help="MP3 files (default: --para/--all auto)")
    ap.add_argument("--para", type=int, help="Sirf is para ki mojooda MP3s")
    ap.add_argument("--all", action="store_true", help="Tarjuma-audio ki saari mojooda MP3s")
    ap.add_argument("--force", action="store_true", help="Pehle se processed bhi dobara karo")
    ap.add_argument("--end-fix", action="store_true",
                    help="Sirf ayah-end ki naram decay lagao (purani tuned files ke liye; full autotune nahi)")
    args = ap.parse_args()

    if args.files:
        targets = [Path(f) for f in args.files]
    elif args.para:
        targets = sorted((BASE / f"para-{args.para:02d}").glob("*.mp3"))
    elif args.all:
        targets = sorted(BASE.glob("para-*/*.mp3"))
    else:
        ap.error("files, --para ya --all dein")

    state = {}
    if STATE.exists():
        state = json.loads(STATE.read_text(encoding="utf-8"))
    endfix_state = {}
    if ENDFIX_STATE.exists():
        endfix_state = json.loads(ENDFIX_STATE.read_text(encoding="utf-8"))
    ff = ffmpeg_exe()
    done = skipped = 0
    for p in targets:
        if not p.exists():
            print(f"skip (missing): {p}")
            continue
        rel = str(p.relative_to(ROOT)) if p.is_relative_to(ROOT) else str(p)
        if args.end_fix:
            if not args.force and endfix_state.get(rel) == sha256(p):
                skipped += 1
                continue
            tmp = p.with_suffix(".endfix.tmp.mp3")
            cmd = [ff, "-hide_banner", "-y", "-i", str(p), "-af", end_chain(ff, p),
                   "-ar", "24000", "-ac", "1", "-b:a", "48k", str(tmp)]
            r = subprocess.run(cmd, capture_output=True, text=True)
            if r.returncode != 0:
                tmp.unlink(missing_ok=True)
                raise RuntimeError(f"ffmpeg fail {p.name}:\n{r.stderr[-1500:]}")
            tmp.replace(p)
            endfix_state[rel] = sha256(p)
            # autotune state bhi update karo warna agla autotune isay dobara full-tune karega
            state[rel] = endfix_state[rel]
            done += 1
            print(f"end-fixed: {rel}")
            continue
        if not args.force and state.get(rel) == sha256(p):
            skipped += 1
            continue
        process(ff, p)
        state[rel] = sha256(p)
        endfix_state[rel] = sha256(p)  # naya ending isi mein shamil hai
        done += 1
        print(f"autotuned: {rel}")
    STATE.write_text(json.dumps(state, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    ENDFIX_STATE.write_text(json.dumps(endfix_state, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(f"done={done} skipped(already)={skipped} total={len(targets)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
