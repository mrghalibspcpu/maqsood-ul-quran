# Final Scan Queue — aakhir mein ikathi fixing/corrections

User decision: kaam lagataar para-wise chale, beech mein chhoti corrections
par rukna nahi. Jo cheezein final full-scan mein check/fix hongi, woh yahan
ikathi hoti jayengi. Har batch ke baad is list ko update karna hai.

## Abhi pending (missing clips)
- [ ] **2:191 (id 198)** — moderation ne roka (standalone + dono
  contexts + half-A + half-B — kul 5 koshishain). Agle cycle:
  quarters (4 chhote tukray) ya phonetic variant tareeqa.
- [ ] **2:208 (id 215)** — moderation ne roka (شیطان والا جملہ)۔
  Agle cycle: context (2:207 ke saath) bana kar slice.
## Surah extraction test (user sawal — final scan mein)
- [ ] Chhoti surah (maslan Al-Ikhlas, 4 ayahs) ek call mein bana kar
  silence-detect se ayah-by-ayah slice karna test karna: boundary sahi
  kat-ti hai ya nahi. Agar reliable hua to chhoti surahs par ye tareeqa
  istemal hoga; lambi surahs ayah-by-ayah hi rahengi (1500 haroof ki hadd
  + moderation chunk risk). Natija yahan note karna.

## Har para ke baad automatic checks (script se)
- [ ] `check_parity.py --para N` → 0 problems
- [ ] File continuity: para ki har id ki MP3 mojood, koi missing nahi
- [ ] `autotune.py --para N` → sab processed, loudness ≈ -16.6..-17.4 LUFS

## Final full scan (poora Quran mukammal hone par)
- [ ] Har para ki random 5% clips sunna (pronunciation: وہ=वो, یہ=ये waghera)
- [ ] Bracket flow audit poora: koi bracket lafz audio se missing nahi
- [ ] Wording parity poora: audio alfaz == app Urdu alfaz (bracket edits samet)
- [ ] Loudness uniformity: saari files measure, outlier fix
- [ ] Ayaat ke end ki robotic feel: end-fix sab par laga hua hai, spot-check
- [ ] 2:18 slice boundary dobara sun kar confirm (structure verified tha)
- [ ] Manifest 6236/6236, phir app mein "Tarjuma Suno" feature live check


## Chunk mode — CANCELLED (user decision)
- Chunk-slice tareeqa user ne cancel kar diya: boundary par shak ki
  gunjaish hai, aur policy hai **koi compromise nahi**. Per-ayah
  10-10 wala tareeqa hi permanent rahega. Test artifacts delete kar
  diye gaye hain. (Fatiha test ka record: 5/6 boundaries clear thi,
  1 ambiguous — is liye cancel kia gaya.)

## Workflow note (rate limit)
- Ek saath parallel calls ke burst ke baad platform ne
  "rate limited" error diya aur us turn ki 10 attempts zaya ho gayin.
  Aagay: generation chhote batches (5+5) ya ek ek karke bhejni hai.