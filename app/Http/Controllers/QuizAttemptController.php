<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreQuizAttemptRequest;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\QuizQuestion;
use App\Services\Ai\LlmClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class QuizAttemptController extends Controller
{
    public function store(StoreQuizAttemptRequest $request, Quiz $quiz, LlmClient $llm): RedirectResponse|JsonResponse
    {
        Gate::authorize('view', $quiz);

        $user = $request->user();
        $answers = $request->validated('answers');
        $isDraft = $request->boolean('draft');

        $draftAttempt = QuizAttempt::query()
            ->where('quiz_id', $quiz->id)
            ->where('user_id', $user->id)
            ->whereNull('submitted_at')
            ->latest('id')
            ->first();

        if ($isDraft) {
            $attempt = $draftAttempt ?? new QuizAttempt([
                'quiz_id' => $quiz->id,
                'user_id' => $user->id,
            ]);
            $attempt->answers = $answers;
            $attempt->score = 0;
            $attempt->total = $quiz->questions()->count();
            $attempt->submitted_at = null;
            $attempt->save();

            return response()->json(['saved' => true, 'attempt_id' => $attempt->id]);
        }

        $questions = $quiz->questions()->orderBy('id')->get();
        $score = 0;
        $total = $questions->count();

        $essayItems = $questions->filter(function ($q) use ($answers) {
            $val = $answers[(string) $q->id] ?? $answers[$q->id] ?? null;

            return $q->type === 'essay' && is_string($val) && trim($val) !== '';
        });

        $essayGrades = $essayItems->isNotEmpty()
            ? $this->gradeEssays($llm, $essayItems, $answers)
            : [];

        foreach ($questions as $question) {
            $selected = $answers[(string) $question->id] ?? $answers[$question->id] ?? null;

            if ($question->type === 'essay') {
                if (! empty($essayGrades[(string) $question->id]['correct'])) {
                    $score++;
                }

                continue;
            }

            if ($selected !== null && $selected !== '' && (int) $selected === (int) $question->correct_index) {
                $score++;
            }
        }

        if ($essayGrades !== []) {
            $answers['_feedback'] = $essayGrades;
        }

        $attempt = $draftAttempt ?? new QuizAttempt([
            'quiz_id' => $quiz->id,
            'user_id' => $user->id,
        ]);

        $attempt->answers = $answers;
        $attempt->score = $score;
        $attempt->total = $total;
        $attempt->submitted_at = now();
        $attempt->save();

        return to_route('attempts.show', $attempt);
    }

    public function show(QuizAttempt $attempt): Response
    {
        Gate::authorize('view', $attempt);

        $attempt->load([
            'quiz.document:id,title,course_id',
            'quiz.questions' => fn ($query) => $query->orderBy('id'),
        ]);

        return Inertia::render('Quizzes/Result', [
            'attempt' => $attempt,
        ]);
    }

    /**
     * @param  Collection<int, QuizQuestion>  $essayItems
     * @param  array<string|int, mixed>  $answers
     * @return array<string, array{correct: bool, feedback: string}>
     */
    private function gradeEssays(LlmClient $llm, Collection $essayItems, array $answers): array
    {
        $payload = $essayItems->map(fn ($q) => [
            'id' => (string) $q->id,
            'question' => $q->question,
            'model_answer' => $q->explanation,
            'student_answer' => (string) ($answers[(string) $q->id] ?? $answers[$q->id] ?? ''),
        ])->values()->all();

        $systemPrompt = 'أنت أستاذ تصحح إجابات مقالية قصيرة. قيّم إجابة الطالب مقارنة بالإجابة النموذجية وأعد JSON فقط بصيغة: {"grades":{"<id>":{"correct":true/false,"feedback":"تعليق مختصر بالعربية أو لغة السؤال"}}}.';

        try {
            $result = $llm->complete(
                $systemPrompt,
                [['role' => 'user', 'content' => json_encode($payload, JSON_UNESCAPED_UNICODE)]],
                $llm->resolveModel('quiz'),
                1536,
            );

            $cleaned = trim($result['content']);
            if (preg_match('/```(?:json)?\s*([\s\S]*?)\s*```/u', $cleaned, $matches)) {
                $cleaned = trim($matches[1]);
            }

            $decoded = json_decode($cleaned, true);
            $grades = $decoded['grades'] ?? [];

            return is_array($grades) ? $grades : [];
        } catch (Throwable) {
            return [];
        }
    }
}
