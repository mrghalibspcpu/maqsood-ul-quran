# Final Scan Queue — aakhir mein ikathi fixing/corrections

User decision: kaam lagataar para-wise chale, beech mein chhoti corrections
par rukna nahi. Jo cheezein final full-scan mein check/fix hongi, woh yahan
ikathi hoti jayengi. Har batch ke baad is list ko update karna hai.

## Abhi pending (missing clips)
- [ ] **2:50 (id 57)** — TTS moderation ne roka. Agle batch mein pehle
  pichli ayah (2:49) ke context ke saath bana kar lambe waqfay par slice
  karke file banani hai (2:18 wala tareeqa). Text ready hai _work mein.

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
