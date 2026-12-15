#!/usr/bin/env python3
"""
Builds optimized offline JSON bundles from maqsood_ul_quran_master.db
for the Maqsood ul Quran web & Android Capacitor app.
"""
import json
import os
import re
import shutil
import sqlite3

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(ROOT, "maqsood_ul_quran_master.db")
OUT_DIR = os.path.join(ROOT, "public", "data")
SURAHS_DIR = os.path.join(OUT_DIR, "surahs")
FONTS_DIR = os.path.join(ROOT, "public", "fonts")

# Standard Romanized Surah names + popular search aliases (1..114)
SURAH_ROMAN = {
    1: ("Al-Fatihah", "fatiha alfatiha opening hmd"),
    2: ("Al-Baqarah", "baqara baqarah cow kursi"),
    3: ("Aal-e-Imran", "imran ali imran"),
    4: ("An-Nisa", "nisa nissa women"),
    5: ("Al-Maidah", "maida maidah table"),
    6: ("Al-An'am", "anam anaam cattle"),
    7: ("Al-A'raf", "araf aaraaf heights"),
    8: ("Al-Anfal", "anfal spoils"),
    9: ("At-Tawbah", "tauba tawbah toba repentance"),
    10: ("Yunus", "yunus younus jonah"),
    11: ("Hud", "hud hood"),
    12: ("Yusuf", "yusuf yousuf joseph"),
    13: ("Ar-Ra'd", "rad raad thunder"),
    14: ("Ibrahim", "ibrahim abraham"),
    15: ("Al-Hijr", "hijr"),
    16: ("An-Nahl", "nahl bee"),
    17: ("Al-Isra", "isra bani israel miraj"),
    18: ("Al-Kahf", "kahf kahaf cave juma friday"),
    19: ("Maryam", "maryam mariam mary"),
    20: ("Ta-Ha", "taha ta ha"),
    21: ("Al-Anbiya", "anbiya ambiya prophets"),
    22: ("Al-Hajj", "hajj pilgrimage"),
    23: ("Al-Mu'minun", "muminun mominoon believers"),
    24: ("An-Nur", "nur noor light"),
    25: ("Al-Furqan", "furqan criterion"),
    26: ("Ash-Shu'ara", "shuara poets"),
    27: ("An-Naml", "naml ant"),
    28: ("Al-Qasas", "qasas stories"),
    29: ("Al-Ankabut", "ankabut spider"),
    30: ("Ar-Rum", "rum room romans"),
    31: ("Luqman", "luqman"),
    32: ("As-Sajdah", "sajdah sajda prostration"),
    33: ("Al-Ahzab", "ahzab"),
    34: ("Saba", "saba sheba"),
    35: ("Fatir", "fatir originator"),
    36: ("Ya-Sin", "yaseen yasin ya sin heart"),
    37: ("As-Saffat", "saffat"),
    38: ("Sad", "sad saad"),
    39: ("Az-Zumar", "zumar"),
    40: ("Ghafir", "ghafir momin mumin"),
    41: ("Fussilat", "fussilat ha mim sajdah"),
    42: ("Ash-Shura", "shura consultation"),
    43: ("Az-Zukhruf", "zukhruf"),
    44: ("Ad-Dukhan", "dukhan smoke"),
    45: ("Al-Jathiyah", "jathiya jasiya"),
    46: ("Al-Ahqaf", "ahqaf"),
    47: ("Muhammad", "muhammad mohammad"),
    48: ("Al-Fath", "fath fatah victory"),
    49: ("Al-Hujurat", "hujurat rooms"),
    50: ("Qaf", "qaf qaaf"),
    51: ("Adh-Dhariyat", "dhariyat zariyat"),
    52: ("At-Tur", "tur toor mount"),
    53: ("An-Najm", "najm star"),
    54: ("Al-Qamar", "qamar moon"),
    55: ("Ar-Rahman", "rahman rehman arrahman"),
    56: ("Al-Waqiah", "waqiah waqia waaqia inevitable rizq"),
    57: ("Al-Hadid", "hadid hadeed iron"),
    58: ("Al-Mujadila", "mujadila mujadalah"),
    59: ("Al-Hashr", "hashr exile"),
    60: ("Al-Mumtahanah", "mumtahana"),
    61: ("As-Saff", "saff ranks"),
    62: ("Al-Jumu'ah", "jumah jumuah juma friday"),
    63: ("Al-Munafiqun", "munafiqun munafiqoon"),
    64: ("At-Taghabun", "taghabun"),
    65: ("At-Talaq", "talaq divorce"),
    66: ("At-Tahrim", "tahrim tahreem"),
    67: ("Al-Mulk", "mulk tabarak dominion night"),
    68: ("Al-Qalam", "qalam pen"),
    69: ("Al-Haqqah", "haqqah reality"),
    70: ("Al-Ma'arij", "maarij"),
    71: ("Nuh", "nuh nooh noah"),
    72: ("Al-Jinn", "jinn jin"),
    73: ("Al-Muzzammil", "muzzammil muzammil"),
    74: ("Al-Muddaththir", "muddaththir mudassir"),
    75: ("Al-Qiyamah", "qiyamah qiyama resurrection"),
    76: ("Al-Insan", "insan dahr man"),
    77: ("Al-Mursalat", "mursalat"),
    78: ("An-Naba", "naba amma news"),
    79: ("An-Nazi'at", "naziat"),
    80: ("Abasa", "abasa"),
    81: ("At-Takwir", "takwir"),
    82: ("Al-Infitar", "infitar"),
    83: ("Al-Mutaffifin", "mutaffifin"),
    84: ("Al-Inshiqaq", "inshiqaq"),
    85: ("Al-Buruj", "buruj burooj"),
    86: ("At-Tariq", "tariq"),
    87: ("Al-A'la", "ala aala"),
    88: ("Al-Ghashiyah", "ghashiyah ghashiya"),
    89: ("Al-Fajr", "fajr dawn"),
    90: ("Al-Balad", "balad city"),
    91: ("Ash-Shams", "shams sun"),
    92: ("Al-Layl", "layl lail night"),
    93: ("Ad-Duha", "duha zuha morning"),
    94: ("Ash-Sharh", "sharh inshirah alam nashrah"),
    95: ("At-Tin", "tin teen fig"),
    96: ("Al-Alaq", "alaq iqra clot"),
    97: ("Al-Qadr", "qadr qadar night of decree"),
    98: ("Al-Bayyinah", "bayyinah"),
    99: ("Az-Zalzalah", "zalzalah zilzal earthquake"),
    100: ("Al-Adiyat", "adiyat"),
    101: ("Al-Qari'ah", "qariah"),
    102: ("At-Takathur", "takathur takasur"),
    103: ("Al-Asr", "asr time"),
    104: ("Al-Humazah", "humazah"),
    105: ("Al-Fil", "fil feel elephant"),
    106: ("Quraysh", "quraysh quraish"),
    107: ("Al-Ma'un", "maun maoon"),
    108: ("Al-Kawthar", "kawthar kausar kawsar"),
    109: ("Al-Kafirun", "kafirun kafiroon"),
    110: ("An-Nasr", "nasr help"),
    111: ("Al-Masad", "masad lahab"),
    112: ("Al-Ikhlas", "ikhlas qul huwallah tawheed"),
    113: ("Al-Falaq", "falaq daybreak"),
    114: ("An-Nas", "nas naas mankind"),
}

