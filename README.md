# مساعد المذاكرة الذكي | AISmartPlan

<div align="center">
  <img src="public/logo.svg" alt="AISmartPlan Logo" width="120" />
  <h3>ارفع ملزمتك، وحاورها، واختبر نفسك فيها بالذكاء الاصطناعي</h3>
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

مساعد المذاكرة الذكي **(AISmartPlan)** تطبيق ويب يساعد الطالب على المذاكرة من ملازمه الدراسية. يرفع الطالب ملفات المقررات بصيغة PDF، فيتيح له التطبيق ما يلي:

- **محاورة محتوى الملزمة:** تظهر الإجابة تدريجياً أثناء كتابتها، مرفقةً **بأرقام الصفحات** التي استُمدت منها، ويؤدي النقر على رقم الصفحة إلى فتح الملزمة عليها مباشرة.
- **الالتزام بمحتوى الملف:** إذا لم تكن المعلومة موجودة في الملزمة، يصرّح التطبيق بذلك بدلاً من اختلاق إجابة.
- **توليد ملخصات** موجزة أو مفصلة.
- **توليد اختبارات** وتصحيحها فوراً، مع شرح كل إجابة ورقم الصفحة المرجعية.

يعتمد التطبيق على تقنية **التوليد المعزز بالاسترجاع (RAG)**: فقبل أن يُرسل السؤال إلى نموذج الذكاء الاصطناعي، يسترجع التطبيق الأجزاء ذات الصلة من الملزمة ويرسلها معه، ليجيب النموذج اعتماداً عليها وحدها.

> **English:** Students upload course PDFs, then chat with them (answers stream in and cite the exact pages), generate summaries, and take auto-graded quizzes. Built with Laravel 12, React + Inertia, Supabase (PostgreSQL + pgvector), and Google Gemini using RAG. Setup steps are in [docs/SETUP.md](docs/SETUP.md).

---

## ✨ المزايا (Features)

| الميزة | التفاصيل |
|---|---|
| 📚 **المقررات (Courses)** | لكل مادة مقرر بلون مميز، يضم ملفاتها ومحادثاتها واختباراتها. |
| 📄 **معالجة الملفات (PDF Processing)** | يُرفع الملف إلى خدمة التخزين في Supabase، ثم يُعالَج في الخلفية: يُستخرج نصه صفحةً صفحة، ويُقسَّم إلى أجزاء، ويُحوَّل كل جزء إلى متجه. ويتعرّف النظام على الملفات الممسوحة ضوئياً (الصور الخالية من النص) ويوضح سبب رفضها. |
| 💬 **محاورة الملف (RAG Chat)** | يمكن السؤال عن ملف واحد أو عن جميع ملفات المقرر، وتظهر الإجابة تدريجياً أثناء توليدها (Streaming). |
| 🔖 **مراجع الصفحات (Page Citations)** | تتضمن كل إجابة الصفحات التي اعتمدت عليها، ويفتح النقر عليها عارض PDF على الصفحة المطلوبة. |
| 📝 **الملخصات (Summaries)** | ملخص موجز أو مفصل بصيغة Markdown، يُحفظ ويُعاد استخدامه دون الحاجة إلى توليده من جديد. |
| ✅ **الاختبارات (Quizzes)** | أسئلة اختيار من متعدد، وصواب وخطأ، ومقالية، أو مزيج منها. من 5 إلى 30 سؤالاً، بمستوى سهل أو متوسط أو صعب، من ملف واحد أو من مقرر كامل. تُحفظ الإجابات أثناء الحل، ويكون التصحيح فورياً، ويتولى الذكاء الاصطناعي تقييم الإجابات المقالية. |
| 📊 **لوحة الطالب (Dashboard)** | الملفات، وأحدث المحادثات، ورسم بياني لتطور الدرجات، والرصيد المتبقي من الاستخدام اليومي. |
| 🛡️ **لوحة المشرف (Admin Panel)** | إدارة المستخدمين (التفعيل والإيقاف وتعديل الحدود)، والملفات التي تعذرت معالجتها مع إمكانية إعادة المعالجة، واستهلاك الذكاء الاصطناعي الشهري. |
| ⏱️ **حدود الاستخدام (Usage Limits)** | حد يومي لكل طالب للرسائل والاختبارات والملخصات، وحد أقصى لعدد الملفات. |
| 🌐 **العربية والإنجليزية** | تُقدَّم الإجابة بلغة السؤال. |

---

## 🏛️ آلية العمل (How It Works)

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
    L --> G["Google Gemini<br/>محادثة · ملخص · اختبار"]
    L --> V["Voyage AI<br/>Embeddings"]
