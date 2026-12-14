# 🚀 دليل التشغيل الكامل (Setup Guide)

الدليل هذا يمشي معاك من جهاز فاضي لين التطبيق يخدم عندك. كل خطوة فيها وين تلقى المعلومة، وفي الآخر جدول لحل المشاكل الشائعة.

> **English:** Step-by-step local setup: requirements, Supabase (database + storage), Gemini and Voyage API keys, every `.env` variable, running the app, and a troubleshooting table.

**المحتوى:**

1. [المتطلبات](#1-المتطلبات-requirements)
2. [تنزيل المشروع](#2-تنزيل-المشروع-clone)
3. [تجهيز Supabase](#3-تجهيز-supabase)
4. [مفتاح Gemini](#4-مفتاح-gemini)
5. [مفتاح Voyage AI](#5-مفتاح-voyage-ai)
6. [ملف الإعدادات .env](#6-ملف-الإعدادات-env)
7. [التثبيت والتشغيل](#7-التثبيت-والتشغيل-install--run)
8. [تأكد إن كل شي يخدم](#8-تأكد-إن-كل-شي-يخدم-checklist)
9. [حل المشاكل الشائعة](#9-حل-المشاكل-الشائعة-troubleshooting)
10. [قبل النشر أونلاين](#10-قبل-النشر-أونلاين-production)

---

## 1. المتطلبات (Requirements)

| البرنامج | الإصدار | كيف تتأكد |
|---|---|---|
| PHP | 8.2 أو أحدث | `php -v` |
| Composer | 2 | `composer -V` |
| Node.js | 20 أو أحدث | `node -v` |
| Git | أي إصدار حديث | `git --version` |

وتحتاج حسابات مجانية في: [Supabase](https://supabase.com) و[Google AI Studio](https://aistudio.google.com) و[Voyage AI](https://www.voyageai.com).

### إضافات PHP المطلوبة (Extensions)

التطبيق يتصل بـPostgreSQL، فلازم إضافات `pdo_pgsql` و`pgsql` تكون مفعّلة. تأكد بالأمر:

```bash
php -m
```

لازم تلقى في القائمة: `pdo_pgsql`، `pgsql`، `mbstring`، `openssl`، `curl`، `fileinfo`، `zip`.

**لو ناقصين (على Windows):**

1. اعرف مكان ملف الإعدادات: `php --ini` (السطر `Loaded Configuration File`).
2. افتح `php.ini` وشيل `;` من قدام الأسطر هذي:
   ```ini
   extension=pdo_pgsql
   extension=pgsql
   extension=fileinfo
   extension=zip
   ```
3. احفظ، وعاود شغّل `php -m` تتأكد.

---

## 2. تنزيل المشروع (Clone)

```bash
git clone https://github.com/mohamed-suliman2004/AISmartPlan.git
cd AISmartPlan
```

---

## 3. تجهيز Supabase

Supabase يعطينا حاجتين: **قاعدة البيانات** (PostgreSQL مع pgvector) و**تخزين الملفات** (Storage).

### 3.1 إنشاء المشروع

1. من لوحة Supabase اضغط **New project**.
2. اكتب اسم المشروع، واختار **Database password** قوي، و**احفظه** (تحتاجه في `.env`، وSupabase ما يعرضهولكش مرة ثانية).
3. **Region:** اختار **Europe** (الأقرب لليبيا).
4. **Data access:**
   - ❌ **Enable Data API**: شيل الصح. التطبيق ما يستعملهاش.
   - ❌ **Grant API access to new tables automatically**: شيل الصح.
   - ✅ **Enable RLS on new tables automatically**: حط صح، كقفل احتياطي.
5. اضغط **Create new project** واستنى لين يجهز.

> **ليش نطفوا الـData API؟** المتصفح ما يكلمش القاعدة مباشرة، Laravel هو الوحيد اللي يكلمها. فأي باب ما نستعملوهوش نسكروه. وRLS ما يأثرش على Laravel لأنه يتصل كمالك الجداول.

### 3.2 بيانات الاتصال بقاعدة البيانات

1. فوق في لوحة المشروع اضغط **Connect**.
2. اختار **Session pooler** (المنفذ `5432`).
3. تلقى رابط بالشكل هذا:
   ```
   postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-eu-west-1.pooler.supabase.com:5432/postgres
   ```
4. قطّعه هكي:

| الجزء من الرابط | المتغير في `.env` | المثال |
|---|---|---|
| بعد `@` وقبل `:5432` | `DB_HOST` | `aws-0-eu-west-1.pooler.supabase.com` |
| الرقم بعد `:` | `DB_PORT` | `5432` |
| آخر كلمة | `DB_DATABASE` | `postgres` |
| بعد `//` وقبل `:` | `DB_USERNAME` | `postgres.abcdefgh` |
| الباسوورد اللي حفظته | `DB_PASSWORD` | |

> ⚠️ **ما تستعملش Transaction pooler** (المنفذ `6543`). Laravel يستعمل prepared statements، والـTransaction pooler ما يدعمهاش، فتطلعلك أخطاء غريبة.

### 3.3 تخزين الملفات (Storage)

1. من القائمة الجانبية: **Storage** ← **New bucket**.
2. الاسم: `documents`، وخليه **Private** (ما تفعلش Public).
3. **Storage** ← **Settings** ← **S3 Connection**:
   - انسخ الـ**Endpoint** ← `SUPABASE_S3_ENDPOINT`
   - انسخ الـ**Region** ← `SUPABASE_S3_REGION`
4. في نفس الصفحة: **New access key**:
   - الـ**Access key ID** ← `SUPABASE_S3_KEY`
   - الـ**Secret access key** ← `SUPABASE_S3_SECRET` (يطلع مرة وحدة بس، انسخه توا)

> لو خليت متغيرات `SUPABASE_S3_*` فاضية، التطبيق يخزن الملفات على جهازك في `storage/app/private`. ينفع للتجربة، لكن موش للنشر.

---

## 4. مفتاح Gemini

1. ادخل [Google AI Studio](https://aistudio.google.com) بحساب Google.
2. اضغط **Get API key** ← **Create API key**.
3. انسخه في `GEMINI_API_KEY`.

الخطة المجانية فيها حد لعدد الطلبات في الدقيقة واليوم. لو تعديته، التطبيق يعرض رسالة خطأ واضحة وتقدر تعاود بعد شوية.

---

## 5. مفتاح Voyage AI

Voyage هو اللي يحول النص لمتجهات (Embeddings) باش نقدروا نبحثوا بالمعنى.

1. سجّل في [Voyage AI](https://www.voyageai.com).
2. من لوحة التحكم: **API Keys** ← **Create new secret key**.
3. انسخه في `VOYAGE_API_KEY`.

---

## 6. ملف الإعدادات .env

انسخ القالب:

```bash
cp .env.example .env
php artisan key:generate
```

> على Windows في PowerShell، بدل `cp` استعمل: `Copy-Item .env.example .env`

افتح `.env` وعبّي القيم هذي. القالب `.env.example` فيه شرح فوق كل قسم زادة.

### المتغيرات الأساسية

| المتغير | القيمة | من وين |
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
| `GEMINI_CHAT_MODEL`، `GEMINI_SUMMARY_MODEL`، `GEMINI_QUIZ_MODEL` | اسم موديل Gemini لكل مهمة | أسماء الموديلات المتاحة في AI Studio |
| `VOYAGE_API_KEY` | | [القسم 5](#5-مفتاح-voyage-ai) |
| `VOYAGE_EMBEDDING_MODEL` | `voyage-3.5` | ⚠️ ما تبدلهوش بعد ما ترفع ملفات (شوف الملاحظة تحت) |

### الحدود (اختياري)

| المتغير | الافتراضي | المعنى |
|---|---|---|
| `DAILY_MESSAGE_LIMIT` | `50` | رسائل الدردشة لكل طالب في اليوم |
| `DAILY_QUIZ_LIMIT` | `5` | الامتحانات لكل طالب في اليوم |
| `DAILY_SUMMARY_LIMIT` | `5` | الملخصات لكل طالب في اليوم |
| `MAX_DOCUMENTS_PER_USER` | `30` | أقصى عدد ملفات لكل طالب |

وحدود الملف الواحد ثابتة في [config/ai.php](../config/ai.php): **20 MB** و**300 صفحة**.

> ⚠️ **على موديل الـEmbeddings:** كل موديل يطلع متجهات مختلفة، والعمود في القاعدة حجمه ثابت (`vector(1024)`). لو بدلت `VOYAGE_EMBEDDING_MODEL` بعد ما رفعت ملفات، البحث يطلع نتايج غلط، ولازم تعاود معالجة كل الملفات.

> 🔒 **ما ترفعش `.env` على GitHub ولا تنشر محتواه.** هو مستبعد في `.gitignore` من قبل.

---

## 7. التثبيت والتشغيل (Install & Run)

### 7.1 أول مرة بس

```bash
composer install                          # مكتبات PHP
npm install                               # مكتبات الواجهة
php artisan migrate                       # ينشئ الجداول ويفعّل pgvector
php artisan db:seed --class=DemoSeeder    # اختياري: حسابات وبيانات تجريبية
```

### 7.2 كل مرة تبي تشغّل

```bash
composer run dev
```

الأمر هذا يشغّل **4 حاجات مع بعض** في نفس النافذة:

| الاسم | الأمر | شن يدير |
|---|---|---|
| `server` | `php artisan serve` | سيرفر التطبيق على <http://localhost:8000> |
| `queue` | `php artisan queue:listen` | **العامل اللي يعالج الملفات في الخلفية** |
| `logs` | `php artisan pail` | يعرض السجلات والأخطاء مباشرة |
| `vite` | `npm run dev` | يجهز الواجهة ويحدّثها أول ما تعدّل الكود |

> **مهم:** لو شغّلت السيرفر بروحه (`php artisan serve`) بدون الـ`queue`، الملفات اللي ترفعها تقعد على "في الانتظار" للأبد، لأن ما فيش حد يعالجها.

**لو تبي تشغلهم كل واحد في نافذة** (أسهل في تتبع الأخطاء):

```bash
php artisan serve        # نافذة 1
php artisan queue:work   # نافذة 2
npm run dev              # نافذة 3
```

---

## 8. تأكد إن كل شي يخدم (Checklist)

- [ ] افتح <http://localhost:8000> وادخل بالحساب التجريبي `demo@aismartplan.test` / `password`.
- [ ] اصنع مقرر جديد وارفع ملف PDF فيه نص (موش صور ممسوحة).
- [ ] تابع حالة الملف: **في الانتظار** ← **قيد المعالجة** ← **جاهز**.
- [ ] ابدأ محادثة واسأل سؤال من الملف: الإجابة لازم تطلع كلمة كلمة ومعاها أرقام صفحات.
- [ ] اضغط على رقم صفحة: لازم يفتح الملف عليها.
- [ ] اسأل على حاجة موش في الملف: لازم يقول إنها موش موجودة.
- [ ] ولّد ملخص وامتحان وحلّه.
- [ ] ادخل بحساب الأدمن `admin@aismartplan.test` وشوف لوحة الإدارة.

### التسجيل بحساب جديد

التطبيق يطلب تأكيد البريد قبل ما تقدر ترفع ملفات. محلياً `MAIL_MAILER=log`، يعني الإيميل **ما يتبعتش**، بل يتكتب في ملف السجل:

```
storage/logs/laravel.log
```

افتحه، دوّر على رابط `verify-email`، وانسخه في المتصفح.

---

## 9. حل المشاكل الشائعة (Troubleshooting)

| المشكلة | السبب | الحل |
|---|---|---|
| `could not find driver` | إضافة `pdo_pgsql` موش مفعلة | [فعّلها في php.ini](#إضافات-php-المطلوبة-extensions) |
| `prepared statement "pdo_stmt_..." already exists` | تستعمل Transaction pooler (منفذ `6543`) | استعمل **Session pooler** (منفذ `5432`) |
| `type "vector" does not exist` | pgvector موش مفعّل | شغّل `php artisan migrate` (أول migration تفعله)، أو من Supabase: **Database** ← **Extensions** ← `vector` |
| الملف يقعد على "في الانتظار" | عامل الطابور موش شغال | شغّل `composer run dev` أو `php artisan queue:work` |
| الملف يفشل: "الملف ممسوح ضوئياً" | الـPDF صور بدون نص | جرب ملف فيه نص تقدر تحدده وتنسخه |
| الملف يفشل بخطأ Voyage | المفتاح غلط أو خلص الرصيد المجاني | تأكد من `VOYAGE_API_KEY` ورصيدك، وبعدين أعد المعالجة من لوحة الأدمن |
| "مفتاح Google Gemini غير مضبوط" | `GEMINI_API_KEY` فاضي | عبّيه، وبعدين `php artisan config:clear` |
| الدردشة ترجع خطأ بعد شوية استعمال (HTTP 429) | تعديت حد Gemini المجاني | استنى دقيقة وعاود، أو قلل الاستعمال |
| `Unable to locate file in Vite manifest` | الواجهة موش مبنية | شغّل `npm run dev` (أو `npm run build`) |
| نافذة `logs` تطلع خطأ `pcntl` على Windows | أداة `pail` تحتاج إضافة ما تخدمش على Windows | تجاهلها، الباقي يخدم عادي. والأخطاء تلقاها في `storage/logs/laravel.log` |
| غيرت `.env` وما تغيرش شي | الإعدادات محفوظة في الكاش | `php artisan config:clear` |
| خطأ في رفع الملف لـStorage | مفاتيح S3 غلط أو الـbucket ناقص | تأكد من قيم `SUPABASE_S3_*` وإن الـbucket اسمه `documents` |
| القاعدة ما تجاوبش فجأة | Supabase يوقف المشاريع المجانية بعد أسبوع بدون استعمال | من لوحة Supabase اضغط **Restore project** |

لو المشكلة موش هني: شوف آخر الأخطاء في `storage/logs/laravel.log` أو في نافذة `logs` متاع `composer run dev`.

---

## 10. قبل النشر أونلاين (Production)

- [ ] `APP_ENV=production` و`APP_DEBUG=false` (باش ما تبانش تفاصيل الأخطاء للناس).
- [ ] `APP_URL` = رابط الموقع الحقيقي.
- [ ] جهّز إرسال إيميلات حقيقي (`MAIL_MAILER` و`MAIL_*`) باش يوصل رابط تأكيد البريد.
- [ ] ابني الواجهة: `npm run build`.
- [ ] خزّن الإعدادات: `php artisan config:cache && php artisan route:cache`.
- [ ] شغّل عامل الطابور بشكل دايم (مثلاً بـSupervisor على VPS)، باش يرجع يخدم بروحه لو وقف.
- [ ] استعمل مفاتيح جديدة لـStorage وGemini وVoyage، موش نفس مفاتيح التطوير.
