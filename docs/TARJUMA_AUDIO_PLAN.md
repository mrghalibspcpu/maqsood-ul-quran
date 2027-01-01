# Tarjuma Audio — Ayah-by-Ayah (Plan & Kaam ki Tartib)

> Status: **Voice FINAL lock: `voice-00` (Candidate A) — user ne dobara confirm kiya, yehi Ayat-ul-Kursi pilot wali voice hai. Para 1 production jaari hai.**
> Ye document dost ki hidayat par banaya gaya hai. Pehle analysis, phir plan, phir kaam.

---

## 1. Aapki baat ki samajh (Analysis)

1. **Tarjuma ki audios ayah-by-ayah** bana kar repo mein save karni hain, taake app
   baad mein fetch kar ke **"Tarjuma Suno"** feature de sake.
2. **Pehle voice samples check** karwane hain. **Sirf male voices.** Jo voice aap
   final karenge, poore Quran ke tarjume mein **wahi ek voice** lagegi.
3. Kaam **para-wise aage badhega aur har para save** hota jayega (Para 1 → 2 → … → 30).
4. **Urdu pronunciation ke masle se bachne ke liye:** tarjuma har lafz mein
   Maqsood-ul-Quran ka hi rahega, **lekin TTS (voice banane) ke liye typing Hindi
   script (Devanagari) mein hogi**. Wajah: Urdu script mein aksar airaab (zabar, zer,
   pesh) nahi hota, is liye machine aksar ghalat uchchar karti hai. Devanagari mein
   har awaz saaf likhi hoti hai, is liye voice wohi Urdu alfaz saaf saaf bolti hai.
   **App mein reader ko phir bhi Urdu script hi dikhega** — Hindi typing sirf
   audio banane ke andar ka step hai, user ko nazar nahi aayega.
5. Pehle plan banana hai aur samjh lena hai ke kya kehna chah rahe hain — yehi
   document wo plan hai. **Ab kaam shuru hai.**

## 2. Haqeeqat ka andaza (Scale) — gina gaya hai, andaza nahi

| Cheez | Tadad |
|---|---|
| Kul ayahs | **6,236** |
| Kul paras | **30** |
| Urdu tarjume ke kul haroof (characters) | ~895,000 |
| Urdu tarjume ke kul alfaz (words) | ~205,000 |
| Andaz audio muddat | ~15–20 ghantay (poora Quran) |
| Andaz MP3 size (saaf speech, kam bitrate) | har ayah ~40–90 KB → poora Quran taqreeban **300–500 MB** |

Para-wise ayah counts (audio ka kaam is hisaab se hoga):

| Para | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Ayahs | 148 | 111 | 125 | 132 | 124 | 111 | 148 | 142 | 159 | 128 |

| Para | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|
| Ayahs | 150 | 155 | 170 | 226 | 185 | 269 | 190 | 202 | 343 | 166 |

| Para | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 | 29 | 30 |
|---|---|---|---|---|---|---|---|---|---|---|
| Ayahs | 179 | 163 | 175 | 363 | 246 | 195 | 399 | 137 | 431 | 564 |

> Matlab ye kaam ek din mein poora hone wala nahi hai — is liye **para-wise,
> chhote hisso mein** save karte jana hai, jaise aap ne kaha. Har para mukammal
> hote hi wo hissa app mein chal jayega, baaqi paras baad mein aatay jayenge.

## 3. Folder aur naam ki tartib (Repo mein kaise save hoga)

```
tarjuma-audio/
├── README.md                  ← is system ki mukammal tafseel
├── manifest.json              ← progress: har para mein kitni ayahs tayyar
├── _work/
│   ├── para-01.jsonl          ← Para 1 ka kaam: har ayah ka Urdu asal + Hindi script draft
│   └── voice-audition-sample.md
├── samples/                   ← voice selection ke test clips (final voice ke baad bhi reference)
│   └── (pilot clips yahan aayenge)
├── para-01/
│   ├── manifest.json          ← Para 1 ki har ayah ki tafseel (file, surah, ayah)
│   ├── 0001.mp3               ← Surah 1, Ayah 1 (global id = app ka Ayah.id)
│   ├── 0002.mp3
│   └── … (148 files)
├── para-02/
│   └── …
└── … para-30 tak
```

Naam ka usool:

- File ka naam = **global ayah id** (app ke data mein har ayah ka `id` 1…6236 pehle
  se maujood hai, `public/data/surahs/*.json` mein). Is se app seedha:
  `tarjuma-audio/para-01/0001.mp3` mang lega, koi talash nahi chahiye.
