# AISmartPlan — مساعد المذاكرة الذكي (AI Study Assistant)

تطبيق ويب متكامل يساعد الطلبة على رفع ملفات المقررات الدراسية (PDF)، والدردشة معها بتقنية **RAG** مع إرجاع أرقام الصفحات، وتوليد ملخصات منظمة، وإنشاء امتحانات تفاعلية مع التصحيح الفوري وتتبع التقدم.

---

## المميزات الرئيسية (MVP)

- **إدارة المقررات الدراسية:** إنشاء مقررات ملونة وتنظيم ملفات PDF والمحادثات لكل مادة.
- **معالجة PDF في الخلفية:** استخراج النص صفحة بصفحة، تقطيعه إلى أجزاء متداخلة (~800 توكن)، وتوليد متجهات البحث عبر **Voyage AI** وحفظها في **Supabase pgvector**.
- **دردشة RAG ببث مباشر (SSE):** إجابات دقيقة من محتوى الملزمة فقط (بالعربية أو الإنجليزية) مع شارات مراجع قابلة للضغط تفتح عارض الـ PDF على الصفحة المطابقة تماماً.
- **الملخصات الذكية:** توليد ملخص قصير أو مفصل بصيغة Markdown مع الحفظ والنسخ والتصدير.
- **الامتحانات التفاعلية:** توليد أسئلة اختيار من متعدد وصح/خطأ مع التحقق من بنية JSON، وحفظ المسودات، والتصحيح الفوري مع الشرح ورابط الصفحة.
- **لوحة تحكم الطالب ولوحة الإدارة:** رسم بياني لتطور درجات الامتحانات، عدادات الحدود اليومية، وإدارة المستخدمين والملفات الفاشلة والتكلفة الشهرية للأدمن.

---

## التقنيات المستخدمة

| الطبقة | التقنية |
|---|---|
| Backend | Laravel 12, PHP 8.2+, Queue Jobs, Pest |
| Frontend | React 19, Inertia.js v2, TypeScript, Tailwind CSS v4, shadcn/ui, Recharts, react-pdf |
| Database & Storage | Supabase PostgreSQL 15+ (`pgvector` + HNSW), Supabase Storage (S3) |
| AI & Embeddings | Google Gemini API (الخطة المجانية) خلف واجهة `LlmClient`، Voyage AI (`voyage-3.5`) |

---

## التشغيل المحلي

```bash
# 1. تثبيت الاعتماديات
composer install
npm install

# 2. إعداد البيئة
cp .env.example .env
php artisan key:generate

# 3. تعبئة بيانات Supabase وGemini وVoyage في .env ثم تنفيذ الـ Migrations
php artisan migrate

# 4. (اختياري) تعبئة حسابات التجربة
php artisan db:seed --class=DemoSeeder

# 5. بناء الواجهة وتشغيل السيرفر والطوابير
npm run build
composer run dev
```

### حسابات التجربة (`DemoSeeder`)
- **طالب:** `demo@aismartplan.test` / `password`
- **أدمن:** `admin@aismartplan.test` / `password`

---

## الاختبارات وفحص الجودة

```bash
# تشغيل اختبارات Pest
php artisan test

# فحص تنسيق PHP
./vendor/bin/pint --test

# بناء الواجهة
npm run build
```
