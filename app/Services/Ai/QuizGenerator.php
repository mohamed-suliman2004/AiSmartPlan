<?php

namespace App\Services\Ai;

use App\Models\Document;
use App\Models\DocumentChunk;
use App\Models\Quiz;
use App\Models\User;
use App\Services\Usage\UsageLimiter;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class QuizGenerator
{
    public function __construct(
        private readonly LlmClient $llm,
        private readonly UsageLimiter $limiter,
    ) {}

    public function generate(
        User $user,
        Document $document,
        int $questionCount = 10,
        string $difficulty = 'medium',
        string $questionType = 'mcq',
        ?int $fromPage = null,
        ?int $toPage = null,
    ): Quiz {
        $rangeSuffix = ($fromPage !== null || $toPage !== null)
            ? ' (ص '.($fromPage ?? 1).'–'.($toPage ?? $document->page_count ?? '?').')'
            : '';

        return $this->generateFromDocuments(
            $user,
            collect([$document]),
            "امتحان: {$document->title}{$rangeSuffix}",
            $questionCount,
            $difficulty,
            $questionType,
            $fromPage,
            $toPage,
        );
    }

    /**
     * @param  Collection<int, Document>  $documents
     */
    public function generateFromDocuments(
        User $user,
        Collection $documents,
        string $title,
        int $questionCount = 10,
        string $difficulty = 'medium',
        string $questionType = 'mcq',
        ?int $fromPage = null,
        ?int $toPage = null,
    ): Quiz {
        $documentIds = $documents->pluck('id')->all();
        if ($documentIds === []) {
            throw new RuntimeException('يجب تحديد ملف واحد جاهز على الأقل لتوليد الامتحان.');
        }

        $chunksQuery = DocumentChunk::query()
            ->whereIn('document_id', $documentIds)
            ->orderBy('document_id')
            ->orderBy('chunk_index');

        if ($fromPage !== null) {
            $chunksQuery->where('page_number', '>=', $fromPage);
        }
        if ($toPage !== null) {
            $chunksQuery->where('page_number', '<=', $toPage);
        }

        $chunks = $chunksQuery->get(['page_number', 'content']);

        if ($chunks->isEmpty()) {
            throw new RuntimeException('لا توجد مقاطع نصية متاحة في النطاق المحدد لتوليد الامتحان.');
        }

        $sampled = $this->sampleEvenly($chunks, 18);
        $sourceText = $sampled->map(
            fn ($c) => "<source page=\"{$c->page_number}\">\n{$c->content}\n</source>"
        )->implode("\n\n");

        $typeInstruction = match ($questionType) {
            'essay' => 'اجعل جميع الأسئلة من نوع مقالي (type = "essay") تتطلب شرحاً أو إجابة مكتوبة من الطالب. اجعل options مصفوفة فارغة [] وcorrect_index = 0، واكتب الإجابة النموذجية الكاملة في explanation.',
            'true_false' => 'اجعل جميع الأسئلة من نوع صح وخطأ (type = "true_false") مع خيارين فقط في options مثل ["صح", "خطأ"] أو ["True", "False"].',
            'mixed' => 'نوّع بين أسئلة الاختيار من متعدد (type = "mcq" بـ 4 خيارات) والأسئلة المقالية (type = "essay" مع options = [] وcorrect_index = 0 وإجابة نموذجية في explanation) وأسئلة صح وخطأ (type = "true_false").',
            default => 'اجعل جميع الأسئلة اختيار من متعدد (type = "mcq") بأربعة خيارات واضحة (4 options).',
        };

        $difficultyLabel = match ($difficulty) {
            'easy' => 'سهل (تذكر ومفاهيم أساسية)',
            'hard' => 'صعب (تحليل وفهم عميق وتطبيق)',
            default => 'متوسط (فهم واستيعاب)',
        };

        $systemPrompt = <<<PROMPT
أنت أستاذ جامعي ومصمم امتحانات محترف.
أنشئ امتحاناً بالاعتماد فقط على المقاطع المرفقة في وسوم <source>.
المستوى المطلوب: {$difficultyLabel}.
{$typeInstruction}
أعد النتيجة بصيغة JSON صالحة فقط بدون أي نص أو Markdown إضافي قبلها أو بعدها، وفق البنية التالية بالضبط:
{
  "questions": [
    {
      "type": "mcq",
      "question": "نص السؤال",
      "options": ["خيار 1", "خيار 2", "خيار 3", "خيار 4"],
      "correct_index": 0,
      "explanation": "شرح مختصر لسبب صحة الإجابة (أو الإجابة النموذجية للسؤال المقالي)",
      "page_number": 12
    }
  ]
}
القواعد:
- عدد الأسئلة المطلوب بالضبط: {$questionCount}.
- لأنواع "mcq" و"true_false": correct_index هو فهرس الإجابة الصحيحة (يبدأ من 0).
- لنوع "essay": اجعل options = [] وcorrect_index = 0 واكتب الإجابة النموذجية في explanation.
- page_number هو رقم الصفحة الصحيح من وسم <source> التي أُخذ منها السؤال.
- اكتب الأسئلة بنفس لغة المحتوى (عربي أو إنجليزي).
PROMPT;

        $userPrompt = "أنشئ {$questionCount} سؤالاً من محتوى «{$title}»:\n\n{$sourceText}";
        $model = $this->llm->resolveModel('quiz');

        $validatedQuestions = null;
        $totalInputTokens = 0;
        $totalOutputTokens = 0;

        for ($attempt = 1; $attempt <= 2; $attempt++) {
            $result = $this->llm->complete(
                $systemPrompt,
                [['role' => 'user', 'content' => $userPrompt]],
                $model,
                4096,
            );

            $totalInputTokens += $result['input_tokens'];
            $totalOutputTokens += $result['output_tokens'];

            $parsed = $this->parseAndValidateJson($result['content']);
            if ($parsed !== null) {
                $validatedQuestions = $parsed;
                break;
            }
        }

        if ($validatedQuestions === null) {
            throw new RuntimeException('تعذر توليد أسئلة بصيغة صالحة من الذكاء الاصطناعي. يرجى المحاولة مرة أخرى.');
        }

        $this->limiter->log($user, 'quiz', $model, $totalInputTokens, $totalOutputTokens);

        $primaryDocument = $documents->first();

        return DB::transaction(function () use ($user, $primaryDocument, $title, $difficulty, $validatedQuestions) {
            $quiz = Quiz::create([
                'user_id' => $user->id,
                'document_id' => $primaryDocument->id,
                'title' => $title,
                'difficulty' => $difficulty,
                'question_count' => count($validatedQuestions),
            ]);

            foreach ($validatedQuestions as $q) {
                $quiz->questions()->create($q);
            }

            return $quiz->load('questions');
        });
    }

    /**
     * @param  Collection<int, object>  $chunks
     * @return Collection<int, object>
     */
    private function sampleEvenly(Collection $chunks, int $maxChunks): Collection
    {
        $total = $chunks->count();
        if ($total <= $maxChunks) {
            return $chunks;
        }

        $step = $total / $maxChunks;
        $selected = collect();
        for ($i = 0; $i < $maxChunks; $i++) {
            $index = min($total - 1, (int) floor($i * $step));
            $selected->push($chunks[$index]);
        }

        return $selected->unique()->values();
    }

    /**
     * @return list<array{type: string, question: string, options: list<string>, correct_index: int, explanation: string, page_number: int}>|null
     */
    private function parseAndValidateJson(string $raw): ?array
    {
        $cleaned = trim($raw);
        if (preg_match('/```(?:json)?\s*([\s\S]*?)\s*```/u', $cleaned, $matches)) {
            $cleaned = trim($matches[1]);
        }

        $decoded = json_decode($cleaned, true);
        if (! is_array($decoded) || ! isset($decoded['questions']) || ! is_array($decoded['questions']) || $decoded['questions'] === []) {
            return null;
        }

        $valid = [];
        foreach ($decoded['questions'] as $item) {
            if (! is_array($item)) {
                return null;
            }

            $type = $item['type'] ?? 'mcq';
            $question = trim((string) ($item['question'] ?? ''));
            $options = $item['options'] ?? [];
            $correctIndex = $item['correct_index'] ?? 0;
            $explanation = trim((string) ($item['explanation'] ?? ''));
            $pageNumber = (int) ($item['page_number'] ?? 1);

            if (! in_array($type, ['mcq', 'true_false', 'essay'], true) || $question === '' || $explanation === '') {
                return null;
            }

            if ($type === 'essay') {
                $valid[] = [
                    'type' => 'essay',
                    'question' => $question,
                    'options' => [],
                    'correct_index' => 0,
                    'explanation' => $explanation,
                    'page_number' => max(1, $pageNumber),
                ];

                continue;
            }

            if (! is_array($options) || count($options) < 2 || ! is_int($correctIndex) || $correctIndex < 0 || $correctIndex >= count($options)) {
                return null;
            }

            $valid[] = [
                'type' => $type,
                'question' => $question,
                'options' => array_values(array_map('strval', $options)),
                'correct_index' => $correctIndex,
                'explanation' => $explanation,
                'page_number' => max(1, $pageNumber),
            ];
        }

        return $valid;
    }
}
