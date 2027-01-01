#!/usr/bin/env python3
"""
Urdu (Maqsood-ul-Quran translation) -> Hindi script (Devanagari) DRAFT converter.

Purpose:
    Tarjuma audio banane se pehle har ayah ka Urdu tarjuma Hindi script mein
    likhna hai taake TTS voice saaf uchchar kare (Urdu mein airaab aksar nahi
    hota, is liye seedha Urdu script parhne par ghalti hoti hai).

Ye converter DRAFT banata hai. Har para ki Hindi script voice par jane se
PEHLE review honi chahiye (mushkil alfaz, dictionary). Review ke baad hi
audio banni chahiye — dekho docs/TARJUMA_AUDIO_PLAN.md

Usage:
    python3 scripts/tarjuma-audio/urdu_to_hindi.py --para 1
    python3 scripts/tarjuma-audio/urdu_to_hindi.py --para 1 --out tarjuma-audio/_work/para-01.jsonl
    python3 scripts/tarjuma-audio/urdu_to_hindi.py --all --check

Input (asal jo kabhi change nahi hota): maqsood_ul_quran_master.json
Output: JSONL, har line ek ayah:
    {"id":1,"surah":1,"ayah":1,"para":1,"urdu":"...","hindi_script":"...",
     "audio_file":"para-01/0001.mp3","status":"draft-needs-review"}
"""

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MASTER = ROOT / "maqsood_ul_quran_master.json"

# --- Harf ba harf mapping -------------------------------------------------
CONS = {
    "ب": "ब", "پ": "प", "ت": "त", "ٹ": "ट", "ث": "स", "ج": "ज", "چ": "च",
    "ح": "ह", "خ": "ख़", "د": "द", "ڈ": "ड", "ذ": "ज़", "ر": "र", "ڑ": "ड़",
    "ز": "ज़", "ژ": "झ़", "س": "स", "ش": "श", "ص": "स", "ض": "ज़", "ط": "त",
    "ظ": "ज़", "غ": "ग़", "ف": "फ़", "ق": "क़", "ک": "क", "گ": "ग", "ل": "ल",
    "م": "म", "ن": "न", "ہ": "ह", "ۃ": "ह", "ة": "ह",
}
ASPIRATE = {"ब": "भ", "प": "फ", "त": "थ", "ट": "ठ", "च": "छ", "ज": "झ",
            "द": "ध", "ड": "ढ", "क": "ख", "ग": "घ"}

# Aam alfaz jahan khud-ba-khud uchchar ghalat niklega — pehle ye dictionary.
# Review mein yahan aur alfaz barhaye ja sakte hain.
SPECIAL_WORDS = {
    "اللہ": "अल्लाह", "الله": "अल्लाह",
    "میں": "मैं", "ہیں": "हैं", "ہے": "है", "ہوں": "हूँ",
    "اسلام": "इस्लाम", "قرآن": "क़ुरआन", "رسول": "रसूल",
    "محمد": "मुहम्मद", "انسان": "इंसान", "ایمان": "ईमान",
    "دنیا": "दुनिया", "لوگ": "लोग", "کبھی": "कभी",
    "اور": "और", "جو": "जो", "وہ": "वो", "یہ": "ये",  # NOTE: woh ko vah/weh nahi, wo parhna hai — user feedback 2:2
    "وہی": "वही",
    "کا": "का", "کی": "की", "کو": "को", "کے": "के",
    "اسی": "इसी", "اسے": "उसे", "انہیں": "उन्हें", "انہوں": "उन्होंने",
    "ہمیں": "हमें", "تمہیں": "तुम्हें", "تم": "तुम", "ہم": "हम",
    "ایک": "एक", "دو": "दो", "پر": "पर", "ہی": "ही",
    "ان": "उन", "نہ": "न", "کہ": "कि", "راستہ": "रास्ता", "راستے": "रास्ते",
    "علم": "इल्म", "تعریفیں": "तारीफ़ें", "تعریف": "तारीफ़",
    "کیونکہ": "क्योंकि", "شکر": "शुक्र", "صرف": "सिर्फ़", "دن": "दिन",
    "مالک": "मालिक", "پروردگار": "परवरदिगار", "مہربان": "मेहरबान",
}

ALIF = "ا"
ALIF_MADDA = "آ"
WAO = "و"
YEH = "ی"
BARI_YEH = "ے"
NOON_GHUNNA = "ں"
NAMED = {"\u067e", "\u0688", "\u0691"}
DIACRITICS = set(chr(c) for c in range(0x064B, 0x0653))  # zabar/zer/pesh/shadda...