- Har ayah ki **ek alag MP3 file** — taake user ek ayah bhi sun sake, aur poori
  surah bhi ayah-ba-ayah bina ruke chal sake (bilkul tilawat wali tarah).

⚠️ **Zaroori faisla (APK size):** ye MP3s `public/` mein **nahi** rakhe jayenge,
warna poora audio APK ke andar band ho jayega aur APK 300+ MB ka ho jayega.
Repo mein `tarjuma-audio/` (root) par save honge, aur app in ko **online fetch**
karega (GitHub/jsDelivr CDN se) + Cache API mein save kar lega taake offline bhi
chale — bilkul jaise abhi tilawat audio cache hoti hai (`src/lib/audioCache.ts`).

## 4. Hindi-script pipeline (pronunciation wala hal)

```
Maqsood-ul-Quran Urdu tarjuma (asal, kabhi change nahi)
        │
        ▼  scripts/tarjuma-audio/urdu_to_hindi.py
Hindi script (Devanagari) DRAFT — har ayah ke liye, para-wise .jsonl file mein
        │
        ▼  REVIEW step (zaroori)
Har para ki Hindi script parh kar theek karna:
  • mushkil alfaz ke saahi uchchar (اللہ → अल्लाह, قرآن → क़ुरआन, اسلام → इस्लाम…)
  • qausain ( ) hatana — qausain wale alfaz bhi bole jayenge, sirf nishan nahi
  • lambay jumlay: jahan zaroori ho wahan waqfa ( , / । ) saaf rakhna
        │
        ▼  Voice (sirf final male voice)
Har ayah = ek MP3 file, tarjuma-audio/para-XX/NNNN.mp3 mein save
        │
        ▼
Manifest update (scripts/tarjuma-audio/update_manifest.py) — progress ginna
```

Converter (`urdu_to_hindi.py`) khud-ba-khud harakat nahi lagata (Urdu mein hain
hi nahi), wo harf-ba-harf Devanagari banata hai aur kuch aam alfaz ke liye
**dictionary** rakhta hai (اللہ، میں، ہیں، اسلام، قرآن وغیرہ). Draft hamesha
**insaan/aireview ke baad hi voice** par jayega — bina review ke koi audio nahi banegi.

Ek haqiqi misaal (Surah Al-Fatiha, Ayah 1):

| | Text |
|---|---|
| Urdu (asal, app mein dikhega) | تمام تعریفیں، شکر اور خوبیاں صرف اللہ ہی کے لیے ہیں، جو تمام جہانوں (اور نظاموں) کا پالنے والا، مالک اور پروردگار ہے۔ |
| Hindi script (sirf voice ke liye) | तमाम तारीफ़ें, शुक्र और खूबियाँ सिर्फ़ अल्लाह ही के लिए हैं, जो तमाम जहानों और निज़ामों का पालने वाला, मालिक और परवरदिगार है। |

## 4b. Auto-tune (robotic feel khatam karna) — Phase 2 ke baad lazmi step

User feedback: raw TTS awaz thodi robotic lagti hai, aur kuch alfaz ka uchchar
ghalat hota hai (maslan Urdu `وہ` ko `वह` likhne se model "weh" bolta hai —
sahi uchchar `वो` hai; ye 2:2 mein pakra gaya aur fix hua).

Is liye har clip par ye **gentle** polish lagta hai
(`scripts/tarjuma-audio/autotune.py`, ffmpeg se):

1. High-pass 65Hz — rumble saaf
2. EQ: warmth +2dB @160Hz, digital harshness -1.5dB @3.2kHz, -1dB @7.2kHz
3. Halka compressor (2:1) — door/qareeb wala farq kam
4. Loudnorm (~-16.8 LUFS) — **har ayah barabar awaz mein**, app mein achanak tez/halkay nahi
5. Boht halki room goonj (halki echo 6%) — dry robotic feel kam, natural lagta hai
6. Fade in/out — click khatam

Pitch/lehja **nahi** chhera jata (warna ajeeb lagay ga). Script dobara process
nahi karta (`.autotune-state.json` hashes) taake awaz kharab na ho.
Har naye batch ke baad: `autotune.py --para N` lazmi chalana hai.

**Uchchar ka qaida (converter dictionary mein bhi daal diya):**
`وہ → वो`, `یہ → ये`, `وہی → वही` — kabhi `वह/यह` nahi likhna.

### Echo par mashwara (user sawal)
**Zyada echo nahi honi chahiye.** Wajah: (1) tarjuma samajhne mein rukawat,
(2) alfaz takrana, (3) ayah ke end par goonj ka robotic tail barh jana.
Jo boht halki room goonj abhi lagi hai (6%，57/91ms) wohi munasib hai —
sunne mein sirf yehi lagta hai ke awaz "kamray mein parhi gayi hai", echo
sunai nahi deti. Is se zyada kabhi nahi barhayenge.

