# 🤖 imrane.bot 2027

بوت واتساب متطور ومعدل بالكامل باسم **imrane.bot** — يخدم غير بـ **Pairing Code** (تم حذف QR Code بالكامل) وفيه **أزرار تفاعلية (NativeFlow Buttons & Lists)** وذكاء اصطناعي وحماية قوية للجروبات.

- **المطور:** `imrane`
- **الرقم:** `+212771095348`
- **النسخة:** `2027.1.0`
- **نظام الربط:** Pairing Code فقط (بلا QR)

---

## ✨ شنو الجديد فنسخة 2027؟

- **إعادة الهوية 100%:** مسح جميع أسماء وروابط وقنوات KnightBot القديمة وخلي غير `imrane.bot` ورقمك `212771095348`.
- **حذف QR Code بالكامل:** البوت كيعطي غير **Pairing Code** من 8 أرقام (`XXXX-XXXX`).
- **أزرار وقوائم تفاعلية:** عبر `lib/interactive.js` باستعمال `NativeFlow` (`quick_reply` + `single_select` + `cta_url`) مع Fallback نصي أوتوماتيكي.
- **ذكاء اصطناعي بذاكرة:** `.ai` / `.gpt` / `.gemini` مع ذاكرة محادثة لكل دردشة، أمر `.resetai`، ودعم اختياري لمفاتيح Gemini و OpenAI الرسمية.
- **حماية متطورة للجروبات:**
  - `.antispam` — منع السبام والرسائل المتكررة (مسح أو طرد).
  - `.antiraid` — قفل أوتوماتيكي للجروب ضد هجمات الانضمام الجماعي.
  - مع باقي الحمايات: `.antilink`, `.antibadword`, `.antitag`, `.antibot`, `.anticall`, `.antidelete`, `.vv`.
- **تشخيص ومراقبة السيرفر:** أمر `.system` + لوحة مراقبة ويب على البورت `3000` (`/` و `/health`).
- **أدوات جديدة:** `.calc` (آلة حاسبة آمنة)، `.info`، تنظيف أوتوماتيكي لـ `tmp/` (`cleanup.js` و `reset-session.js`).
- **جاهز للنشر:** `.env.example`, `Dockerfile`, `docker-compose.yml`, `ecosystem.config.js` (PM2).

---

## 🚀 طريقة التشغيل

1. ثبت المكتبات:
```bash
npm run install:panel
```

2. (اختياري) نسخ ملف الإعدادات:
```bash
cp .env.example .env
```
تقدر تضيف `GEMINI_API_KEY` أو `OPENAI_API_KEY` إلا بغيتي سرعة ودقة أعلى فـ AI.

3. شغل البوت:
```bash
npm start
```

4. غادي يخرج لك **Pairing Code** فالتيرمينال:
   - فتح واتساب
   - **الإعدادات ← الأجهزة المرتبطة ← ربط جهاز**
   - اختار **الربط برقم الهاتف فقط**
   - دخل الكود ومبروك عليك!

5. إلا بغيتي تبدل السيشن أو تاخد كود جديد:
```bash
npm run start:fresh
```

6. لوحة المراقبة:
   - افتح: `http://localhost:3000`
   - أو API: `http://localhost:3000/health`

---

## 🐳 التشغيل بـ Docker

```bash
cp .env.example .env
docker compose up -d --build
```

## 🔄 التشغيل بـ PM2

```bash
npm run pm2:start
npm run pm2:logs
```

---

صنع وتطوير خاص لـ **imrane.bot** © 2027
