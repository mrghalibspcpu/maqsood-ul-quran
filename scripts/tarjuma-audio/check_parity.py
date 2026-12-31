#!/usr/bin/env python3
"""
Wording parity check: app ka Urdu tarjuma (master JSON) vs audio wali
Hindi-script reviewed text (_work/para-XX.jsonl).

Qaida (user faisla): audio ke alfaz app wale Urdu tarjume ke alfaz hi hone
chahiyein — flow ki wajah se bhi koi lafz add/drop/change nahi. Flow sirf
bracket ke andar ki wording se theek hoga, aur wohi tabdeeli pehle Urdu
repo (DB + master JSON + public data) mein hogi, phir audio mein.

Ye script machine-checkable hisse pakarta hai:
  1. یعنی (Urdu) ki tadad == यानी (Hindi) ki tadad, har reviewed ayah mein
  2. Audio text mein qausain ( ) ya Symbol ﷺ reh to nahi gaya
  3. Har bracket wala Urdu hissa list karta hai manual audit ke liye
     (ke koi bracket lafz audio mein reh/beh to nahi gaya)

Bola gaya hisaab: pronunciation spellings (یہ→ये, وہ→वो, مہر→मोहर) wording
change nahi hain — ye wohi Hindi-script strategy hai jo user ne approve ki.
ﷺ ki awaz mein mukammal "sallallahu alaihi wasallam" parhna usi symbol ke
alfaz ki tawsi hai, is liye audio mein symbol hona hi ghalti hai.

Usage: python3 scripts/tarjuma-audio/check_parity.py [--para 1]
Exit code 1 agar koi mismatch mile.
"""

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / "tarjuma-audio" / "_work"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--para", type=int, help="Sirf ye para check karo")
    args = ap.parse_args()

    files = sorted(WORK.glob("para-*.jsonl")) if not args.para else [WORK / f"para-{args.para:02d}.jsonl"]
    problems = 0
    checked = 0
    for f in files:
        if not f.exists():
            continue
        for line in f.read_text(encoding="utf-8").splitlines():
            r = json.loads(line)
            if not r["status"].startswith("reviewed"):
                continue
            checked += 1
            # Sirf alag lafz ginna hai — "दरमियानी" ke andar "यानी" aksar
            # aana mismatch nahi hai.
            ur_yani = len(re.findall(r"(?<![\u0600-\u06FF])یعنی(?![\u0600-\u06FF])", r["urdu"]))
            hi_yani = len(re.findall(r"(?<![\u0900-\u097F])यानी(?![\u0900-\u097F])", r["hindi_script"]))
            if ur_yani != hi_yani:
                print(f"MISMATCH {r['surah']}:{r['ayah']} urdu یعنی={ur_yani} audio यानी={hi_yani}")
                problems += 1
            if "(" in r["hindi_script"] or ")" in r["hindi_script"] or "ﷺ" in r["hindi_script"]:
                print(f"MISMATCH {r['surah']}:{r['ayah']} audio text mein qausain/symbol reh gaya")
                problems += 1
            brackets = re.findall(r"\(([^)]+)\)", r["urdu"])
            if brackets:
                print(f"{r['surah']}:{r['ayah']} brackets={brackets}")
    print(f"\nchecked reviewed ayahs={checked} problems={problems}")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
