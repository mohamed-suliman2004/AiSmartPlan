# 🚀 دليل التشغيل الكامل (Setup Guide)

يرافقك هذا الدليل من جهاز خالٍ حتى يعمل التطبيق لديك. وتوضح كل خطوة مصدر المعلومة المطلوبة، ويختتم الدليل بجدول لحل المشكلات الشائعة.

> **English:** Step-by-step local setup: requirements, Supabase (database + storage), Gemini and Voyage API keys, every `.env` variable, running the app, and a troubleshooting table.

**المحتويات:**

1. [المتطلبات](#1-المتطلبات-requirements)
2. [تنزيل المشروع](#2-تنزيل-المشروع-clone)
3. [تهيئة Supabase](#3-تهيئة-supabase)
4. [مفتاح Gemini](#4-مفتاح-gemini)
5. [مفتاح Voyage AI](#5-مفتاح-voyage-ai)
6. [ملف الإعدادات .env](#6-ملف-الإعدادات-env)
7. [التثبيت والتشغيل](#7-التثبيت-والتشغيل-install--run)
8. [التحقق من عمل التطبيق](#8-التحقق-من-عمل-التطبيق-checklist)
9. [حل المشكلات الشائعة](#9-حل-المشكلات-الشائعة-troubleshooting)
10. [قبل النشر على الإنترنت](#10-قبل-النشر-على-الإنترنت-production)

---

## 1. المتطلبات (Requirements)

| البرنامج | الإصدار | طريقة التحقق |
|---|---|---|
| PHP | 8.2 أو أحدث | `php -v` |
| Composer | 2 | `composer -V` |
| Node.js | 20 أو أحدث | `node -v` |
| Git | أي إصدار حديث | `git --version` |

وتحتاج كذلك إلى حسابات مجانية في: [Supabase](https://supabase.com) و[Google AI Studio](https://aistudio.google.com) و[Voyage AI](https://www.voyageai.com).

### إضافات PHP المطلوبة (Extensions)

يتصل التطبيق بقاعدة PostgreSQL، لذا يجب تفعيل الإضافتين `pdo_pgsql` و`pgsql`. للتحقق نفّذ:

```bash
php -m
```

يجب أن تظهر في القائمة: `pdo_pgsql`، `pgsql`، `mbstring`، `openssl`، `curl`، `fileinfo`، `zip`.

**إذا كانت ناقصة (على Windows):**

1. حدّد موقع ملف الإعدادات بالأمر `php --ini` (السطر `Loaded Configuration File`).
2. افتح الملف `php.ini` واحذف الفاصلة المنقوطة `;` من بداية الأسطر التالية:
   ```ini
   extension=pdo_pgsql
   extension=pgsql
   extension=fileinfo
   extension=zip
   ```
3. احفظ الملف، ثم أعد تنفيذ `php -m` للتأكد.

---

## 2. تنزيل المشروع (Clone)

```bash
git clone https://github.com/mohamed-suliman2004/AiSmartPlan.git
cd AiSmartPlan
```

---

## 3. تهيئة Supabase

توفّر منصة Supabase أمرين: **قاعدة البيانات** (PostgreSQL مع إضافة pgvector) و**تخزين الملفات** (Storage).

### 3.1 إنشاء المشروع

1. من لوحة Supabase اختر **New project**.
2. اكتب اسم المشروع، واختر **كلمة مرور قوية لقاعدة البيانات** (Database password) **واحفظها**؛ إذ ستحتاج إليها في ملف `.env`، ولن تعرضها Supabase مرة أخرى.
3. **المنطقة (Region):** اختر **Europe** لأنها الأقرب جغرافياً.
4. **إعدادات الوصول إلى البيانات (Data access):**
   - ❌ **Enable Data API**: ألغِ التحديد، فالتطبيق لا يستخدمها.
   - ❌ **Grant API access to new tables automatically**: ألغِ التحديد.
   - ✅ **Enable RLS on new tables automatically**: حدّده، ليكون طبقة حماية احتياطية.
5. اختر **Create new project** وانتظر حتى يكتمل الإعداد.

> **لماذا تُعطَّل واجهة Data API؟** لأن المتصفح لا يتصل بقاعدة البيانات مباشرة، وتطبيق Laravel وحده هو الذي يتعامل معها؛ فيُغلق كل منفذ لا حاجة إليه. ولا تؤثر خاصية RLS على Laravel لأنه يتصل بصفته مالك الجداول.

### 3.2 بيانات الاتصال بقاعدة البيانات

1. من أعلى لوحة المشروع اختر **Connect**.
2. اختر **Session pooler** (المنفذ `5432`).
3. سيظهر لك رابط على النحو التالي:
   ```
   postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-eu-west-1.pooler.supabase.com:5432/postgres
   ```
4. وزّع أجزاءه على المتغيرات كما يلي:

| الجزء من الرابط | المتغير في `.env` | مثال |
|---|---|---|
| ما بعد `@` وقبل `:5432` | `DB_HOST` | `aws-0-eu-west-1.pooler.supabase.com` |
| الرقم بعد النقطتين | `DB_PORT` | `5432` |
| الكلمة الأخيرة | `DB_DATABASE` | `postgres` |
| ما بعد `//` وقبل `:` | `DB_USERNAME` | `postgres.abcdefgh` |
| كلمة المرور التي حفظتها | `DB_PASSWORD` | |

> ⚠️ **لا تستخدم Transaction pooler** (المنفذ `6543`)؛ فـLaravel يعتمد على الاستعلامات المُعدّة مسبقاً (Prepared Statements) التي لا يدعمها هذا النوع، مما يسبب أخطاء غير متوقعة.

### 3.3 تخزين الملفات (Storage)

1. من القائمة الجانبية: **Storage** ← **New bucket**.
2. الاسم: `documents`، واتركه **خاصاً** (Private)، ولا تفعّل خيار Public.
3. **Storage** ← **Settings** ← **S3 Connection**:
   - انسخ قيمة **Endpoint** إلى `SUPABASE_S3_ENDPOINT`
   - انسخ قيمة **Region** إلى `SUPABASE_S3_REGION`
4. من الصفحة نفسها اختر **New access key**:
   - **Access key ID** ← `SUPABASE_S3_KEY`
   - **Secret access key** ← `SUPABASE_S3_SECRET` (يظهر مرة واحدة فقط، فانسخه فوراً)

> إذا تُركت متغيرات `SUPABASE_S3_*` فارغة، يخزّن التطبيق الملفات على جهازك في المجلد `storage/app/private`. وهذا مناسب للتجربة، لا للنشر.

---

## 4. مفتاح Gemini

1. سجّل الدخول إلى [Google AI Studio](https://aistudio.google.com) بحساب Google.
2. اختر **Get API key** ثم **Create API key**.
3. انسخ المفتاح إلى `GEMINI_API_KEY`.

للخطة المجانية حدٌّ لعدد الطلبات في الدقيقة واليوم. وعند تجاوزه يعرض التطبيق رسالة خطأ واضحة، ويمكنك المحاولة مجدداً بعد قليل.

---

## 5. مفتاح Voyage AI

خدمة Voyage هي التي تحوّل النصوص إلى متجهات (Embeddings) لتمكين البحث بالمعنى.

1. أنشئ حساباً في [Voyage AI](https://www.voyageai.com).
2. من لوحة التحكم: **API Keys** ← **Create new secret key**.
3. انسخ المفتاح إلى `VOYAGE_API_KEY`.

---

## 6. ملف الإعدادات .env

انسخ القالب وولّد مفتاح التطبيق:

```bash
cp .env.example .env
php artisan key:generate
```

> على Windows في PowerShell استخدم بدلاً من `cp` الأمر: `Copy-Item .env.example .env`

افتح الملف `.env` واملأ القيم التالية، علماً بأن القالب `.env.example` يتضمن شرحاً أعلى كل قسم.

### المتغيرات الأساسية

| المتغير | القيمة | المصدر |
|---|---|---|
| `APP_NAME` | `AISmartPlan` | |
| `APP_URL` | `http://localhost:8000` | |
| `DB_CONNECTION` | `pgsql` | |
| `DB_HOST`، `DB_PORT`، `DB_DATABASE`، `DB_USERNAME`، `DB_PASSWORD` | | [القسم 3.2](#32-بيانات-الاتصال-بقاعدة-البيانات) |
| `DB_SSLMODE` | `require` | |
| `SUPABASE_S3_ENDPOINT`، `SUPABASE_S3_REGION` | | [القسم 3.3](#33-تخزين-الملفات-storage) |
| `SUPABASE_S3_KEY`، `SUPABASE_S3_SECRET` | | [القسم 3.3](#33-تخزين-الملفات-storage) |
| `SUPABASE_S3_BUCKET` | `documents` | |
| `AI_PROVIDER` | `gemini` | |
| `GEMINI_API_KEY` | | [القسم 4](#4-مفتاح-gemini) |
| `GEMINI_CHAT_MODEL`، `GEMINI_SUMMARY_MODEL`، `GEMINI_QUIZ_MODEL` | اسم نموذج Gemini لكل مهمة | أسماء النماذج المتاحة في AI Studio |
| `VOYAGE_API_KEY` | | [القسم 5](#5-مفتاح-voyage-ai) |
| `VOYAGE_EMBEDDING_MODEL` | `voyage-3.5` | ⚠️ لا تغيّره بعد رفع الملفات (انظر الملاحظة أدناه) |

### الحدود (اختياري)

| المتغير | القيمة الافتراضية | المعنى |
|---|---|---|
| `DAILY_MESSAGE_LIMIT` | `50` | عدد رسائل المحادثة لكل طالب يومياً |
| `DAILY_QUIZ_LIMIT` | `5` | عدد الاختبارات لكل طالب يومياً |
| `DAILY_SUMMARY_LIMIT` | `5` | عدد الملخصات لكل طالب يومياً |
| `MAX_DOCUMENTS_PER_USER` | `30` | الحد الأقصى لعدد ملفات الطالب |

أما حدود الملف الواحد فمحددة في [config/ai.php](../config/ai.php): **20 ميغابايت** و**300 صفحة**.

> ⚠️ **بخصوص نموذج المتجهات:** يُنتج كل نموذج متجهات مختلفة، وحجم العمود في قاعدة البيانات ثابت (`vector(1024)`). فإذا غيّرت `VOYAGE_EMBEDDING_MODEL` بعد رفع الملفات، ستكون نتائج البحث غير دقيقة، ويلزم إعادة معالجة جميع الملفات.

> 🔒 **لا ترفع ملف `.env` إلى GitHub ولا تنشر محتواه**، وهو مستبعد مسبقاً في `.gitignore`.

---

## 7. التثبيت والتشغيل (Install & Run)

### 7.1 في المرة الأولى فقط

```bash
composer install                          # حزم PHP
npm install                               # حزم الواجهة الأمامية
php artisan migrate                       # إنشاء الجداول وتفعيل pgvector
php artisan db:seed --class=DemoSeeder    # اختياري: حسابات وبيانات تجريبية
```

### 7.2 في كل مرة تريد التشغيل

```bash
composer run dev
```

يشغّل هذا الأمر **أربع عمليات معاً** في نافذة واحدة:

| الاسم | الأمر | الوظيفة |
|---|---|---|
| `server` | `php artisan serve` | خادم التطبيق على <http://localhost:8000> |
| `queue` | `php artisan queue:listen` | **معالج المهام الذي يعالج الملفات في الخلفية** |
| `logs` | `php artisan pail` | عرض السجلات والأخطاء مباشرة |
| `vite` | `npm run dev` | بناء الواجهة وتحديثها فور تعديل الكود |

> **مهم:** إذا شغّلت الخادم وحده (`php artisan serve`) دون معالج المهام (`queue`)، ستبقى الملفات المرفوعة في حالة "قيد الانتظار" إلى أجل غير مسمى، لعدم وجود من يعالجها.

**لتشغيل كل عملية في نافذة مستقلة** (أسهل في تتبع الأخطاء):

```bash
php artisan serve        # النافذة 1
php artisan queue:work   # النافذة 2
npm run dev              # النافذة 3
```

---

## 8. التحقق من عمل التطبيق (Checklist)

- [ ] افتح <http://localhost:8000> وسجّل الدخول بالحساب التجريبي `demo@aismartplan.test` / `password`.
- [ ] أنشئ مقرراً جديداً وارفع ملف PDF يحتوي على نص (لا صوراً ممسوحة ضوئياً).
- [ ] تابع حالة الملف: **قيد الانتظار** ← **قيد المعالجة** ← **جاهز**.
- [ ] ابدأ محادثة واطرح سؤالاً من الملف: يجب أن تظهر الإجابة تدريجياً مع أرقام الصفحات.
- [ ] انقر على رقم صفحة: يجب أن يُفتح الملف عليها.
- [ ] اسأل عن معلومة غير موجودة في الملف: يجب أن يصرّح التطبيق بعدم وجودها.
- [ ] ولّد ملخصاً واختباراً، ثم أجب عن الاختبار.
- [ ] سجّل الدخول بحساب المشرف `admin@aismartplan.test` واستعرض لوحة الإدارة.

### إنشاء حساب جديد

يشترط التطبيق تأكيد البريد الإلكتروني قبل رفع الملفات. ومحلياً تكون قيمة `MAIL_MAILER=log`، أي أن الرسالة **لا تُرسل فعلياً**، بل تُكتب في ملف السجل:

```
storage/logs/laravel.log
```

افتح الملف، وابحث عن رابط `verify-email`، ثم انسخه إلى المتصفح.

---

## 9. حل المشكلات الشائعة (Troubleshooting)

| المشكلة | السبب | الحل |
|---|---|---|
| `could not find driver` | الإضافة `pdo_pgsql` غير مفعّلة | [فعّلها في php.ini](#إضافات-php-المطلوبة-extensions) |
| `prepared statement "pdo_stmt_..." already exists` | استخدام Transaction pooler (المنفذ `6543`) | استخدم **Session pooler** (المنفذ `5432`) |
| `type "vector" does not exist` | إضافة pgvector غير مفعّلة | نفّذ `php artisan migrate` (أول ملف ترحيل يفعّلها)، أو من Supabase: **Database** ← **Extensions** ← `vector` |
| يبقى الملف في حالة "قيد الانتظار" | معالج المهام لا يعمل | نفّذ `composer run dev` أو `php artisan queue:work` |
| يفشل الملف برسالة "الملف ممسوح ضوئياً" | ملف PDF مكوّن من صور بلا نص | استخدم ملفاً يمكن تحديد نصه ونسخه |
| يفشل الملف بخطأ من Voyage | مفتاح غير صحيح أو نفاد الرصيد المجاني | تحقق من `VOYAGE_API_KEY` ومن رصيدك، ثم أعد المعالجة من لوحة المشرف |
| "مفتاح Google Gemini غير مضبوط" | المتغير `GEMINI_API_KEY` فارغ | املأه، ثم نفّذ `php artisan config:clear` |
| تُرجع المحادثة خطأً بعد فترة من الاستخدام (HTTP 429) | تجاوز حدود الخطة المجانية في Gemini | انتظر دقيقة ثم أعد المحاولة، أو قلّل الاستخدام |
| `Unable to locate file in Vite manifest` | الواجهة الأمامية غير مبنية | نفّذ `npm run dev` (أو `npm run build`) |
| تظهر في نافذة `logs` رسالة خطأ عن `pcntl` على Windows | أداة `pail` تتطلب إضافة غير متاحة على Windows | تجاهلها، فبقية العمليات تعمل طبيعياً، والأخطاء متاحة في `storage/logs/laravel.log` |
| عدّلت ملف `.env` ولم يتغير شيء | الإعدادات محفوظة في الذاكرة المؤقتة | نفّذ `php artisan config:clear` |
| خطأ عند رفع الملف إلى التخزين | مفاتيح S3 غير صحيحة أو الحاوية غير موجودة | تحقق من قيم `SUPABASE_S3_*` ومن أن اسم الحاوية `documents` |
| توقفت قاعدة البيانات عن الاستجابة فجأة | توقف Supabase المشاريع المجانية بعد أسبوع من عدم الاستخدام | من لوحة Supabase اختر **Restore project** |

إذا لم تجد مشكلتك هنا، فراجع أحدث الأخطاء في `storage/logs/laravel.log` أو في نافذة `logs` الخاصة بالأمر `composer run dev`.

---

## 10. قبل النشر على الإنترنت (Production)

- [ ] اضبط `APP_ENV=production` و`APP_DEBUG=false` حتى لا تظهر تفاصيل الأخطاء للمستخدمين.
- [ ] اضبط `APP_URL` على رابط الموقع الفعلي.
- [ ] هيّئ خدمة بريد حقيقية (`MAIL_MAILER` و`MAIL_*`) ليصل رابط تأكيد البريد.
- [ ] ابنِ الواجهة الأمامية: `npm run build`.
- [ ] خزّن الإعدادات مؤقتاً: `php artisan config:cache && php artisan route:cache`.
- [ ] شغّل معالج المهام بصورة دائمة (مثلاً باستخدام Supervisor على خادم VPS) ليُعاد تشغيله تلقائياً عند توقفه.
- [ ] استخدم مفاتيح جديدة لخدمات التخزين وGemini وVoyage، تختلف عن مفاتيح التطوير.
