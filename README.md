# AISmartPlan — AI Study Assistant

Upload your course PDFs, then **chat with them**, get **summaries**, and take **auto-generated quizzes**. Every answer cites the exact page it came from, and clicking the citation opens the PDF on that page.

Built with **Laravel 12**, **React + Inertia**, **Supabase (PostgreSQL + pgvector)**, and **Google Gemini**, using **RAG** (Retrieval-Augmented Generation).

> **بالعربي:** تطبيق ويب يرفع فيه الطالب ملازم PDF، ويدردش معاها، ويطلع ملخصات وامتحانات تلقائية. كل إجابة فيها رقم الصفحة اللي جت منها. الشرح الكامل بالعربي [في آخر الصفحة](#بالعربي).

---

## Features

| Feature | What it does |
|---|---|
| **Courses** | Organize PDFs and conversations per subject, each with its own color. |
| **PDF processing** | Uploads go to private Supabase Storage. A background job extracts text page by page, splits it into overlapping chunks (~800 tokens), and stores an embedding for each chunk. Scanned PDFs with no text are detected and marked as failed with a clear reason. |
| **Chat with your files (RAG)** | Ask about one file or a whole course. The answer streams word by word, uses only the file's content, and says so when the answer isn't in the file. |
| **Page citations** | Every answer lists the pages it used. Click one to open the built-in PDF viewer on that page. |
| **Summaries** | Short or detailed Markdown summaries, saved and reused instead of regenerated. |
| **Quizzes** | Multiple choice, true/false, essay, or mixed; 5–30 questions; easy, medium, or hard; from one file or a whole course. Instant grading with explanations and page numbers. Essay answers are graded by the AI. Draft answers are saved while you work. |
| **Student dashboard** | Your files, recent chats, a chart of quiz scores over time, and today's remaining usage. |
| **Admin panel** | Users (activate, deactivate, set limits), failed documents with one-click retry, and monthly AI usage. |
| **Usage limits** | Per-student daily limits on messages, quizzes, and summaries, plus a cap on stored documents. |
| **Arabic and English** | Answers in the language of the question. |

---

## How it works

```mermaid
flowchart TB
    B["Browser<br/>React + Inertia + TypeScript"] -->|"pages + streamed answers (SSE)"| C

    subgraph L["Laravel 12"]
        C["Controllers + Policies"] --> S["Services<br/>Retriever · PromptBuilder · LlmClient"]
        J["Queue Jobs<br/>ProcessDocument · Summary · Quiz"] --> S
        C -->|dispatch| J
    end

    L --> PG[("Supabase Postgres<br/>tables + pgvector")]
    L --> ST[("Supabase Storage<br/>private PDF bucket")]
    L --> G["Google Gemini<br/>chat · summary · quiz"]
    L --> V["Voyage AI<br/>embeddings"]
```

The browser only ever talks to Laravel. Laravel is the only part that holds API keys and talks to the database and AI services.

### 1. When a PDF is uploaded (background job)

1. The file is saved to a private Supabase Storage bucket and the request returns immediately.
2. `ProcessDocumentJob` extracts the text of each page (`smalot/pdfparser`).
3. `TextChunker` splits it into ~800-token chunks with 100 tokens of overlap, keeping each chunk's page number.
4. `VoyageClient` turns each chunk into a 1024-number vector (an *embedding*) that represents its meaning.
5. Chunks and vectors are stored in `document_chunks`, and the document becomes **ready**.

The job retries up to 3 times (after 10, 30, and 60 seconds) if an external service fails.

### 2. When a student asks a question (RAG)

1. **Retrieve:** the question is turned into a vector, and pgvector finds the 6 closest chunks from the selected files (only the student's own files).
2. **Augment:** `PromptBuilder` combines the instructions, those chunks with their page numbers, and the last 10 messages.
3. **Generate:** Gemini writes the answer, which streams to the browser through Server-Sent Events as it is written.
4. The answer, its sources, and the token usage are saved.

---

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Laravel 12, PHP 8.2+, Queue Jobs, Policies |
| Frontend | React 19, Inertia.js 2, TypeScript, Tailwind CSS 4, shadcn/ui, Recharts, react-pdf, react-markdown |
| Database | Supabase PostgreSQL with `pgvector` (HNSW index) |
| File storage | Supabase Storage through its S3-compatible API (private bucket) |
| AI | Google Gemini API (free tier), behind an `LlmClient` interface |
| Embeddings | Voyage AI (`voyage-3.5`, 1024 dimensions) |
| Testing and quality | Pest, Laravel Pint, ESLint, GitHub Actions |

---

## Design decisions

| Decision | Why | Trade-off accepted |
|---|---|---|
| **Inertia instead of a separate SPA + API** | One app, one deploy, no CORS or token handling. | No public API yet; a mobile app would need one (Laravel Sanctum). |
| **pgvector instead of a dedicated vector DB** | One database: vectors live next to the data, so access checks are a normal `WHERE`, and deleting a document deletes its chunks (`cascade`). | Dedicated vector databases scale further, which this project doesn't need. |
| **AI behind an `LlmClient` interface** | Controllers don't know which provider is used. Switching from Claude to Gemini meant adding one class and changing one binding. | One extra layer of code. |
| **Gemini free tier** | No cost for a personal project. | Rate limits, and Google may use free-tier data to improve its products. |
| **Background jobs for PDF processing** | Processing a large file takes about a minute, longer than a web request should wait. | A queue worker must always be running. |
| **Supabase Data API turned off, RLS on** | The browser never queries the database directly, so that door stays closed. Laravel connects as the table owner and is unaffected. | Access rules live in Laravel Policies instead of the database. |

---

## Project structure

```text
app/
├── Http/Controllers/        Pages and actions (Admin/ for the admin panel)
├── Jobs/                    ProcessDocumentJob, GenerateSummaryJob, GenerateQuizJob
├── Models/                  User, Course, Document, DocumentChunk, Conversation, Message, Quiz, ...
├── Policies/                Students can only reach their own courses, files, chats, and quizzes
└── Services/
    ├── Ai/                  LlmClient (interface), GeminiClient, VoyageClient, QuizGenerator, SummaryGenerator
    ├── Pdf/                 PdfTextExtractor
    ├── Rag/                 TextChunker, Retriever, PromptBuilder
    └── Usage/               UsageLimiter (daily limits and usage log)
config/ai.php                AI provider, models, limits, and RAG settings
resources/js/
├── pages/                   Dashboard, Courses, Documents, Chat, Quizzes, Admin
├── components/              Chat messages, source badges, PDF viewer, upload, quiz cards, score chart
└── hooks/                   use-chat-stream (SSE), use-document-status (polling)
```

---

## Running it locally

### Requirements

- PHP 8.2 or newer, Composer
- Node.js 20 or newer
- A free [Supabase](https://supabase.com) project
- A [Google AI Studio](https://aistudio.google.com) API key (Gemini)
- A [Voyage AI](https://www.voyageai.com) API key

### Supabase setup

1. Create a project. Under **Data access**, turn off the Data API and turn on RLS for new tables.
2. **Database:** copy the connection string from **Connect**. Use the **Session pooler** (port 5432) or the direct connection, not the Transaction pooler, because Laravel needs prepared statements.
3. **Storage:** create a **private** bucket named `documents`, then under **Storage → Settings → S3 Connection** copy the endpoint and region and create an access key.

### Install and run

```bash
composer install
npm install

cp .env.example .env
php artisan key:generate
# Fill in the variables listed below in .env

php artisan migrate                       # also enables the pgvector extension
php artisan db:seed --class=DemoSeeder    # optional demo data

composer run dev                          # web server + queue worker + logs + Vite
```

Then open <http://localhost:8000>.

`composer run dev` also starts the queue worker. Without it, uploaded files stay in "pending" forever.

### Environment variables

| Variable | What to put |
|---|---|
| `DB_CONNECTION` | `pgsql` |
| `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | From the Supabase Session pooler connection string |
| `DB_SSLMODE` | `require` |
| `SUPABASE_S3_ENDPOINT`, `SUPABASE_S3_REGION` | From Storage → Settings → S3 Connection |
| `SUPABASE_S3_KEY`, `SUPABASE_S3_SECRET` | The S3 access key you created |
| `SUPABASE_S3_BUCKET` | `documents` |
| `AI_PROVIDER` | `gemini` |
| `GEMINI_API_KEY` | From Google AI Studio |
| `GEMINI_CHAT_MODEL`, `GEMINI_SUMMARY_MODEL`, `GEMINI_QUIZ_MODEL` | The Gemini model for each task |
| `VOYAGE_API_KEY` | From Voyage AI |
| `DAILY_MESSAGE_LIMIT`, `DAILY_QUIZ_LIMIT`, `DAILY_SUMMARY_LIMIT`, `MAX_DOCUMENTS_PER_USER` | Usage limits (defaults: 50, 5, 5, 30) |

If the `SUPABASE_S3_*` values are empty, uploaded files are stored on the local disk instead.

Never commit `.env`. It is already listed in `.gitignore`.

### Demo accounts (after `DemoSeeder`)

| Role | Email | Password |
|---|---|---|
| Student | `demo@aismartplan.test` | `password` |
| Admin | `admin@aismartplan.test` | `password` |

---

## Tests

```bash
php artisan test          # Pest
./vendor/bin/pint --test  # PHP code style
npm run lint              # ESLint (also fixes what it can)
```

Tests run on SQLite in memory with fake AI responses, so they need no Supabase project and no API keys. They cover uploading and processing files, streamed RAG answers with page citations, summaries and quizzes, daily limits, the admin panel, and checks that a student can never reach another student's data.

GitHub Actions runs the tests, Pint, and ESLint on pushes to `main`.

---

## Roadmap

- [ ] Telegram bot that answers questions from your files, reusing the same services
- [ ] OCR for scanned PDFs
- [ ] Public API (Laravel Sanctum) for a mobile app

---

## بالعربي

**AISmartPlan** مساعد مذاكرة ذكي. الطالب يرفع ملازم المقررات بصيغة PDF، والتطبيق:

- **يدردش معاه على محتوى الملزمة:** الإجابة تطلع كلمة كلمة، وفيها أرقام الصفحات اللي جت منها، والضغط على الرقم يفتح الملزمة على الصفحة نفسها. لو المعلومة موش موجودة في الملزمة، يقول هكي بدل ما يخترع إجابة.
- **يطلع ملخصات** قصيرة أو مفصلة.
- **يولّد امتحانات** اختيار من متعدد وصح وخطأ ومقالي، ويصححها فوراً مع الشرح ورقم الصفحة.
- **يعرض لوحة تحكم** فيها تطور الدرجات والاستهلاك اليومي، ولوحة إدارة للأدمن.

**كيف يخدم (RAG):** لما يترفع الملف، التطبيق يقرا النص صفحة صفحة في الخلفية، ويقطعه لأجزاء، ويحول كل جزء لمتجه (أرقام تمثل المعنى) ويخزنه في Supabase. ولما الطالب يسأل، يلقى أقرب 6 أجزاء لسؤاله، ويبعثهم لـGemini باش يكتب الإجابة منهم بس.

**التقنيات:** Laravel 12، React مع Inertia وTypeScript، Supabase (PostgreSQL مع pgvector وStorage)، Google Gemini، Voyage AI.

طريقة التشغيل والإعدادات موجودة فوق في قسم [Running it locally](#running-it-locally).
