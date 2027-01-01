# Final Scan Queue — aakhir mein ikathi fixing/corrections

User decision: kaam lagataar para-wise chale, beech mein chhoti corrections
par rukna nahi. Jo cheezein final full-scan mein check/fix hongi, woh yahan
ikathi hoti jayengi. Har batch ke baad is list ko update karna hai.

## Abhi pending (missing clips)
- (3:21 fix ho gaya — context 3:20 ke saath, 26.91s waqfay par slice;
  final scan mein aaghaz "بیشک وہ لوگ" sun kar confirm karna hai)
- (3:141 fix ho gaya — context 3:140 ke saath, 21.90s waqfay par slice;
  final scan mein aaghaz sun kar confirm karna hai)
- (3:168 fix ho gaya — context 3:167 ke saath, 25.47s waqfay par slice;
  final scan mein aaghaz sun kar confirm karna hai)
- [ ] **2:191 (id 198)** — FINAL SCAN tak park: standalone, dono
  contexts, halves, quarters aur phonetic variants (7 koshishain)
  sab rukay — sirf hukmi jumlay (Q1/Q4) rukte hain, bayani hisse
  (Q2/Q3) ban kar `_work/save-191q2/q3.mp3` mein reserve hain.
  Final scan mein: triple-context ya naye tareeqay se Q1/Q4 bana
  kar concat karna hai.
  ya chhote tukray; phir silenceremove+concat se jorna.
- (2:208 fix ho gaya — context 2:207 ke saath, 9.80s waqfay par
  slice; final scan mein aaghaz sun kar confirm karna hai)
- (4:15 fix ho gaya — context 4:14 ke saath, 13.40s waqfay par slice;
  final scan mein aaghaz sun kar confirm karna hai)

- [ ] **4:30 (id 523)** — FINAL SCAN tak park: standalone + 4:29-context dono blocked
  ("आग में झोंक देंगे" trigger lagta hai). Final scan mein triple-context
  (4:28+4:29+4:30) ya forward-context (4:30+4:31, head slice) try karna hai.
  Text para-05.jsonl mein reviewed-needs-gen saved hai.
- (4:56 fix ho gaya — context 4:55 ke saath, 11.72s waqfay par slice;
  final scan mein aaghaz sun kar confirm karna hai)

- [ ] **4:74 (id 567)** — FINAL SCAN tak park: standalone + 4:73-context dono blocked
  ("वो मारा जाए" trigger lagta hai). Final scan mein triple-context
  (4:72+4:73+4:74) ya forward-context (4:74+4:75, head slice) try karna hai.
  Text para-05.jsonl mein reviewed-needs-gen saved hai.
- [ ] **4:89 (id 582)** — FINAL SCAN tak park: standalone + 4:88-context dono blocked
  ("उन्हें पकड़ लो और क़त्ल कर दो" imperative). Final scan mein triple-context
  (4:87+4:88+4:89) ya forward-context (4:89+4:90) try karna hai.
  Text para-05.jsonl mein reviewed-needs-gen saved hai.
- [ ] **4:91 (id 584)** — FINAL SCAN tak park: standalone + 4:90-context dono blocked
  ("उन्हें पकड़ लो और क़त्ल कर दो" imperative; 4:89 jaisa hi khunrezi cluster).
  Final scan: triple-context / forward-context / quarters method try karna hai.
  Text para-05.jsonl mein reviewed-needs-gen saved hai.
- [ ] **4:92 (id 585)** — FINAL SCAN tak park: standalone + 4:91-context dono blocked
  ("کسی مؤمن کو قتل کرے" / diyyat cluster). Final scan: triple/forward/quarters method.
  Text para-05.jsonl mein reviewed-needs-gen saved hai.
- [ ] **4:93 (id 586)** — FINAL SCAN tak park: standalone + 4:92-context dono blocked
  ("جان بوجھ کر قتل کرے"). Final scan: triple/forward/quarters method.
  Text para-05.jsonl mein reviewed-needs-gen saved hai.
- [ ] **4:102 (id 595)** — FINAL SCAN tak park: standalone + 4:101-context dono blocked
  ("زور دار حملہ کر دیں" / hathiyar cluster). Final scan: triple-context
  (4:100+4:101+4:102) ya forward-context (4:102+4:103) try karna hai.
  Text para-05.jsonl mein reviewed-needs-gen saved hai.
- (4:117 fix ho gaya — context 4:116 ke saath, 15.80s waqfay par slice;
  final scan mein aaghaz sun kar confirm karna hai)
- (4:119 fix ho gaya — context 4:118 ke saath, 10.57s waqfay par slice;
  final scan mein aaghaz sun kar confirm karna hai)
- (4:133 fix ho gaya — context 4:132 ke saath, 8.51s waqfay par slice;
  final scan mein aaghaz sun kar confirm karna hai)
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
## Context-queued (agle cycle retry)
- [ ] **5:28 (id 697)** — standalone + context (696+697) dono blocked → final-scan parked.
  Plan: triple 695+696+697 ya forward 697+698.
- [ ] **5:30 (id 699)** — standalone + context (698+699) dono blocked → final-scan parked.
  Plan: triple 697+698+699 (697 banne ke baad) ya forward 699+700.
- (5:32 fix ho gaya — context 700+701, 19.72s waqfay par slice; final scan mein aaghaz sun kar confirm karna hai)
- [ ] **5:33 (id 702)** — standalone + context (701+702) dono blocked → final-scan parked.
  Plan: forward 702+703.
Texts para-06.jsonl mein reviewed-needs-gen saved hain.
- [ ] **5:38 (id 707)** — standalone + context (706+707) dono blocked → final-scan parked.
  Plan: forward 707+708.
- (5:42 regen ho gaya — sahi text se, typo wala clip pehle delete kar diya tha)
- [ ] **5:70 (id 739)** — standalone + context (738+739) dono blocked → final-scan parked.
  Plan: forward 739+740. Text needs-gen saved hai.
- [ ] **5:95 (id 764)** — standalone + context (763+764) dono blocked → final-scan parked.
  Plan: forward 764+765. Text needs-gen saved hai.
- [ ] **6:6 (id 795)** — standalone moderation-blocked ("हलाक कर डाला" x2).
  Recovery: agle cycle context 794+795. Text needs-gen saved hai.
