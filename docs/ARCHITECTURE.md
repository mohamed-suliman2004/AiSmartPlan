# 🏛️ البنية المعمارية (Architecture)

يشرح هذا الملف البنية الداخلية للتطبيق: مكوناته وكيفية تواصلها، وما يحدث عند رفع ملف وعند طرح سؤال، وجداول قاعدة البيانات، ومسوّغات اختيار كل تقنية.

> **English:** How the app is built: components, the PDF ingestion and question-answering (RAG) flows, the database schema, routes, AI provider abstraction, and design decisions with their trade-offs.

**المحتويات:**

1. [الصورة العامة](#1-الصورة-العامة-overview)
2. [معالجة الملفات](#2-معالجة-الملفات-ingestion)
3. [الإجابة عن الأسئلة (RAG)](#3-الإجابة-عن-الأسئلة-rag)
4. [الملخصات والاختبارات](#4-الملخصات-والاختبارات)
5. [قاعدة البيانات](#5-قاعدة-البيانات-database)
6. [المسارات](#6-المسارات-routes)
7. [طبقة الذكاء الاصطناعي](#7-طبقة-الذكاء-الاصطناعي-llmclient)
8. [الإعدادات](#8-الإعدادات-configaiphp)
9. [الصلاحيات والحدود](#9-الصلاحيات-والحدود)
10. [قرارات التصميم](#10-قرارات-التصميم-design-decisions)

---

## 1. الصورة العامة (Overview)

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

| المكوّن | دوره |
|---|---|
| **المتصفح** | واجهة React، لا تتواصل إلا مع Laravel، ولا تحمل أي مفتاح سري. |
| **المتحكمات (Controllers)** | تستقبل الطلبات، وتتحقق من الصلاحيات عبر السياسات (Policies)، وتُرجع صفحة Inertia أو بثاً مباشراً (Stream). |
| **الخدمات (Services)** | تحتوي المنطق الفعلي: قراءة ملفات PDF، والتقسيم، والبحث، وبناء الرسالة، والاتصال بالذكاء الاصطناعي. |
| **المهام الخلفية (Queue Jobs)** | تنفّذ الأعمال الثقيلة في الخلفية دون أن يضطر المستخدم إلى الانتظار. |
| **Supabase Postgres** | تخزّن الجداول، والمتجهات في عمود من نوع `vector` عبر إضافة pgvector. |
| **Supabase Storage** | تحفظ ملفات PDF الأصلية في حاوية خاصة. |
| **Gemini** | يكتب الإجابات والملخصات والاختبارات. |
| **Voyage AI** | يحوّل النصوص إلى متجهات (قوائم أرقام تمثّل المعنى). |

---

## 2. معالجة الملفات (Ingestion)

عند رفع الطالب ملفاً، يتلقى الرد فوراً، وتجري المعالجة في الخلفية.

```mermaid
sequenceDiagram
    actor T as الطالب
    participant C as DocumentController
    participant S as Supabase Storage
    participant J as ProcessDocumentJob
    participant V as Voyage AI
    participant DB as Postgres

    T->>C: رفع ملف PDF
    C->>C: التحقق (PDF، أقل من 20 MB، عدد الملفات)
    C->>S: حفظ الملف
    C->>DB: document (status = pending)
    C->>J: dispatch
    C-->>T: رد فوري ("قيد الانتظار")
    J->>S: تنزيل الملف
    J->>J: PdfTextExtractor: نص كل صفحة
    J->>J: TextChunker: أجزاء بنحو 800 وحدة نصية
    J->>V: الأجزاء (دفعات من 128)
    V-->>J: متجه من 1024 رقماً لكل جزء
    J->>DB: document_chunks + status = ready
    T->>C: استعلام دوري عن الحالة
    C-->>T: "جاهز"
```

**التفاصيل:**

| الخطوة | الصنف (Class) | ملاحظات |
|---|---|---|
| استخراج النص | [PdfTextExtractor](../app/Services/Pdf/PdfTextExtractor.php) | باستخدام `smalot/pdfparser`، صفحةً صفحة لمعرفة رقم الصفحة لكل جزء |
| التقسيم | [TextChunker](../app/Services/Rag/TextChunker.php) | نحو 800 وحدة نصية مع تداخل قدره 100، كي لا تضيع الفكرة الواقعة على حدود جزأين |
| المتجهات | [VoyageClient](../app/Services/Ai/VoyageClient.php) | `input_type = document` للأجزاء، و`query` للأسئلة |
| تنسيق العملية كاملة | [ProcessDocumentJob](../app/Jobs/ProcessDocumentJob.php) | يحدّث نسبة التقدم `progress` من 10 إلى 100 |

**حالات الملف (`documents.status`):**

```mermaid
stateDiagram-v2
    [*] --> pending: الرفع
    pending --> processing: بدء المهمة
    processing --> ready: نجاح المعالجة
    processing --> failed: ممسوح ضوئياً، أو يتجاوز 300 صفحة، أو فشل 3 مرات
    failed --> pending: إعادة المعالجة من المشرف
```

إذا فشلت خدمة خارجية، تُعاد المهمة **3 مرات** بعد 10 ثم 30 ثم 60 ثانية. أما الملف الممسوح ضوئياً أو الطويل جداً فيُرفض **نهائياً** من المحاولة الأولى، إذ لن تغيّر إعادة المحاولة شيئاً.

---

## 3. الإجابة عن الأسئلة (RAG)

```mermaid
sequenceDiagram
    actor T as الطالب
    participant M as MessageController
    participant U as UsageLimiter
    participant R as Retriever
    participant V as Voyage AI
    participant DB as Postgres (pgvector)
    participant P as PromptBuilder
    participant G as LlmClient (Gemini)

    T->>M: سؤال
    M->>U: هل تبقّى رصيد من رسائل اليوم؟
    M->>R: retrieve(السؤال، ملفات المحادثة)
    R->>V: متجه السؤال
    R->>DB: أقرب 6 أجزاء (cosine)
    DB-->>R: الأجزاء + أرقام الصفحات
    M->>P: التعليمات + الأجزاء + آخر 10 رسائل + السؤال
    M->>G: streamMessage
    loop كل مقطع من الإجابة
        G-->>M: نص
        M-->>T: event: delta
    end
    M->>DB: حفظ الرسالة والمراجع وعدد الوحدات النصية
    M-->>T: event: done (المراجع، الرسائل المتبقية)
```

| الحرف | الخطوة | موضعها في الكود |
|---|---|---|
| **R** (Retrieval: الاسترجاع) | إيجاد أقرب 6 أجزاء إلى السؤال، من ملفات المحادثة فقط | [Retriever](../app/Services/Rag/Retriever.php) |
| **A** (Augmented: التعزيز) | إدراج الأجزاء مع أرقام صفحاتها في الرسالة | [PromptBuilder](../app/Services/Rag/PromptBuilder.php) |
| **G** (Generation: التوليد) | يكتب Gemini الإجابة اعتماداً عليها وحدها | [GeminiClient](../app/Services/Ai/GeminiClient.php) |

**استعلام البحث** (في الصنف `Retriever`):

```sql
SELECT dc.id, dc.document_id, d.title, dc.page_number, dc.content,
       1 - (dc.embedding <=> :query_vector) AS similarity
FROM document_chunks dc
JOIN documents d ON d.id = dc.document_id
WHERE dc.document_id IN (:conversation_document_ids)
  AND dc.embedding IS NOT NULL
ORDER BY dc.embedding <=> :query_vector
LIMIT 6;
```

يمثّل المعامل `<=>` **المسافة الزاوية بين متجهين** (Cosine Distance): فكلما صغرت كان المعنى أقرب. ويجعل فهرس **HNSW** البحث سريعاً حتى مع آلاف الأجزاء.

**البث المباشر (SSE):** نوع الاستجابة `text/event-stream`، وتتضمن ثلاثة أنواع من الأحداث:

| الحدث | محتواه | ما تفعله الواجهة |
|---|---|---|
| `delta` | مقطع من النص | تضيفه إلى الإجابة الجاري عرضها |
| `done` | الرسالة كاملة، والمراجع، والعنوان، والرسائل المتبقية | تعرض شارات الصفحات وتحدّث العدّاد |
| `error` | رسالة خطأ | تعرض الخطأ وزر "إعادة المحاولة" |

وتستقبل الواجهة هذه الأحداث في [use-chat-stream.ts](../resources/js/hooks/use-chat-stream.ts).

---

## 4. الملخصات والاختبارات

| | الملخص | الاختبار |
|---|---|---|
| **الصنف** | [SummaryGenerator](../app/Services/Ai/SummaryGenerator.php) | [QuizGenerator](../app/Services/Ai/QuizGenerator.php) |
| **النموذج** | `GEMINI_SUMMARY_MODEL` | `GEMINI_QUIZ_MODEL` |
| **المخرجات** | Markdown | JSON بصيغة محددة |
| **إعادة الاستخدام** | يُحفظ، ولا يُولَّد من جديد إلا بطلب صريح (`force`) | يُولَّد كل اختبار جديد من البداية |
| **عند ورود رد غير صالح** | | إذا تعذّرت قراءة JSON، يُعاد الطلب مرة واحدة |

**أنواع الأسئلة:** اختيار من متعدد `mcq` (أربعة خيارات)، وصواب وخطأ `true_false`، ومقالي `essay`، أو مزيج منها `mixed`. ويقيّم الذكاء الاصطناعي الإجابات المقالية بمقارنتها بالإجابة النموذجية، وذلك في [QuizAttemptController](../app/Http/Controllers/QuizAttemptController.php).

ولا تُرسل صفحة حل الاختبار الإجابة الصحيحة ولا الشرح إلى المتصفح، كي لا يمكن الاطلاع عليهما من أدوات المطوّر.

---

## 5. قاعدة البيانات (Database)

```mermaid
erDiagram
    users ||--o{ courses : "يملك"
    users ||--o{ documents : "يرفع"
    courses ||--o{ documents : "يضم"
    documents ||--o{ document_chunks : "يُقسَّم إلى"
    documents ||--o{ summaries : "له"
    courses ||--o{ conversations : "يضم"
    conversations }o--o{ documents : "تبحث في (conversation_document)"
    conversations ||--o{ messages : "تضم"
    documents ||--o{ quizzes : "يُولَّد منه"
    quizzes ||--o{ quiz_questions : "يضم"
    quizzes ||--o{ quiz_attempts : "محاولات"
    users ||--o{ ai_usage_logs : "استهلاك"
```

| الجدول | ما يخزّنه | أهم الحقول |
|---|---|---|
| `users` | المستخدمون | `role` (student / admin)، `is_active`، `daily_message_limit` |
| `courses` | المقررات | `name`، `description`، `color` |
| `documents` | ملفات PDF | `storage_path`، `page_count`، `status`، `progress`، `error_message` |
| `document_chunks` | أجزاء الملفات | `page_number`، `content`، `token_count`، **`embedding vector(1024)`** |
| `summaries` | الملخصات | `length` (short / detailed)، `content` |
| `conversations` | المحادثات | `title` |
| `conversation_document` | الملفات التي تبحث فيها كل محادثة | `conversation_id`، `document_id` |
| `messages` | رسائل المحادثة | `role` (user / assistant)، `content`، **`sources`** (JSON: الملف والصفحة)، عدد الوحدات النصية |
| `quizzes` | الاختبارات | `difficulty`، `question_count` |
| `quiz_questions` | الأسئلة | `type`، `options` (JSON)، `correct_index`، `explanation`، `page_number` |
| `quiz_attempts` | محاولات الحل | `answers` (JSON)، `score`، `total`، `submitted_at` (القيمة الفارغة تعني مسودة) |
| `ai_usage_logs` | كل استدعاء للذكاء الاصطناعي | `type` (chat / summary / quiz / embedding)، `model`، عدد الوحدات النصية، `cost_usd` |

**ملاحظات:**

- جميع العلاقات من نوع `cascadeOnDelete`: فعند حذف ملف تُحذف معه أجزاؤه وملخصاته واختباراته.
- يفعّل أول ملف ترحيل (Migration) إضافة pgvector: `CREATE EXTENSION IF NOT EXISTS vector`.
- يوجد فهرس على `(user_id, created_at)` في الجدول `ai_usage_logs` لتسريع حساب الحد اليومي.
- في بيئة الاختبارات (SQLite) يُخزَّن العمود `embedding` نصاً، ويُحسب التشابه في PHP بدلاً من pgvector.

---

## 6. المسارات (Routes)

جميعها في [routes/web.php](../routes/web.php)، وتتطلب تسجيل الدخول وتأكيد البريد وحساباً مفعّلاً.

### الطالب

| الطريقة | المسار | الوظيفة |
|---|---|---|
| GET | `/dashboard` | لوحة الطالب |
| GET، POST، PUT، DELETE | `/courses` ... | إدارة المقررات |
| POST | `/courses/{course}/documents` | رفع ملف |
| GET | `/documents/{document}` | صفحة الملف (العارض والملخص) |
| GET | `/documents/{document}/file` | الملف نفسه (بعد التحقق من الصلاحية) |
| GET | `/documents/{document}/status` | حالة المعالجة (استعلام دوري) |
| PUT، DELETE | `/documents/{document}` | إعادة التسمية أو الحذف |
| POST | `/documents/{document}/summaries` | توليد ملخص |
| POST | `/courses/{course}/conversations` | محادثة جديدة |
| GET، PUT، DELETE | `/conversations/{conversation}` | عرض محادثة أو إعادة تسميتها أو حذفها |
| POST | `/conversations/{conversation}/messages` | **إرسال سؤال (يُرجع بثاً SSE)** |
| POST | `/documents/{document}/quizzes` | اختبار من ملف |
| GET، POST | `/quizzes` | صفحة الاختبارات، واختبار من مقرر كامل |
| GET | `/quizzes/{quiz}` | حل الاختبار |
| POST | `/quizzes/{quiz}/attempts` | حفظ مسودة أو تسليم |
| GET | `/attempts/{attempt}` | النتيجة |

### المشرف (البادئة `/admin`)

| الطريقة | المسار | الوظيفة |
|---|---|---|
| GET | `/admin` | الإحصاءات والاستهلاك |
| GET | `/admin/users` | المستخدمون |
| PATCH | `/admin/users/{user}` | التفعيل أو الإيقاف أو تعديل الحد |
| GET | `/admin/documents/failed` | الملفات التي تعذّرت معالجتها |
| POST | `/admin/documents/{document}/retry` | إعادة المعالجة |

---

## 7. طبقة الذكاء الاصطناعي (LlmClient)

لا تعرف المتحكمات ولا الخدمات أي مزوّد ذكاء اصطناعي يُستخدم؛ فهي تتعامل مع الواجهة البرمجية [LlmClient](../app/Services/Ai/LlmClient.php) فقط:

```php
interface LlmClient
{
    public function resolveModel(string $purpose = 'chat'): string;
    public function streamMessage(string $systemPrompt, array $messages, callable $onDelta, ?string $model = null): array;
    public function complete(string $systemPrompt, array $messages, ?string $model = null, ?int $maxTokens = null): array;
}
```

والموضع الوحيد الذي يحدد المزوّد هو [AppServiceProvider](../app/Providers/AppServiceProvider.php)، وفق قيمة `AI_PROVIDER`.

**لإضافة مزوّد جديد (مثل OpenAI):**

1. أنشئ الصنف `app/Services/Ai/OpenAiClient.php` بحيث يطبّق الواجهة `LlmClient`.
2. أضف إعداداته في `config/ai.php`.
3. أضف سطراً في تعبير `match` داخل `AppServiceProvider`: `'openai' => $app->make(OpenAiClient::class)`.
4. اضبط `AI_PROVIDER=openai` في ملف `.env`.

ولا يتغير أي سطر في المتحكمات. وبهذه الطريقة انتقل المشروع من Claude إلى Gemini.

---

## 8. الإعدادات (config/ai.php)

| المفتاح | القيمة | المعنى |
|---|---|---|
| `rag.chunk_tokens` | 800 | حجم الجزء |
| `rag.chunk_overlap_tokens` | 100 | مقدار التداخل بين الأجزاء |
| `rag.top_k` | 6 | عدد الأجزاء المرسلة مع كل سؤال |
| `rag.history_messages` | 10 | عدد الرسائل السابقة المرسلة |
| `voyage.dimensions` | 1024 | طول المتجه (يجب أن يطابق العمود في قاعدة البيانات) |
| `voyage.batch_size` | 128 | عدد الأجزاء في كل طلب إلى Voyage |
| `limits.max_document_size_mb` | 20 | الحد الأقصى لحجم الملف |
| `limits.max_document_pages` | 300 | الحد الأقصى لعدد الصفحات |
| `storage.disk` | `supabase` أو `local` | يُحدَّد تلقائياً بحسب وجود `SUPABASE_S3_ENDPOINT` |

---

## 9. الصلاحيات والحدود

- **السياسات (Policies)** في [app/Policies](../app/Policies): لا يصل الطالب إلا إلى مقرراته وملفاته ومحادثاته واختباراته. وتتحقق الاختبارات الآلية من ذلك بمحاولات وصول من طالب آخر.
- **`EnsureUserIsActive`**: يمنع الحساب الذي أوقفه المشرف من استخدام التطبيق.
- **`can:admin`**: يقصر صفحات الإدارة على المشرف.
- **[UsageLimiter](../app/Services/Usage/UsageLimiter.php)**: يحسب استهلاك اليوم من الجدول `ai_usage_logs`، ويرفض الطلب عند تجاوز الحد (تُرجع المحادثة الرمز HTTP 429).

---

## 10. قرارات التصميم (Design Decisions)

| القرار | المسوّغ | الثمن المقبول |
|---|---|---|
| **Laravel** | يوفّر كل ما يلزم جاهزاً (المصادقة، والمهام الخلفية، والسياسات، وملفات الترحيل) | مكتبات الذكاء الاصطناعي في PHP أقل منها في Python، فكُتبت آلية RAG يدوياً |
| **Inertia بدلاً من SPA وواجهة API منفصلة** | مشروع واحد ونشر واحد، دون الحاجة إلى CORS أو رموز وصول | لا توجد واجهة API عامة؛ ويتطلب تطبيق الجوال إضافة Laravel Sanctum |
| **pgvector بدلاً من قاعدة متجهات مخصصة** | قاعدة بيانات واحدة: الصلاحيات شرط `WHERE` عادي، والحذف متسلسل `cascade` | القواعد المخصصة (Pinecone، Qdrant) أقوى مع ملايين المتجهات، وهو حجم لا يحتاجه المشروع |
| **الواجهة `LlmClient`** | تغيير المزوّد من ملف واحد | طبقة كود إضافية |
| **Gemini (الخطة المجانية)** | بلا تكلفة | حدود على عدد الطلبات، ويحق لـGoogle استخدام بيانات الخطة المجانية لتحسين خدماتها |
| **Voyage AI للمتجهات** | جودة عالية ودعم جيد للعربية | مزوّد ومفتاح إضافيان، وتغييره لاحقاً يتطلب إعادة معالجة جميع الملفات |
| **`smalot/pdfparser`** | مكتبة PHP خالصة لا تتطلب تثبيت برامج على الخادم | أضعف من `pdftotext` في التنسيقات المعقدة والنص العربي، ولا تقرأ الصور. وهي معزولة في `PdfTextExtractor` ليسهل استبدالها |
| **المهام الخلفية على قاعدة البيانات** | لا تتطلب Redis | أبطأ من Redis، وهو فرق لا يظهر بهذا الحجم، والتحويل سطر واحد في `.env` |
| **SSE بدلاً من WebSockets** | الاتصال في اتجاه واحد (من الخادم)، وSSE أبسط ولا يتطلب خادماً إضافياً | يحجز عملية PHP طوال مدة الإجابة |
| **تعطيل Data API وتفعيل RLS** | لا يتصل المتصفح بقاعدة البيانات، فالمنفذ مغلق | تُطبَّق الصلاحيات في سياسات Laravel لا في قاعدة البيانات |