```

لا يتواصل المتصفح إلا مع تطبيق Laravel، وهذا التطبيق وحده يحتفظ بالمفاتيح السرية ويتصل بقاعدة البيانات وخدمات الذكاء الاصطناعي.

**عند رفع ملف:** يُحفظ في خدمة التخزين ← يُستخرج نصه صفحةً صفحة ← يُقسَّم إلى أجزاء (نحو 800 وحدة نصية) ← يُحوَّل كل جزء إلى متجه (Embedding) ← يُخزَّن في قاعدة البيانات.

**عند طرح سؤال:** يُحوَّل السؤال إلى متجه ← تبحث إضافة pgvector عن أقرب 6 أجزاء من ملفات الطالب ← يكتب نموذج Gemini الإجابة اعتماداً عليها وحدها ← تصل الإجابة إلى المتصفح تدريجياً أثناء كتابتها.

📖 للشرح التفصيلي وجداول قاعدة البيانات وقرارات التصميم: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**

---

## 🛠️ التقنيات المستخدمة (Tech Stack)

| الطبقة | التقنية |
|---|---|
| **الواجهة الخلفية (Backend)** | Laravel 12, PHP 8.2+, Queue Jobs, Policies |
| **الواجهة الأمامية (Frontend)** | React 19, Inertia.js 2, TypeScript, Tailwind CSS 4, shadcn/ui, Recharts, react-pdf, react-markdown |
| **قاعدة البيانات** | Supabase PostgreSQL + `pgvector` (فهرس HNSW) |
| **تخزين الملفات** | Supabase Storage عبر واجهة S3 (حاوية خاصة) |
| **الذكاء الاصطناعي** | Google Gemini API (الخطة المجانية) خلف الواجهة البرمجية `LlmClient` |
| **المتجهات (Embeddings)** | Voyage AI (`voyage-3.5`، بطول 1024) |
| **الاختبارات وجودة الكود** | Pest, Laravel Pint, ESLint, GitHub Actions |

---

## 📂 هيكل المشروع (Project Structure)

```text
AISmartPlan/
│
├── 📂 app/
│   ├── Http/Controllers/      # الصفحات والعمليات (ومجلد Admin/ للوحة المشرف)
│   ├── Http/Requests/         # التحقق من صحة المدخلات (Validation)
│   ├── Jobs/                  # المهام الخلفية: معالجة الملفات، والملخصات، والاختبارات
│   ├── Models/                # User, Course, Document, DocumentChunk, Conversation, Message, Quiz ...
│   ├── Policies/              # تضمن ألا يصل الطالب إلا إلى بياناته
│   └── Services/
│       ├── Ai/                # LlmClient (الواجهة), GeminiClient, VoyageClient, QuizGenerator, SummaryGenerator
│       ├── Pdf/               # PdfTextExtractor: استخراج نص ملفات PDF
│       ├── Rag/               # TextChunker, Retriever, PromptBuilder
│       └── Usage/             # UsageLimiter: الحدود اليومية وسجل الاستهلاك
│
├── 📂 config/ai.php           # إعدادات الذكاء الاصطناعي والحدود وآلية RAG
├── 📂 database/
│   ├── migrations/            # الجداول وتفعيل إضافة pgvector
│   └── seeders/DemoSeeder.php # حسابات وبيانات تجريبية
│
├── 📂 resources/js/
│   ├── pages/                 # Dashboard, Courses, Documents, Chat, Quizzes, Admin
│   ├── components/            # رسائل المحادثة، ومراجع الصفحات، وعارض PDF، والرفع، وبطاقات الأسئلة
│   └── hooks/                 # use-chat-stream (SSE), use-document-status
│
├── 📂 routes/web.php          # جميع مسارات التطبيق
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
# املأ ملف .env (قاعدة البيانات، والتخزين، وGemini، وVoyage)

php artisan migrate
php artisan db:seed --class=DemoSeeder   # اختياري: بيانات تجريبية
composer run dev                         # الخادم + معالج المهام + Vite
```

ثم افتح <http://localhost:8000>.

📖 **الدليل الكامل خطوةً بخطوة** (تهيئة Supabase، والحصول على المفاتيح، وشرح كل متغير، وحلول المشكلات الشائعة): **[docs/SETUP.md](docs/SETUP.md)**

### 👤 الحسابات التجريبية (Demo Accounts)

بعد تنفيذ `DemoSeeder`:

| الدور | البريد الإلكتروني | كلمة المرور |
|---|---|---|
| طالب | `demo@aismartplan.test` | `password` |
| مشرف | `admin@aismartplan.test` | `password` |

---

## 🧪 الاختبارات (Tests)

```bash
php artisan test           # اختبارات Pest
./vendor/bin/pint --test   # فحص تنسيق كود PHP
npm run lint               # ESLint (ويصحح ما يمكنه تلقائياً)
```

تعمل الاختبارات على قاعدة SQLite في الذاكرة، مع ردود ذكاء اصطناعي وهمية، فلا تحتاج إلى مشروع Supabase ولا إلى مفاتيح. وتغطي رفع الملفات ومعالجتها، والمحادثة مع مراجع الصفحات، والملخصات والاختبارات، والحدود اليومية، ولوحة المشرف، **كما تتحقق من أن الطالب لا يستطيع الوصول إلى بيانات طالب آخر**.

تُشغِّل خدمة GitHub Actions الاختبارات وأداتي Pint وESLint مع كل دفع (push) إلى الفرع `main`.

---

## 🔒 الأمان وحماية البيانات (Security)

- تُحفظ جميع المفاتيح وكلمات المرور في ملف `.env`، وهو مستبعد من Git عبر `.gitignore`. ويُستخدم ملف `.env.example` قالباً.
- لا يتصل المتصفح بقاعدة البيانات مباشرة؛ إذ إن واجهة Data API في Supabase معطلة، وخاصية RLS مفعلة حمايةً احتياطية.
- تُخزَّن ملفات PDF في حاوية خاصة (Private)، ولا يمكن الوصول إليها إلا عبر التطبيق بعد التحقق من الصلاحية.
- يمر كل طلب عبر سياسات (Policies) تتحقق من أن البيانات تخص صاحب الطلب.

---

## 🗺️ الخطط المستقبلية (Roadmap)

- [ ] بوت على تيليجرام يجيب من ملفات الطالب، مستخدماً الخدمات (Services) نفسها
- [ ] قراءة الملفات الممسوحة ضوئياً (OCR)
- [ ] واجهة برمجية عامة (API) عبر Laravel Sanctum لتطبيق جوال

---

## 👨‍💻 المطوّر (Author)

- **اسم المطوّر:** محمد سليمان علي (Mohamed Suliman Ali)
- **GitHub:** [@mohamed-suliman2004](https://github.com/mohamed-suliman2004)
- **المشروع:** مساعد المذاكرة الذكي (AISmartPlan: AI Study Assistant)
