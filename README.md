# مساعد المذاكرة الذكي | AISmartPlan

<div align="center">
  <img src="public/logo.svg" alt="AISmartPlan Logo" width="120" />
  <h3>ارفع ملزمتك، دردش معاها، وامتحن نفسك فيها بالذكاء الاصطناعي</h3>
  <p><b>AI Study Assistant: chat with your course PDFs, get summaries, and take auto-graded quizzes</b></p>

  [![Laravel 12](https://img.shields.io/badge/Laravel-12-FF2D20?style=for-the-badge&logo=laravel&logoColor=white)](https://laravel.com/)
  [![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Tailwind CSS 4](https://img.shields.io/badge/Tailwind-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
  [![Supabase](https://img.shields.io/badge/Supabase-pgvector-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
  [![Gemini](https://img.shields.io/badge/AI-Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
</div>

---

## 📌 نبذة عن المشروع (Project Overview)

**AISmartPlan** تطبيق ويب يساعد الطالب يذاكر من ملازمه. الطالب يرفع ملفات PDF متاع المقررات، والتطبيق:

- **يدردش معاه على محتوى الملزمة:** الإجابة تطلع كلمة كلمة، ومعاها **أرقام الصفحات** اللي جت منها. الضغط على رقم الصفحة يفتح الملزمة عليها مباشرة.
- **ما يخترعش إجابات:** لو المعلومة موش موجودة في الملزمة، يقول هكي صراحة.
- **يطلع ملخصات** قصيرة أو مفصلة.
- **يولّد امتحانات** ويصححها فوراً مع الشرح ورقم الصفحة اللي ترجعلها.

التطبيق مبني بتقنية **RAG (Retrieval-Augmented Generation)**: قبل ما يسأل الذكاء الاصطناعي، يلقى الأجزاء المتعلقة بالسؤال من الملزمة ويبعثهاله، باش يجاوب منها بس.

> **English:** Students upload course PDFs, then chat with them (answers stream in and cite the exact pages), generate summaries, and take auto-graded quizzes. Built with Laravel 12, React + Inertia, Supabase (PostgreSQL + pgvector), and Google Gemini using RAG. Setup steps are in [docs/SETUP.md](docs/SETUP.md).

---

## ✨ المميزات (Features)

| الميزة | التفاصيل |
|---|---|
| 📚 **المقررات (Courses)** | كل مادة ليها مقرر بلون خاص، فيه ملفاتها ومحادثاتها وامتحاناتها. |
| 📄 **معالجة الملفات (PDF Processing)** | الملف يترفع لـSupabase Storage، وفي الخلفية يتقرا صفحة صفحة ويتقطع لأجزاء ويتحول لمتجهات. الملف الممسوح ضوئياً (صور بدون نص) يتعرف عليه ويوضح السبب. |
| 💬 **الدردشة مع الملف (RAG Chat)** | تسأل على ملف واحد أو كل ملفات المقرر، والإجابة تطلع مباشرة وهي تنكتب (Streaming). |
| 🔖 **مراجع الصفحات (Page Citations)** | كل إجابة فيها الصفحات اللي اعتمدت عليها، والضغط عليها يفتح عارض PDF على الصفحة. |
| 📝 **الملخصات (Summaries)** | ملخص قصير أو مفصل بصيغة Markdown، يتحفظ ويتعاود استعماله بدون ما يتولد من جديد. |
| ✅ **الامتحانات (Quizzes)** | اختيار من متعدد، صح وخطأ، مقالي، أو مخلوط. من 5 لـ30 سؤال، سهل أو متوسط أو صعب، من ملف أو من مقرر كامل. الإجابات تتحفظ وأنت تحل، والتصحيح فوري، والأسئلة المقالية يصححها الذكاء الاصطناعي. |
| 📊 **لوحة الطالب (Dashboard)** | ملفاتك، آخر المحادثات، رسم بياني لتطور درجاتك، والاستهلاك المتبقي اليوم. |
| 🛡️ **لوحة الأدمن (Admin Panel)** | إدارة المستخدمين (تفعيل وتعطيل وتعديل الحدود)، الملفات اللي فشلت مع زر إعادة المعالجة، واستهلاك الذكاء الاصطناعي الشهري. |
| ⏱️ **حدود الاستخدام (Usage Limits)** | حد يومي لكل طالب على الرسائل والامتحانات والملخصات، وحد لعدد الملفات. |
| 🌐 **عربي وإنجليزي** | الإجابة تطلع بلغة السؤال. |

---

## 🏛️ كيف يخدم (How It Works)

```mermaid
flowchart TB
    B["المتصفح<br/>React + Inertia + TypeScript"] -->|"الصفحات + الإجابات المباشرة (SSE)"| C

    subgraph L["Laravel 12"]
        C["Controllers + Policies"] --> S["Services<br/>Retriever · PromptBuilder · LlmClient"]
        J["Queue Jobs<br/>ProcessDocument · Summary · Quiz"] --> S
        C -->|dispatch| J
    end

    L --> PG[("Supabase Postgres<br/>الجداول + pgvector")]
    L --> ST[("Supabase Storage<br/>ملفات PDF (خاصة)")]
    L --> G["Google Gemini<br/>دردشة · ملخص · امتحان"]
    L --> V["Voyage AI<br/>Embeddings"]
```

المتصفح ما يكلم إلا Laravel. وLaravel هو الوحيد اللي عنده المفاتيح، ويكلم قاعدة البيانات وخدمات الذكاء الاصطناعي.

**لما يترفع ملف:** يتحفظ في Storage ← يتقرا نصه صفحة صفحة ← يتقطع لأجزاء (حوالي 800 توكن) ← كل جزء يتحول لمتجه (Embedding) ← يتخزن في قاعدة البيانات.

**لما الطالب يسأل:** السؤال يتحول لمتجه ← pgvector يلقى أقرب 6 أجزاء من ملفات الطالب ← Gemini يكتب الإجابة منهم بس ← الإجابة توصل للمتصفح وهي تنكتب.

📖 الشرح الكامل، وجداول قاعدة البيانات، وقرارات التصميم: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**

---

## 🛠️ التقنيات المستخدمة (Tech Stack)

| الطبقة | التقنية |
|---|---|
| **Backend** | Laravel 12, PHP 8.2+, Queue Jobs, Policies |
| **Frontend** | React 19, Inertia.js 2, TypeScript, Tailwind CSS 4, shadcn/ui, Recharts, react-pdf, react-markdown |
| **قاعدة البيانات** | Supabase PostgreSQL + `pgvector` (فهرس HNSW) |
| **تخزين الملفات** | Supabase Storage عن طريق S3 (bucket خاص) |
| **الذكاء الاصطناعي** | Google Gemini API (الخطة المجانية) خلف واجهة `LlmClient` |
| **Embeddings** | Voyage AI (`voyage-3.5`، 1024 بُعد) |
| **الاختبارات والجودة** | Pest, Laravel Pint, ESLint, GitHub Actions |

---

## 📂 هيكل المشروع (Project Structure)

```text
AISmartPlan/
│
├── 📂 app/
│   ├── Http/Controllers/      # الصفحات والعمليات (Admin/ للوحة الأدمن)
│   ├── Http/Requests/         # التحقق من المدخلات (Validation)
│   ├── Jobs/                  # المهام في الخلفية: معالجة الملفات، الملخصات، الامتحانات
│   ├── Models/                # User, Course, Document, DocumentChunk, Conversation, Message, Quiz ...
│   ├── Policies/              # الطالب يوصل لبياناته هو بس
│   └── Services/
│       ├── Ai/                # LlmClient (الواجهة), GeminiClient, VoyageClient, QuizGenerator, SummaryGenerator
│       ├── Pdf/               # PdfTextExtractor: قراءة نص الـPDF
│       ├── Rag/               # TextChunker, Retriever, PromptBuilder
│       └── Usage/             # UsageLimiter: الحدود اليومية وسجل الاستهلاك
│
├── 📂 config/ai.php           # إعدادات الذكاء الاصطناعي والحدود والـRAG
├── 📂 database/
│   ├── migrations/            # الجداول + تفعيل pgvector
│   └── seeders/DemoSeeder.php # حسابات وبيانات تجريبية
│
├── 📂 resources/js/
│   ├── pages/                 # Dashboard, Courses, Documents, Chat, Quizzes, Admin
│   ├── components/            # رسائل الدردشة، شارات المراجع، عارض PDF، الرفع، كروت الأسئلة
│   └── hooks/                 # use-chat-stream (SSE), use-document-status
│
├── 📂 routes/web.php          # كل مسارات التطبيق
├── 📂 tests/                  # اختبارات Pest
└── 📂 docs/                   # دليل التشغيل والبنية المعمارية
```

---

## 🚀 التشغيل السريع (Quick Start)

```bash
composer install
npm install
cp .env.example .env
php artisan key:generate
# عبّي .env (قاعدة البيانات، Storage، Gemini، Voyage)

php artisan migrate
php artisan db:seed --class=DemoSeeder   # اختياري: بيانات تجريبية
composer run dev                         # السيرفر + الطابور + Vite
```

افتح <http://localhost:8000>.

📖 **الدليل الكامل خطوة بخطوة** (تجهيز Supabase، جلب المفاتيح، شرح كل متغير، وحل المشاكل الشائعة): **[docs/SETUP.md](docs/SETUP.md)**

### 👤 الحسابات التجريبية (Demo Accounts)

بعد تشغيل `DemoSeeder`:

| الدور | البريد | كلمة المرور |
|---|---|---|
| طالب | `demo@aismartplan.test` | `password` |
| أدمن | `admin@aismartplan.test` | `password` |

---

## 🧪 الاختبارات (Tests)

```bash
php artisan test           # اختبارات Pest
./vendor/bin/pint --test   # فحص تنسيق كود PHP
npm run lint               # ESLint (يصلح اللي يقدر عليه)
```

الاختبارات تخدم على SQLite في الذاكرة وبردود ذكاء اصطناعي وهمية، فما تحتاجش Supabase ولا مفاتيح. تغطي رفع الملفات ومعالجتها، والدردشة بمراجع الصفحات، والملخصات والامتحانات، والحدود اليومية، ولوحة الأدمن، **وتتأكد إن الطالب ما يقدرش يوصل لبيانات طالب ثاني**.

GitHub Actions يشغّل الاختبارات وPint وESLint مع كل push على `main`.

---

## 🔒 الأمان وحماية البيانات (Security)

- كل المفاتيح وكلمات المرور في `.env`، وهو مستبعد من Git عن طريق `.gitignore`. استعمل `.env.example` كقالب.
- المتصفح ما يكلمش قاعدة البيانات مباشرة. الـData API متاع Supabase طافية، وRLS مفعّل كقفل احتياطي.
- ملفات PDF في bucket خاص (Private)، وما توصلهاش إلا من خلال التطبيق بعد التحقق من الصلاحية.
- كل طلب يمر على Policies تتأكد إن البيانات تخص صاحبها.

---

## 🗺️ الخطوات الجاية (Roadmap)

- [ ] بوت تيليجرام يجاوب من ملفات الطالب، ويستعمل نفس الـServices
- [ ] قراءة الملفات الممسوحة ضوئياً (OCR)
- [ ] API عام (Laravel Sanctum) لتطبيق موبايل

---

## 👨‍💻 المطور (Author)

- **اسم المطور:** محمد سليمان علي (Mohamed Suliman Ali)
- **GitHub:** [@mohamed-suliman2004](https://github.com/mohamed-suliman2004)
- **المشروع:** مساعد المذاكرة الذكي (AISmartPlan: AI Study Assistant)
