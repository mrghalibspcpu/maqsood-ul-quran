# مقصود القرآن — Maqsood ul Quran

مکمل، غیر جانبدار اور بلا تفریقِ مسلک اردو ترجمہ قرآنِ مجید موبائل ایپ (Android APK & Web)۔

## خصوصیات (Features)
- **خوبصورت ٹرانسپیرنٹ گلاس ڈیزائن (Glassmorphic Dark Ocean UI)** — تمام کنٹینرز شفاف شیشے کی طرز پر اور ڈارک تھیم وال پیپر کے ساتھ۔
- **مکمل آف لائن قرآن ڈیٹا بیس** — ۱۱۴ سورتیں، ۶,۲۳۶ آیات، ۳۰ پارے، ۷ منزلیں، ۵۵۸ رکوع، ۱۴ واجب سجدہ تلاوت، اور ۶۸ تصحیحات کا لاگ۔
- **اصل قرآنی و اردو فونٹس**:
  - عربی متن: `Hashmi Qalmi Arabic`
  - اردو ترجمہ: `Hashmi Nastaleeq`
- **ہوم اسکرین لے آؤٹ (۶ حصے)**:
  1. **تلاوت آڈیو پلیئر**: ۶ مشہور قاری، رفتار کنٹرول (0.75x–1.5x)، ریپیٹ موڈ، سلیپ ٹائمر، اور آف لائن آڈیو ڈاؤن لوڈ/کیش۔
  2. **مشہور سورتیں** (گول گلاس ببلز): الواقعہ، یٰسٓ، الملک، الکہف، محمد، الفتح، الرحمٰن، المزمل، الفاتحہ، آیت الکرسی، الاخلاص، الفلق، الناس۔
  3. **سورتیں ۱ تا ۵۶** (لمبے شفاف گلاس کارڈز): الفاتحہ تا الواقعہ۔
  4. **سورتیں ۱۱۴ تا ۵۷** (الٹی ترتیب): الناس تا الحدید۔
  5. **مکمل تلاش بار**: تمام ۶,۲۳۶ آیات میں اعراب کے بغیر عربی، اردو ترجمہ، سورۃ نام یا `2:255` حوالہ سے فوری تلاش۔
  6. **۴ ہیکساگون بٹن**: ترتیبات، آخری مطالعہ، فہرست (۳۰ پارے / ۱۱۴ سورتیں / ۷ منزلیں / ۱۴ سجدے / ڈیجیٹل تسبیح)، اور بک مارکس (پسندیدہ سورتوں کے حصے کے ساتھ)۔
- **مکمل ریڈر موڈ**: مکمل / عربی / ترجمہ / مصحف موڈ، آیت بہ آیت تلاوت و آٹو اسکرول، بک مارکس (۴ رنگ)، ذاتی نوٹس، کاپی/شیئر، اسکرین آن رکھنے (Wake Lock)، اور بیک اپ/ریسٹور۔

## لوکل رن اور بلڈ
```bash
npm install
npm run prepare-data   # SQLite DB سے JSON ڈیٹا تیار کرتا ہے
npm run dev            # ویب پریویو سرور
npm run build          # پروڈکشن بلڈ
npx cap sync android   # اینڈرائیڈ پروجیکٹ سنک
```

## APK بلڈ
GitHub Actions ورک فلو (`.github/workflows/build-apk.yml`) خودکار طور پر سائن شدہ انسٹال ایبل APK (`Maqsood-ul-Quran-v1.0.0.apk`) تیار کر کے artifact کے طور پر اپ لوڈ کرتا ہے۔

## ترجمہ آڈیو (Ayat-by-ayat Tarjuma Audio) — In Progress
- منصوبہ: `docs/TARJUMA_AUDIO_PLAN.md` — har ayah ka Urdu tarjuma audio, para-wise `tarjuma-audio/para-01/` … `para-30/` mein save hoga.
- Tariqa: tarjuma har lafz Maqsood-ul-Quran ka hi rahega; sirf voice (TTS) ke liye typing Hindi script mein hogi taake uchchar saaf ho. Sirf ek final male voice lagegi (selection jaroof).
- Scripts: `scripts/tarjuma-audio/urdu_to_hindi.py`, `scripts/tarjuma-audio/update_manifest.py` · Progress: `tarjuma-audio/manifest.json`