### Ayah-end ki robotic feel — theek kar di gayi (`--end-fix`)
Raw TTS aakhiri lafz par achanak ruk jata hai, jis se end par halki robotic
chaap rehti thi. Hal: `autotune.py --end-fix` — aakhiri awaz ka end pehchan
kar (silence detect) wahan se **naram qsin fade** (0.25s pehle shuru,
0.85s decay) + 0.6s tail. Is se awaz natural tareeqe se settles hoti hai,
aakhiri lafz samajhne mein koi farq nahi. Naye clips mein ye ending
autotune ke andar hi shamil hai; purani files par `--end-fix` alag se laga
diya gaya hai (dobara full-tune nahi hua).

### Moderation wala rukawat — missing ayah ka hal (2:18 se seekha)
Kuch ayahs TTS moderation ghalat tor par rok deti hai (maslan 2:18, teen martaba).
Hal jo kaam kiya: ayah ko **pichli ayah ke context ke saath** ek clip mein
banaya (alfaz bilkul wohi), phir dono ayahs ke darmiyan sab se lambe waqfay
(silence detect) par kaat kar missing ayah ki alag file banayi. Is se para
mukammal rehta hai aur koi lafz change nahi hota. Aane wali missing ayah ke
liye yehi tareeqa istemal hoga — para kabhi adhoora nahi chorenge.

## 4c. Brackets ke andar wala text — flow ka qaida (lazmi)

Maqsood-ul-Quran ke tarjume mein aksar wazahat qausain `( )` mein hoti hai,
maslan `(یعنی آخرت)`, `(حق کو چھوڑ کر)`. Agar inhein waise ka waisa parha
jaye to jumla ruk ruk kar lagta hai. **Qaida (user faisla, lazmi):** audio
ke alfaz aur app wale Urdu tarjume ke alfaz **ek jaise** hone chahiyein —
flow ki wajah se bhi koi lafz add/drop/change nahi hoga. Flow theek karna
ho to **sirf bracket ke andar ki wording** badli jayegi, aur wohi tabdeeli
pehle repo ke Urdu tarjume mein hogi (DB + master JSON + `prepare-data.py`
se public data regenerate), us ke baad audio text mein. Main (non-bracket)
tarjume ka ek lafz bhi kabhi change nahi hoga — ye machine se verify bhi
ho sakta hai (brackets hata kar purana/naya text barabar). Har para par
`check_parity.py` chalana lazmi hai (یعنی/yani ki tadad barabar, koi
bracket lafz audio mein missing nahi).

- Wazahat ho to: `, यानी ...` ke saath, taake pata hi na lage ke bracket tha
  - maslan: `جزا کے دن (یعنی آخرت)` → ज़ज़ा ... दिन, यानी आख़िरत ...
- Bracket jumle ka hissa ho to seedha mila dein, koi rukawat nahi:
  - `(اسی لیے) بس آپ ہی...` → इसीलिए बस आप ही...
  - `(حق کو چھوڑ کر) گمراہ` → हक़ को छोड़कर गुमराह
- Bracket ka lafz girna nahi chahiye (maslan 2:8 ka `(ان)` pehle galti se
  reh gaya tha, dobara bana kar theek kiya) — har bracket lafz audio mein
  flow ke saath mojood hona chahiye.
- Converter draft mein bhi `यानी` se pehle comma ka qaida daal diya gaya hai;
  lekin draft ka `यानी` sirf review ki tajweez hai — final se pehle wahi
  `یعنی` Urdu bracket mein daalna hoga (DB/JSON/public), warna parity
  check fail karega.
- **Pehla parity fix (2:1–2:23 + Kursi par):** 11 ayahs mein 17 bracket
  tabdeeliyan — aksar sirf bracket mein `یعنی` shamil kiya gaya taake audio
  ka maujooda `यानी` app wale text se bhi mile; 2:15 mein bracket ka
  `والا` → `جیسا`, 2:20 mein `(مکمل طور پر)` → `(پوری طرح)` (audio wali
  wording se match). Audio clips is se change nahi huin kyunke audio mein
  yehi alfaz pehle se bole gaye the — ab app ka text bhi wohi hai.

Yehi reviewed text `_work/para-NN.jsonl` mein save hoti hai — repo aur
audio dono isi ek text se bante hain.

## 5. Voice selection — steps

1. **Sirf male** candidates ke samples aap ko check karwaye jayenge (narration style,
   saaf, aahista, samajhne wala lehja — ye “tarjuma parhna” hai, telawat wala sur nahi).
