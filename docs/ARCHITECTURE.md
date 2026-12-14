# 🏛️ البنية المعمارية (Architecture)

الملف هذا يشرح كيف التطبيق مبني من جوا: الأجزاء وكيف تتكلم مع بعض، شن يصير لما يترفع ملف ولما الطالب يسأل، جداول قاعدة البيانات، وليش اخترنا كل تقنية.

> **English:** How the app is built: components, the PDF ingestion and question-answering (RAG) flows, the database schema, routes, AI provider abstraction, and design decisions with their trade-offs.

**المحتوى:**

1. [الصورة الكاملة](#1-الصورة-الكاملة-overview)
2. [معالجة الملف](#2-معالجة-الملف-ingestion)
3. [الإجابة على سؤال (RAG)](#3-الإجابة-على-سؤال-rag)
4. [الملخصات والامتحانات](#4-الملخصات-والامتحانات)
5. [قاعدة البيانات](#5-قاعدة-البيانات-database)
6. [المسارات](#6-المسارات-routes)
7. [طبقة الذكاء الاصطناعي](#7-طبقة-الذكاء-الاصطناعي-llmclient)
8. [الإعدادات](#8-الإعدادات-configaiphp)
9. [الصلاحيات والحدود](#9-الصلاحيات-والحدود)
10. [قرارات التصميم](#10-قرارات-التصميم-design-decisions)

---

## 1. الصورة الكاملة (Overview)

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

| الجزء | دوره |
|---|---|
| **المتصفح** | واجهة React. ما يكلم إلا Laravel، وما عندهش أي مفتاح. |
| **Controllers** | يستقبلوا الطلبات، يتحققوا من الصلاحية (Policies)، ويرجعوا صفحة Inertia أو Stream. |
| **Services** | كل المنطق الحقيقي: قراءة PDF، التقطيع، البحث، بناء الرسالة، الاتصال بالذكاء الاصطناعي. |
| **Queue Jobs** | الشغل الثقيل في الخلفية، باش المستخدم ما يستناش. |
| **Supabase Postgres** | الجداول، والمتجهات في عمود `vector` مع pgvector. |
| **Supabase Storage** | ملفات PDF الأصلية في bucket خاص. |
| **Gemini** | يكتب الإجابات والملخصات والامتحانات. |
| **Voyage AI** | يحول النص لمتجهات (أرقام تمثل المعنى). |

---

## 2. معالجة الملف (Ingestion)

لما الطالب يرفع ملف، الرد يرجعله فوراً، والمعالجة تصير في الخلفية.

```mermaid
sequenceDiagram
    actor T as الطالب
    participant C as DocumentController
    participant S as Supabase Storage
    participant J as ProcessDocumentJob
    participant V as Voyage AI
    participant DB as Postgres

    T->>C: رفع PDF
    C->>C: تحقق (PDF، أقل من 20 MB، عدد الملفات)
    C->>S: حفظ الملف
    C->>DB: document (status = pending)
    C->>J: dispatch
    C-->>T: رد فوري ("في الانتظار")
    J->>S: تحميل الملف
    J->>J: PdfTextExtractor: نص كل صفحة
    J->>J: TextChunker: أجزاء ~800 توكن
    J->>V: الأجزاء (دفعات 128)
    V-->>J: متجه 1024 رقم لكل جزء
    J->>DB: document_chunks + status = ready
    T->>C: polling على الحالة
    C-->>T: "جاهز"
```

**التفاصيل:**

| الخطوة | الكلاس | ملاحظات |
|---|---|---|
| استخراج النص | [PdfTextExtractor](../app/Services/Pdf/PdfTextExtractor.php) | `smalot/pdfparser`، صفحة صفحة باش نعرفوا رقم الصفحة لكل جزء |
| التقطيع | [TextChunker](../app/Services/Rag/TextChunker.php) | حوالي 800 توكن مع تداخل 100 توكن، باش الفكرة اللي على حدود جزأين ما تضيعش |
| المتجهات | [VoyageClient](../app/Services/Ai/VoyageClient.php) | `input_type = document` للأجزاء، و`query` للأسئلة |
| التنسيق كامل | [ProcessDocumentJob](../app/Jobs/ProcessDocumentJob.php) | يحدّث `progress` من 10 لين 100 |

**حالات الملف (`documents.status`):**

```mermaid
stateDiagram-v2
    [*] --> pending: رفع
    pending --> processing: الـJob بدا
    processing --> ready: نجحت المعالجة
    processing --> failed: ممسوح ضوئياً، أو أكثر من 300 صفحة، أو فشل 3 مرات
    failed --> pending: الأدمن ضغط "إعادة المعالجة"
```

لو خدمة خارجية فشلت، الـJob يعاود **3 مرات** بعد 10 ثم 30 ثم 60 ثانية. أما الملف الممسوح ضوئياً أو الطويل جداً فيفشل **نهائياً** من أول مرة، لأن إعادة المحاولة ما تغيرش شي.

---

## 3. الإجابة على سؤال (RAG)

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
    M->>U: باقي رسائل اليوم؟
    M->>R: retrieve(السؤال، ملفات المحادثة)
    R->>V: متجه السؤال
    R->>DB: أقرب 6 أجزاء (cosine)
    DB-->>R: الأجزاء + أرقام الصفحات
    M->>P: التعليمات + الأجزاء + آخر 10 رسائل + السؤال
    M->>G: streamMessage
    loop كل قطعة من الإجابة
        G-->>M: نص
        M-->>T: event: delta
    end
    M->>DB: حفظ الرسالة والمراجع والتوكنات
    M-->>T: event: done (المراجع، الرسائل المتبقية)
```

| الحرف | الخطوة | فين في الكود |
|---|---|---|
| **R** (Retrieval) | نلقوا أقرب 6 أجزاء للسؤال من ملفات المحادثة بس | [Retriever](../app/Services/Rag/Retriever.php) |
| **A** (Augmented) | نحطوا الأجزاء مع أرقام صفحاتها في الرسالة | [PromptBuilder](../app/Services/Rag/PromptBuilder.php) |
| **G** (Generation) | Gemini يكتب الإجابة منهم بس | [GeminiClient](../app/Services/Ai/GeminiClient.php) |

**استعلام البحث** (في `Retriever`):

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

`<=>` هي **المسافة بين المتجهين** (cosine distance): كل ما كانت أصغر، المعنى أقرب. وفهرس **HNSW** يخلي البحث سريع حتى مع آلاف الأجزاء.

**الـStreaming (SSE):** الرد نوعه `text/event-stream`، وفيه 3 أنواع أحداث:

| الحدث | يحمل | الواجهة تدير |
|---|---|---|
| `delta` | قطعة من النص | تزيدها على الإجابة اللي تنكتب |
| `done` | الرسالة كاملة، المراجع، العنوان، الرسائل المتبقية | تعرض شارات الصفحات وتحدّث العداد |
| `error` | رسالة خطأ | تعرض الخطأ وزر "إعادة المحاولة" |

الواجهة تستقبلهم في [use-chat-stream.ts](../resources/js/hooks/use-chat-stream.ts).

---

## 4. الملخصات والامتحانات

| | الملخص | الامتحان |
|---|---|---|
| **الكلاس** | [SummaryGenerator](../app/Services/Ai/SummaryGenerator.php) | [QuizGenerator](../app/Services/Ai/QuizGenerator.php) |
| **الموديل** | `GEMINI_SUMMARY_MODEL` | `GEMINI_QUIZ_MODEL` |
| **الناتج** | Markdown | JSON بشكل محدد |
| **إعادة الاستعمال** | يتحفظ، وما يتولدش من جديد إلا بطلب صريح (`force`) | كل امتحان جديد يتولد من جديد |
| **لو الرد غلط** | | لو الـJSON ما يتقراش، يعاود الطلب مرة وحدة |

**أنواع الأسئلة:** `mcq` (4 اختيارات)، `true_false`، `essay` (مقالي)، أو `mixed`. المقالي يصححه الذكاء الاصطناعي بمقارنة إجابة الطالب بالإجابة النموذجية، في [QuizAttemptController](../app/Http/Controllers/QuizAttemptController.php).

وصفحة حل الامتحان **ما تبعتش** الإجابة الصحيحة ولا الشرح للمتصفح، باش ما حد يلقاهم من أدوات المطور.

---

## 5. قاعدة البيانات (Database)

```mermaid
erDiagram
    users ||--o{ courses : "يملك"
    users ||--o{ documents : "يرفع"
    courses ||--o{ documents : "فيه"
    documents ||--o{ document_chunks : "يتقطع لـ"
    documents ||--o{ summaries : "ليه"
    courses ||--o{ conversations : "فيه"
    conversations }o--o{ documents : "تبحث في (conversation_document)"
    conversations ||--o{ messages : "فيها"
    documents ||--o{ quizzes : "منه"
    quizzes ||--o{ quiz_questions : "فيه"
    quizzes ||--o{ quiz_attempts : "محاولات"
    users ||--o{ ai_usage_logs : "استهلاك"
```

| الجدول | شن يخزن | أهم الحقول |
|---|---|---|
| `users` | المستخدمين | `role` (student / admin)، `is_active`، `daily_message_limit` |
| `courses` | المقررات | `name`، `description`، `color` |
| `documents` | ملفات PDF | `storage_path`، `page_count`، `status`، `progress`، `error_message` |
| `document_chunks` | أجزاء الملفات | `page_number`، `content`، `token_count`، **`embedding vector(1024)`** |
| `summaries` | الملخصات | `length` (short / detailed)، `content` |
| `conversations` | المحادثات | `title` |
| `conversation_document` | الملفات اللي تبحث فيها كل محادثة | `conversation_id`، `document_id` |
| `messages` | رسائل الدردشة | `role` (user / assistant)، `content`، **`sources`** (JSON: الملف والصفحة)، التوكنات |
| `quizzes` | الامتحانات | `difficulty`، `question_count` |
| `quiz_questions` | الأسئلة | `type`، `options` (JSON)، `correct_index`، `explanation`، `page_number` |
| `quiz_attempts` | محاولات الحل | `answers` (JSON)، `score`، `total`، `submitted_at` (فاضي = مسودة) |
| `ai_usage_logs` | كل استدعاء للذكاء الاصطناعي | `type` (chat / summary / quiz / embedding)، `model`، التوكنات، `cost_usd` |

**ملاحظات:**

- كل العلاقات `cascadeOnDelete`: لو انمسح ملف، تنمسح أجزاؤه وملخصاته وامتحاناته معاه.
- أول migration تفعّل pgvector: `CREATE EXTENSION IF NOT EXISTS vector`.
- فهرس `(user_id, created_at)` على `ai_usage_logs` باش حساب الحد اليومي يكون سريع.
- في الاختبارات (SQLite) العمود `embedding` يتخزن كنص، والبحث يتحسب في PHP بدل pgvector.

---

## 6. المسارات (Routes)

كلها في [routes/web.php](../routes/web.php)، وتحتاج تسجيل دخول وبريد مؤكد وحساب مفعّل.

### الطالب

| Method | المسار | شن يدير |
|---|---|---|
| GET | `/dashboard` | لوحة الطالب |
| GET، POST، PUT، DELETE | `/courses` ... | إدارة المقررات |
| POST | `/courses/{course}/documents` | رفع ملف |
| GET | `/documents/{document}` | صفحة الملف (العارض والملخص) |
| GET | `/documents/{document}/file` | الملف نفسه (بعد التحقق من الصلاحية) |
| GET | `/documents/{document}/status` | حالة المعالجة (polling) |
| PUT، DELETE | `/documents/{document}` | إعادة تسمية أو حذف |
| POST | `/documents/{document}/summaries` | توليد ملخص |
| POST | `/courses/{course}/conversations` | محادثة جديدة |
| GET، PUT، DELETE | `/conversations/{conversation}` | عرض أو تسمية أو حذف محادثة |
| POST | `/conversations/{conversation}/messages` | **إرسال سؤال (يرجع SSE)** |
| POST | `/documents/{document}/quizzes` | امتحان من ملف |
| GET، POST | `/quizzes` | صفحة الامتحانات، وامتحان من مقرر كامل |
| GET | `/quizzes/{quiz}` | حل الامتحان |
| POST | `/quizzes/{quiz}/attempts` | حفظ مسودة أو تسليم |
| GET | `/attempts/{attempt}` | النتيجة |

### الأدمن (بادئة `/admin`)

| Method | المسار | شن يدير |
|---|---|---|
| GET | `/admin` | الإحصائيات والاستهلاك |
| GET | `/admin/users` | المستخدمين |
| PATCH | `/admin/users/{user}` | تفعيل، تعطيل، تعديل الحد |
| GET | `/admin/documents/failed` | الملفات اللي فشلت |
| POST | `/admin/documents/{document}/retry` | إعادة المعالجة |

---

## 7. طبقة الذكاء الاصطناعي (LlmClient)

الـControllers والـServices ما يعرفوش أي مزود ذكاء اصطناعي نستعملوا. يطلبوا الواجهة [LlmClient](../app/Services/Ai/LlmClient.php) بس:

```php
interface LlmClient
{
    public function resolveModel(string $purpose = 'chat'): string;
    public function streamMessage(string $systemPrompt, array $messages, callable $onDelta, ?string $model = null): array;
    public function complete(string $systemPrompt, array $messages, ?string $model = null, ?int $maxTokens = null): array;
}
```

والمكان الوحيد اللي يحدد المزود هو [AppServiceProvider](../app/Providers/AppServiceProvider.php)، حسب `AI_PROVIDER`.

**باش تزيد مزود جديد (مثلاً OpenAI):**

1. اصنع `app/Services/Ai/OpenAiClient.php` يطبّق `LlmClient`.
2. زيد إعداداته في `config/ai.php`.
3. زيد سطر في الـ`match` في `AppServiceProvider`: `'openai' => $app->make(OpenAiClient::class)`.
4. حط `AI_PROVIDER=openai` في `.env`.

ولا سطر في الـControllers يتبدل. المشروع بدا بـClaude وتحوّل لـGemini بالطريقة هذي.

---

## 8. الإعدادات (config/ai.php)

| المفتاح | القيمة | المعنى |
|---|---|---|
| `rag.chunk_tokens` | 800 | حجم الجزء |
| `rag.chunk_overlap_tokens` | 100 | التداخل بين الأجزاء |
| `rag.top_k` | 6 | عدد الأجزاء اللي تتبعت مع كل سؤال |
| `rag.history_messages` | 10 | عدد الرسائل السابقة اللي تتبعت |
| `voyage.dimensions` | 1024 | حجم المتجه (لازم يساوي العمود في القاعدة) |
| `voyage.batch_size` | 128 | عدد الأجزاء في كل طلب لـVoyage |
| `limits.max_document_size_mb` | 20 | أقصى حجم للملف |
| `limits.max_document_pages` | 300 | أقصى عدد صفحات |
| `storage.disk` | `supabase` أو `local` | يتحدد بروحه حسب وجود `SUPABASE_S3_ENDPOINT` |

---

## 9. الصلاحيات والحدود

- **Policies** في [app/Policies](../app/Policies): الطالب يوصل لمقرراته وملفاته ومحادثاته وامتحاناته بس. والاختبارات تتأكد من هذا بمحاولات وصول من طالب ثاني.
- **`EnsureUserIsActive`**: الحساب اللي عطّله الأدمن ما يقدرش يستعمل التطبيق.
- **`can:admin`**: صفحات الإدارة للأدمن بس.
- **[UsageLimiter](../app/Services/Usage/UsageLimiter.php)**: يحسب استهلاك اليوم من `ai_usage_logs` ويمنع الطلب لو تعدى الحد (الدردشة ترجع HTTP 429).

---

## 10. قرارات التصميم (Design Decisions)

| القرار | ليش | التمن اللي قبلناه |
|---|---|---|
| **Laravel** | كل شي جاهز (Auth، Queues، Policies، Migrations) | مكتبات الذكاء الاصطناعي في PHP أقل من Python، فكتبنا الـRAG بأيدينا |
| **Inertia بدل SPA و API منفصلين** | مشروع واحد ونشر واحد، بدون CORS ولا توكنات | ما فيش API عام؛ تطبيق موبايل يحتاج Laravel Sanctum |
| **pgvector بدل قاعدة متجهات مخصصة** | قاعدة وحدة: الصلاحيات `WHERE` عادي، والحذف `cascade` | القواعد المخصصة (Pinecone، Qdrant) أقوى على ملايين المتجهات، واحنا ما نحتاجوهاش |
| **`LlmClient` interface** | تبديل المزود في ملف واحد | طبقة كود زيادة |
| **Gemini (الخطة المجانية)** | بدون تكلفة | حدود طلبات، وGoogle تقدر تستعمل بيانات الخطة المجانية لتحسين خدماتها |
| **Voyage AI للمتجهات** | جودة عالية ويدعم العربي | مزود ومفتاح إضافي، وتبديله بعدين يحتاج إعادة معالجة كل الملفات |
| **`smalot/pdfparser`** | PHP خالص، ما يحتاجش تثبيت برامج على السيرفر | أضعف من `pdftotext` في التنسيقات المعقدة والعربي، وما يقراش الصور. معزول في `PdfTextExtractor` باش يتبدل بسهولة |
| **Queue على قاعدة البيانات** | ما يحتاجش Redis | أبطأ من Redis، وهذا ما يبانش على حجمنا. التحويل سطر في `.env` |
| **SSE بدل WebSockets** | الاتجاه واحد (السيرفر يبعث)، وSSE أبسط وما يحتاجش سيرفر إضافي | يحجز عملية PHP طول وقت الإجابة |
| **Data API طافية وRLS مفعّل** | المتصفح ما يكلمش القاعدة، فالباب مسكّر | الصلاحيات في Laravel Policies موش في القاعدة |
