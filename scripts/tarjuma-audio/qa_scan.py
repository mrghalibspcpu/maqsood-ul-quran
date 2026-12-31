#!/usr/bin/env python3
"""
Audio QA scan: har MP3 asal mein awaz hai ya silent/broken to nahi.

Checks per file:
  - decode error (ffmpeg khol kar puree file decode karta hai)
  - duration aur file size
  - mean/max volume (volumedetect): boht halki = silent jaisi, peak 0dB = clipping
  - lambi khamoshi (silencedetect): shuru/akhir/andar >1.2s waqfa = possible break

Result: tarjuma-audio/_work/QA_REPORT.md mein summary + flagged files.
Exit code 1 agar koi file flag ho (taake batch mein nazar aaye).

Usage: python3 scripts/tarjuma-audio/qa_scan.py [--para 1]
"""

import argparse
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "tarjuma-audio"


def ffmpeg_exe() -> str:
    import shutil
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        sys.exit("ffmpeg nahi mila. Install: pip install imageio-ffmpeg")


def run(ff, args):
    return subprocess.run([ff, "-hide_banner"] + args, capture_output=True, text=True)


def scan_file(ff: str, p: Path) -> dict:
    flags = []
    size = p.stat().st_size
    if size < 8000:
        flags.append(f"boht chhoti file ({size} bytes)")
    info = run(ff, ["-i", str(p)])
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", info.stderr)
    dur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)) if m else 0
    if dur < 1.5:
        flags.append(f"duration boht kam ({dur:.2f}s)")
    ch = info.stderr.count("Audio:")
    st = re.search(r"Audio:.*?(mono|stereo)", info.stderr)
    # decode check
    dec = run(ff, ["-v", "error", "-i", str(p), "-f", "null", "-"])
    if dec.returncode != 0 or dec.stderr.strip():
        flags.append(f"DECODE ERROR: {dec.stderr.strip()[:160]}")
    # volume
    vol = run(ff, ["-i", str(p), "-af", "volumedetect", "-f", "null", "-"])
    mean_m = re.search(r"mean_volume:\s*(-?[\d.]+) dB", vol.stderr)
    max_m = re.search(r"max_volume:\s*(-?[\d.]+) dB", vol.stderr)
    mean = float(mean_m.group(1)) if mean_m else None
    peak = float(max_m.group(1)) if max_m else None
    if mean is not None and mean < -38:
        flags.append(f"boht halki awaz (mean {mean} dB) — silent jaisi?")
    if peak is not None and peak > -0.6:
        flags.append(f"peak {peak} dB — clipping risk")
    # long silences
    sil = run(ff, ["-i", str(p), "-af", "silencedetect=noise=-45dB:d=0.4", "-f", "null", "-"])
    segs = re.findall(r"silence_start:\s*([\d.]+).*?silence_end:\s*([\d.]+).*?silence_duration:\s*([\d.]+)", sil.stderr, re.S)
    long_internal = []
    for s, e, d in segs:
        s, e, d = float(s), float(e), float(d)
        if d > 1.2 and s > 0.5 and e < dur - 0.5:
            long_internal.append((s, d))
    if long_internal:
        flags.append(f"andar lamba waqfa (break?): {[(round(a,1), round(b,1)) for a,b in long_internal]}")
    return {"file": p.relative_to(ROOT), "dur": dur, "size": size,
            "mean": mean, "peak": peak, "channels": st.group(1) if st else "?",
            "flags": flags}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--para", type=int)
    args = ap.parse_args()

    if args.para:
        files = sorted((BASE / f"para-{args.para:02d}").glob("*.mp3"))
    else:
        files = sorted(BASE.glob("para-*/*.mp3"))
    ff = ffmpeg_exe()
    results = []
    for p in files:
        results.append(scan_file(ff, p))
    flagged = [r for r in results if r["flags"]]
    out = BASE / "_work" / "QA_REPORT.md"
    lines = [
        "# Audio QA Scan Report",
        "",
        f"Kul files check: **{len(results)}** — flagged: **{len(flagged)}**",
        "",
        "## Flagged files (masla ho sakta hai — sun kar confirm karein)",
        "",
    ]
    if flagged:
        for r in flagged:
            lines.append(f"- `{r['file']}` ({r['dur']:.1f}s, mean {r['mean']}dB, peak {r['peak']}dB): " + "; ".join(r["flags"]))
    else:
        lines.append("- (koi nahi — sab files decode theek, awaz mojood, koi break nahi)")
    lines += ["", "## Summary (sab files)", "", "| File | Dur(s) | Size(KB) | Mean dB | Peak dB | Ch | Flags |", "|---|---|---|---|---|---|---|"]
    for r in results:
        lines.append(f"| {r['file'].name} | {r['dur']:.1f} | {round(r['size']/1024)} | {r['mean']} | {r['peak']} | {r['channels']} | {'; '.join(r['flags']) if r['flags'] else 'OK'} |")
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"checked={len(results)} flagged={len(flagged)} -> {out}")
    for r in flagged:
        print("FLAG:", r["file"], r["flags"])
    return 1 if flagged else 0


if __name__ == "__main__":
    raise SystemExit(main())
