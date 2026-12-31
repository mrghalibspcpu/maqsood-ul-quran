#!/usr/bin/env python3
"""
tarjuma-audio/manifest.json update karo — har para mein kitni MP3 files
tayyar hain, ye gin kar saaf progress likho.

Usage: python3 scripts/tarjuma-audio/update_manifest.py
"""

import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "tarjuma-audio"
MASTER = ROOT / "maqsood_ul_quran_master.json"


def main() -> int:
    data = json.loads(MASTER.read_text(encoding="utf-8"))
    per_para = Counter(a["para_number"] for a in data["ayahs"])

    paras = []
    total_done = 0
    for p in range(1, 31):
        folder = BASE / f"para-{p:02d}"
        files = sorted(folder.glob("*.mp3")) if folder.exists() else []
        # khaali / tooti files ginna nahi
        files = [f for f in files if f.stat().st_size > 1024]
        paras.append({
            "para": p,
            "folder": f"para-{p:02d}",
            "total_ayahs": per_para[p],
            "audio_files_ready": len(files),
            "status": "complete" if len(files) == per_para[p] else ("in-progress" if files else "not-started"),
        })
        total_done += len(files)

    manifest = {
        "total_ayahs": len(data["ayahs"]),
        "audio_files_ready": total_done,
        "progress_percent": round(total_done * 100 / len(data["ayahs"]), 2),
        "voice": "voice-00 — male, narration, language ur (Hindi-script input); FINAL confirmed by user (same voice as Ayat-ul-Kursi pilot)",
        "paras": paras,
    }
    out = BASE / "manifest.json"
    out.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{total_done}/{len(data['ayahs'])} ayah audios ready -> {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
