# Tarjuma Audio — Ayah-by-Ayah

Maqsood-ul-Quran Urdu tarjume ki ayah-by-ayah audios. App in files ko fetch
kar ke "Tarjuma Suno" feature dega. Mukammal plan: `docs/TARJUMA_AUDIO_PLAN.md`

## Structure

- `para-01/` … `para-30/` — har para ki MP3 files. File naam = global ayah id
  (`0001.mp3` = Surah 1 Ayah 1 … `6236.mp3` = Surah 114 Ayah 6).
- `_work/para-XX.jsonl` — har ayah ka asal Urdu tarjuma + Hindi script draft
  jis par audio banegi. Review ke baad hi voice par jati hai.
- `manifest.json` — progress (kitne paras / kitni ayahs tayyar).
- `samples/` — voice selection / pilot ke test clips.

## Rules

1. Sirf **ek final male voice** poore Quran ke liye — **LOCKED: `voice-00` (male, narration, ur, Hindi-script input)**, user-selected. Pilot: `samples/PILOT.md`.
2. Tarjuma har lafz Maqsood-ul-Quran ka hi hoga — sirf TTS input Hindi script mein.
3. Kaam para-wise save hoga; har para `scripts/tarjuma-audio/` se banta hai.
4. Ye files `public/` mein nahi jayengi (APK size), app online fetch + cache karega.
5. Har clip par `scripts/tarjuma-audio/autotune.py` ka gentle polish lazmi hai
   (loudness barabar ≈ -16.8 LUFS, warmth, halki room goonj) — tafseel plan ke Section 4b mein.
6. **End-fix:** ayah-end ki robotic feel khatam karne ke liye naram decay fade
   (`autotune.py --end-fix`) har para par lazmi. Echo sirf boht halki room wali
   rakhenge — zyada echo tarjuma ko mushkil bana deti hai (plan Section 4b).
7. **Bracket-flow qaida:** asal Urdu tarjuma change nahi hoga; audio text mein
   `( )` wale alfaz jumle ke flow mein milay jayenge (`, यानी ...` waghera)
   taake rawani barqarar rahe — tafseel plan Section 4c mein.
8. Uchchar qaida: Urdu `وہ` ko Hindi script mein **वो** likhein (वह nahi — warna "weh" bolta hai), `یہ` ko **ये**. Converter dictionary mein ye fix mojood hai.
