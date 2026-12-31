# Final Scan Queue — aakhir mein ikathi fixing/corrections

User decision: kaam lagataar para-wise chale, beech mein chhoti corrections
par rukna nahi. Jo cheezein final full-scan mein check/fix hongi, woh yahan
ikathi hoti jayengi. Har batch ke baad is list ko update karna hai.

## Abhi pending (missing clips)
- (koi nahi — 2:85 fix ho gaya: Q1+Q2 quarters + reserve half-B
  silenceremove+concat se joray gaye; final scan mein joron ki jagah
  sun kar confirm karni hai)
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


## Chunk mode test (Al-Fatiha, 1 call -> 7 slices)
- Boundaries: silence-detect + comma-count + duration-ratio se select.
  5/6 boundaries signals se clear confirm; B1 (id1/id2) ambiguous —
  lamba waqfa 10.99s par hai, duration-balance 8.90s par ishara karta
  hai. Slices `_work/chunk-test/` mein hain (git-untracked); user ki
  listening verification pending hai — wahi faisla karegi.
- Agar adopt ho to protocol: chunk <=1500 chars; boundary scoring
  (waqfay ki lambai + ummeed ki jagah + punctuation ginti);
  duration-ratio gate (+/-30%); ambiguous chunk per-ayah redo;
  shuru ke cycles mein user listening gate.