def convert_word(word: str) -> str:
    if word in SPECIAL_WORDS:
        return SPECIAL_WORDS[word]
    out: list[str] = []

    def append_vowel(sign: str) -> None:
        if out:
            out.append(sign)
        else:
            out.append({"ा": "आ", "ी": "ई", "ु": "उ", "ो": "ओ", "े": "ए"}.get(sign, sign))

    letters = [c for c in word]  # diacritics loop mein skip honge
    for i, ch in enumerate(letters):
        nxt = letters[i + 1] if i + 1 < len(letters) else ""
        prev = letters[i - 1] if i > 0 else ""
        if ch in DIACRITICS:
            continue
        if ch == ALIF_MADDA:
            if i == 0:
                out.append("आ")
            else:
                append_vowel("ा")
        elif ch == ALIF:
            if i == 0:
                if nxt == BARI_YEH:
                    out.append("ऐ")
                else:
                    out.append("अ")
            else:
                append_vowel("ा")
        elif ch == WAO:
            if i == 0:
                out.append("व")
            elif nxt == ALIF:
                out.append("व")
            elif nxt == "" or nxt == NOON_GHUNNA or nxt in CONS:
                append_vowel("ो")
            else:
                out.append("व")
        elif ch == YEH:
            if i == 0:
                out.append("य")
            elif prev == ALIF or prev == ALIF_MADDA:
                out.append("य")
            elif nxt == ALIF:
                out.append("य")
            elif nxt == WAO:
                out.append("य")  # کیوں -> क्यों
            elif nxt == BARI_YEH:
                append_vowel("ि")  # لیے -> लिए, دیجیے -> दीजिए
            else:
                append_vowel("ी")
        elif ch == BARI_YEH:
            if prev == YEH:
                out.append("य")
                out.append("े")  # لیے -> ल + ि + य + े
            elif out:
                append_vowel("े")
            else:
                out.append("ए")
        elif ch == NOON_GHUNNA:  # ں
            out.append("ं")
        elif ch == "ھ":  # do-chashmi he -> pichle harf ko aspirate karo
            if out and out[-1] in ASPIRATE:
                out[-1] = ASPIRATE[out[-1]]
            elif out:
                out.append("्ह")
            else:
                out.append("ह")
        elif ch == "ع":  # ain
            if i == 0:
                out.append("अ")
            # darmiyan/akhir mein khamosh (makhraj aksar halka hota hai)
        elif ch == "ء":  # hamza
            if i == 0:
                out.append("अ")
        elif ch == "ئ":
            if i == 0:
                out.append("इ")
            elif prev in (ALIF, ALIF_MADDA):
                out.append("य")  # جائے -> जाए
            else:
                append_vowel("ि")
        elif ch == "ؤ":
            if i == 0:
                out.append("ओ")
            else:
                append_vowel("ो")
        elif ch in CONS:
            out.append(CONS[ch])
        else:
            out.append(ch)
    return "".join(out)


PUNCT = {
    "۔": "।", "،": ",", "؟": "?", "؛": ";",
    "(": "", ")": "", "«": "", "»": "", "“": "", "”": '"',
}


def urdu_to_hindi(text: str) -> str:
    """Poora jumla: Urdu -> Hindi script draft (punctuation saaf karke)."""
    chunks = re.findall(r"[\u0621-\u06D3]+|\d+|[^\w\s]|[\u0660-\u0669]+|\s+", text, flags=re.UNICODE)
    parts: list[str] = []
    for tok in chunks:
        if tok.isspace():
            parts.append(" ")
        elif tok.isdigit() or re.fullmatch(r"[\u0660-\u0669]+", tok):
            parts.append(tok.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩०१२३४५६७८९", "01234567890123456789")))
        elif tok in PUNCT:
            parts.append(PUNCT[tok])
        elif "-" in tok:
            parts.append("-".join(convert_word(w) for w in tok.split("-") if w))
        elif re.search(r"[\u0621-\u06D3]", tok):
            parts.append(convert_word(tok))
        else:
            parts.append(tok)
    s = "".join(parts)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r" ([,;?।])", r"\1", s)
    # Bracket-flow qaida: "(یعنی ...)" wali wazahat se pehle comma taake
    # awaz jumle ke flow mein bare, rukawat lage hi nahi.
    s = s.replace(" यानी ", ", यानी ").replace(",, यानी", ", यानी")
    s = re.sub(r"\s*-\s*", "-", s)
    return s


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--para", type=int, help="Sirf ye para (1-30)")
    ap.add_argument("--surah", type=int, help="Sirf ye surah")
    ap.add_argument("--all", action="store_true", help="Saaray 6236 ayahs")
    ap.add_argument("--out", help="Output JSONL file (default: stdout ya _work/para-XX.jsonl)")
    ap.add_argument("--check", action="store_true", help="Sirf counts print karo, file mat likho")
    args = ap.parse_args()

    data = json.loads(MASTER.read_text(encoding="utf-8"))
    ayahs = data["ayahs"]
    if args.para:
        ayahs = [a for a in ayahs if a["para_number"] == args.para]
    elif args.surah:
        ayahs = [a for a in ayahs if a["surah_number"] == args.surah]
    elif not args.all:
        ap.error("--para, --surah ya --all mein se ek zaroor dein")

    rows = []
    for a in ayahs:
        rows.append({
            "id": a["id"],
            "surah": a["surah_number"],
            "ayah": a["ayah_number"],
            "para": a["para_number"],
            "urdu": a["urdu_translation"],
            "hindi_script": urdu_to_hindi(a["urdu_translation"]),
            "audio_file": f"para-{a['para_number']:02d}/{a['id']:04d}.mp3",
            "status": "draft-needs-review",
        })

    if args.check:
        print(f"ayahs={len(rows)}  urdu_chars={sum(len(r['urdu']) for r in rows)}  hindi_chars={sum(len(r['hindi_script']) for r in rows)}")
        for r in rows[:3]:
            print(r["surah"], r["ayah"], "|", r["urdu"][:60], "=>", r["hindi_script"][:60])
        return 0

    out_path = args.out
    if not out_path and args.para:
        out_path = str(ROOT / "tarjuma-audio" / "_work" / f"para-{args.para:02d}.jsonl")
    if out_path:
        p = Path(out_path)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
        print(f"Wrote {len(rows)} ayahs -> {p}", file=sys.stderr)
    else:
        sys.stdout.write("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