PARA_NAMES_UR = {
    1: "الم", 2: "سیقول", 3: "تلک الرسل", 4: "لن تنالوا", 5: "والمحصنت",
    6: "لا یحب اللہ", 7: "واذا سمعوا", 8: "ولو اننا", 9: "قال الملا", 10: "واعلموا",
    11: "یعتذرون", 12: "وما من دابۃ", 13: "وما ابری", 14: "ربما", 15: "سبحن الذی",
    16: "قال الم", 17: "اقترب للناس", 18: "قد افلح", 19: "وقال الذین", 20: "امن خلق",
    21: "اتل ما اوحی", 22: "ومن یقنت", 23: "ومالی", 24: "فمن اظلم", 25: "الیہ یرد",
    26: "حم", 27: "قال فما خطبکم", 28: "قد سمع اللہ", 29: "تبارک الذی", 30: "عم یتساءلون",
}

def short_urdu_name(name_ur: str) -> str:
    return re.sub(r"^سورۃ\s+", "", name_ur).strip()

def short_arabic_name(name_ar: str) -> str:
    return re.sub(r"^سورة\s+", "", name_ar).strip()

def main():
    os.makedirs(SURAHS_DIR, exist_ok=True)
    os.makedirs(FONTS_DIR, exist_ok=True)

    # Copy font files with URL-safe names (preserving every single glyph)
    font_map = [
        ("Al Qalam Quran Majeed Web.ttf", "al-qalam-quran.ttf"),
        ("Jameel Noori Nastaleeq Regular.ttf", "jameel-noori-nastaleeq.ttf"),
    ]
    for src_name, dst_name in font_map:
        src = os.path.join(ROOT, src_name)
        dst = os.path.join(FONTS_DIR, dst_name)
        if os.path.exists(src):
            shutil.copy2(src, dst)
            print(f"Copied font {src_name} -> public/fonts/{dst_name} ({os.path.getsize(dst):,} bytes)")
        else:
            raise FileNotFoundError(f"Missing font file: {src}")

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    metadata = {row["key"]: row["value"] for row in cur.execute("SELECT key, value FROM metadata")}

    surahs_rows = cur.execute("SELECT * FROM surahs ORDER BY surah_number").fetchall()
    ayahs_rows = cur.execute("SELECT * FROM ayahs ORDER BY surah_number, ayah_number").fetchall()
    corrections_rows = cur.execute("SELECT * FROM corrections ORDER BY id").fetchall()

    # Group ayahs by surah and compute stats
    by_surah = {}
    by_para = {}
    sajdah_list = []

    search_index = []

    for row in ayahs_rows:
        sn = row["surah_number"]
        an = row["ayah_number"]
        pn = row["para_number"]
        aid = row["id"]

        ayah_obj = {
            "id": aid,
            "a": an,
            "p": pn,
            "mz": row["manzil_number"],
            "r": row["ruku_number"],
            "sr": row["surah_ruku_number"],
            "jr": row["juz_ruku_number"],
            "rc": row["ruku_ayah_count"],
            "sj": int(row["is_sajdah"] or 0),
            "sjn": row["sajdah_number"],
            "sjt": row["sajdah_type"],
            "ar": row["arabic_text"],
            "ur": row["urdu_translation"],
        }
        by_surah.setdefault(sn, []).append(ayah_obj)

        p_info = by_para.setdefault(pn, {
            "para": pn,
            "nameUr": PARA_NAMES_UR.get(pn, f"پارہ {pn}"),
            "startSurah": sn,
            "startAyah": an,
            "endSurah": sn,
            "endAyah": an,
            "ayahCount": 0,
            "rukus": set(),
            "surahs": [],
        })
        p_info["endSurah"] = sn
        p_info["endAyah"] = an
        p_info["ayahCount"] += 1
        if row["ruku_number"] is not None:
            p_info["rukus"].add(row["ruku_number"])
        if sn not in p_info["surahs"]:
            p_info["surahs"].append(sn)

        if row["is_sajdah"]:
            sajdah_list.append({
                "sajdahNumber": row["sajdah_number"],
                "surah": sn,
                "ayah": an,
                "para": pn,
                "type": row["sajdah_type"],
                "ar": row["arabic_text"],
                "ur": row["urdu_translation"],
            })

        search_index.append([sn, an, pn, row["arabic_text"], row["urdu_translation"]])

    surahs_meta = []
    for row in surahs_rows:
        sn = row["surah_number"]
        s_ayahs = by_surah[sn]
        paras_set = []
        for a in s_ayahs:
            if a["p"] not in paras_set:
                paras_set.append(a["p"])
        sajdahs = [a["a"] for a in s_ayahs if a["sj"] == 1]
        roman, aliases = SURAH_ROMAN.get(sn, (f"Surah {sn}", ""))

        surahs_meta.append({
            "n": sn,
            "ar": row["surah_name_arabic"],
            "arShort": short_arabic_name(row["surah_name_arabic"]),
            "ur": row["surah_name_urdu"],
            "urShort": short_urdu_name(row["surah_name_urdu"]),
            "roman": roman,
            "aliases": aliases,
            "ta": row["tasmiyah_arabic"],
            "tu": row["tasmiyah_urdu"],
            "ac": row["ayah_count"],
            "range": row["ayah_range"],
            "mz": row["manzil_number"],
            "rk": row["ruku_count"],
            "paras": paras_set,
            "startId": s_ayahs[0]["id"],
            "sajdahs": sajdahs,
        })

        # Write per-surah JSON
        with open(os.path.join(SURAHS_DIR, f"{sn}.json"), "w", encoding="utf-8") as f:
            json.dump({"n": sn, "ayahs": s_ayahs}, f, ensure_ascii=False, separators=(",", ":"))

    surah_lookup = {s["n"]: s for s in surahs_meta}
    for sj in sajdah_list:
        sj["surahNameUr"] = surah_lookup[sj["surah"]]["ur"]
        sj["surahNameAr"] = surah_lookup[sj["surah"]]["ar"]

    paras_list = []
    for pn in sorted(by_para.keys()):
        p = by_para[pn]
        paras_list.append({
            "para": p["para"],
            "nameUr": p["nameUr"],
            "startSurah": p["startSurah"],
            "startAyah": p["startAyah"],
            "startSurahUr": surah_lookup[p["startSurah"]]["urShort"],
            "endSurah": p["endSurah"],
            "endAyah": p["endAyah"],
            "endSurahUr": surah_lookup[p["endSurah"]]["urShort"],
            "ayahCount": p["ayahCount"],
            "rukuCount": len(p["rukus"]),
            "surahs": p["surahs"],
        })

    # Manzils index (1..7)
    manzils_map = {}
    for s in surahs_meta:
        m = manzils_map.setdefault(s["mz"], {"manzil": s["mz"], "startSurah": s["n"], "endSurah": s["n"], "surahCount": 0, "ayahCount": 0})
        m["endSurah"] = s["n"]
        m["surahCount"] += 1
        m["ayahCount"] += s["ac"]
    manzils_list = []
    for mz in sorted(manzils_map.keys()):
        m = manzils_map[mz]
        m["startSurahUr"] = surah_lookup[m["startSurah"]]["urShort"]
        m["endSurahUr"] = surah_lookup[m["endSurah"]]["urShort"]
        manzils_list.append(m)

    corrections = [dict(r) for r in corrections_rows]

    with open(os.path.join(OUT_DIR, "meta.json"), "w", encoding="utf-8") as f:
        json.dump({
            "metadata": metadata,
            "surahs": surahs_meta,
            "sajdahs": sorted(sajdah_list, key=lambda x: x["sajdahNumber"] or 0),
        }, f, ensure_ascii=False, separators=(",", ":"))

    with open(os.path.join(OUT_DIR, "paras.json"), "w", encoding="utf-8") as f:
        json.dump({"paras": paras_list, "manzils": manzils_list}, f, ensure_ascii=False, separators=(",", ":"))

    with open(os.path.join(OUT_DIR, "search-index.json"), "w", encoding="utf-8") as f:
        json.dump(search_index, f, ensure_ascii=False, separators=(",", ":"))

    with open(os.path.join(OUT_DIR, "corrections.json"), "w", encoding="utf-8") as f:
        json.dump(corrections, f, ensure_ascii=False, separators=(",", ":"))

    conn.close()

    total_bytes = 0
    for dp, _, fns in os.walk(OUT_DIR):
        for fn in fns:
            total_bytes += os.path.getsize(os.path.join(dp, fn))
    print(f"Generated 114 surah JSONs + meta + paras + search-index + corrections")
    print(f"meta.json: {os.path.getsize(os.path.join(OUT_DIR, 'meta.json')):,} bytes")
    print(f"search-index.json: {os.path.getsize(os.path.join(OUT_DIR, 'search-index.json')):,} bytes")
    print(f"Total public/data size: {total_bytes / 1024 / 1024:.2f} MB")

if __name__ == "__main__":
    main()