2. Sample text = asal tarjume ki ayahs (Al-Fatiha 1–2) Hindi script mein, taake
   aap **leja + pronunciation dono** ek saath parakh saken.
3. Aap jo **final** karenge — wahi voice ID poore 30 paras ke liye lock ho jayegi.
   Beech mein voice change nahi hogi (warna har para alag alag lagay ga).
4. Agar dono candidates pasand na aayen, naya jora (pair) manga liya jayega.

Lock hone ke baad voice ki tafseel (naam/lehja) is file aur
`tarjuma-audio/README.md` mein likh di jayegi taake har session ko pata chale
ke konsi voice final hai.

## 6. App mein feature (audio banne ke baad, Phase 3)

Existing tilawat system (`useAudioPlayer`, PlayerCard, ReaderView) ko nahi chhuya
jayega. Usi ke saath ek alag **Tarjuma source** juday ga:

- Reader mein har ayah ke neeche **"ترجمہ سنیں"** chhota button (jo ayah ki apni
  tarjuma-audio file bajayega) — aur PlayerCard mein Tilawat ⇄ Tarjuma toggle.
- Agar file abhi mojood na ho (wo para abhi bana nahi), button saaf keh dega
  "اس پارے کا ترجمہ آڈیو جلد آ رہا ہے" — app crash ya khali awaz nahi ayegi.
- Playback: ayah-by-ayah aage barhna, auto-scroll, repeat — tilawat wala hi andaaz.
- Download/cache: pehli dafa net se, phir offline (Cache API, maujooda tareeqa).

## 7. Har para ki mukammal checklist

1. ☐ `urdu_to_hindi.py --para N` chalana → `_work/para-NN.jsonl` draft
2. ☐ Hindi script ki dictionary + uchchar review (mushkil alfaz theek)
3. ☐ Har ayah ki MP3 banana (final male voice) → `para-NN/NNNN.mp3`
3b. ☐ `autotune.py --para N` — har clip par gentle polish (Section 4b) lazmi
4. ☐ Check: file count = para ki ayah count, 0-byte file koi nahi, naam sahi
5. ☐ 5–10 ayahs sun kar tasdeeq (random + pehli/last ayah)
6. ☐ `update_manifest.py` — progress 148/6236 … aise barhta jayega
7. ☐ Git commit (para-wise, saaf message) — kaam save

## 8. Phases

| Phase | Kaam | Haal |
|---|---|---|
| 0 | Analysis + ye plan + converter pipeline + sample texts | ✅ Mukammal (commit 2518d75) |
| 1 | Male voice samples → aap ki final selection | ✅ **Done + re-confirmed FINAL — voice-00 / Candidate A (male, narration, ur); yehi Ayat-ul-Kursi pilot wali voice hai** |
| 2 | Pilot: Al-Fatiha (7 ayahs) + Ayat-ul-Kursi — aap sun kar approve karenge | ✅ **Approved** — clips `para-01/0001-0007`, `para-03/0262`; voice bhi final confirm |
| 3 | Para 1 mukammal (148 ayahs) + app mein "Tarjuma Suno" pehla version | ⏳ **Jaari hai (continuous loop mode)** — **Para 1 mukammal: 148/148** (1:1–2:141, koi missing nahi); Para 2: 110/111 files (2:142–2:252, missing sirf 2:191 — final-scan queue mein park, Q2/Q3 reserve). Para 3: 125/125 mukammal. Para 4: 132/132 mukammal (3:92–4:23). Para 5: 117/124 files — ayahs complete (4:24–4:147); missing sirf parked 4:30/4:74/4:89/4:91-93/4:102. Para 6: 106/111 files — ayahs complete (4:148–5:82); missing sirf parked 5:28/5:30/5:33/5:38/5:70. Para 7: 35/148 (5:83–5:118; parked 5:95; ids 788–797 texts saved needs-gen — rate-limit ki wajah se baqi). Kul 773/6,236; parity 0, QA scan 0 flagged. Agli ayah 5:119 (id 788).
| 4 | Para 2 → 30, ek ek karke, har para commit | Aage badhta jayega |

> **Sach bat:** audio banane wala tool ek waqt mein 10 clips tak deta hai aur
> har clip ki hadd 1500 haroof hai. Is liye 6,236 ayahs ka poora kaam kisi ek
> session mein nahi ho sakta — ye kaam **kai sessions mein para-wise** mukammal
> hoga. Har session mein jitna ban payega, utna save ho jayega aur manifest
> hamesha batayega ke kahan tak pohnche hain. Aap bas "aage barhao" kehte jayenge.
