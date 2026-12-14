<?php

use App\Models\AiUsageLog;
use App\Models\Course;
use App\Models\Document;
use App\Models\DocumentChunk;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Summary;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

test('student can generate a summary and reuse cached summary unless forced', function () {
    config()->set('ai.gemini.api_key', 'test-gemini');

    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create();
    $document = Document::factory()->for($student)->for($course)->create(['status' => 'ready']);

    DocumentChunk::create([
        'document_id' => $document->id,
        'chunk_index' => 0,
        'page_number' => 1,
        'content' => 'تطبيع قواعد البيانات يقلل التكرار ويحافظ على سلامة البيانات.',
        'token_count' => 15,
    ]);

    Http::fake([
        'generativelanguage.googleapis.com/*' => Http::sequence()
            ->push(geminiResponse("# ملخص\n- التطبيع مهم.", 200, 60), 200)
            ->push(geminiResponse("# ملخص محدث\n- نسخة جديدة.", 210, 70), 200),
    ]);

    $this->actingAs($student)
        ->post(route('documents.summaries.store', $document), ['length' => 'detailed'])
        ->assertRedirect();

    expect(Summary::where('document_id', $document->id)->where('length', 'detailed')->first()?->content)
        ->toContain('التطبيع مهم');
    Http::assertSentCount(1);

    // Second request without force should reuse saved summary
    $this->actingAs($student)
        ->post(route('documents.summaries.store', $document), ['length' => 'detailed'])
        ->assertRedirect();

    Http::assertSentCount(1);

    // With force=true it regenerates
    $this->actingAs($student)
        ->post(route('documents.summaries.store', $document), ['length' => 'detailed', 'force' => true])
        ->assertRedirect();

    Http::assertSentCount(2);
    expect(Summary::where('document_id', $document->id)->where('length', 'detailed')->first()?->content)
        ->toContain('نسخة جديدة');
    expect(AiUsageLog::where('user_id', $student->id)->where('type', 'summary')->count())->toBe(2);
});

test('quiz generator retries once on invalid json and stores valid questions', function () {
    config()->set('ai.gemini.api_key', 'test-gemini');

    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create();
    $document = Document::factory()->for($student)->for($course)->create(['status' => 'ready']);

    DocumentChunk::create([
        'document_id' => $document->id,
        'chunk_index' => 0,
        'page_number' => 5,
        'content' => 'الشكل الطبيعي الأول (1NF) يتطلب أن تكون القيم ذرية.',
        'token_count' => 15,
    ]);

    $validJson = json_encode([
        'questions' => [
            [
                'type' => 'mcq',
                'question' => 'ما شرط الشكل الطبيعي الأول؟',
                'options' => ['قيم ذرية', 'تكرار الأعمدة', 'حذف المفاتيح', 'لا شيء'],
                'correct_index' => 0,
                'explanation' => '1NF يتطلب قيم ذرية غير قابلة للتجزئة.',
                'page_number' => 5,
            ],
        ],
    ], JSON_UNESCAPED_UNICODE);

    Http::fake([
        'generativelanguage.googleapis.com/*' => Http::sequence()
            ->push(geminiResponse('invalid json output', 50, 10), 200)
            ->push(geminiResponse($validJson, 55, 90), 200),
    ]);

    $response = $this->actingAs($student)->post(route('documents.quizzes.store', $document), [
        'question_count' => 5,
        'difficulty' => 'medium',
        'question_type' => 'mcq',
    ]);

    $quiz = Quiz::first();
    expect($quiz)->not->toBeNull();
    expect($quiz->questions)->toHaveCount(1);
    $response->assertRedirect(route('quizzes.show', $quiz));
    Http::assertSentCount(2);

    // Taking page hides correct_index and explanation
    $this->actingAs($student)
        ->get(route('quizzes.show', $quiz))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Quizzes/Take')
            ->missing('quiz.questions.0.correct_index')
            ->missing('quiz.questions.0.explanation')
        );
});

test('student can save draft answers, submit quiz for grading, and view result', function () {
    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create();
    $document = Document::factory()->for($student)->for($course)->create(['status' => 'ready']);

    $quiz = Quiz::create([
        'user_id' => $student->id,
        'document_id' => $document->id,
        'title' => 'امتحان تجريبي',
        'difficulty' => 'easy',
        'question_count' => 2,
    ]);

    $q1 = $quiz->questions()->create([
        'type' => 'mcq',
        'question' => 'سؤال 1',
        'options' => ['أ', 'ب', 'ج', 'د'],
        'correct_index' => 1,
        'explanation' => 'ب هي الصحيحة',
        'page_number' => 2,
    ]);

    $q2 = $quiz->questions()->create([
        'type' => 'true_false',
        'question' => 'سؤال 2',
        'options' => ['صح', 'خطأ'],
        'correct_index' => 0,
        'explanation' => 'العبارة صحيحة',
        'page_number' => 4,
    ]);

    // Save draft
    $this->actingAs($student)
        ->postJson(route('quizzes.attempts.store', $quiz), [
            'answers' => [(string) $q1->id => 1],
            'draft' => true,
        ])
        ->assertOk()
        ->assertJson(['saved' => true]);

    expect(QuizAttempt::where('quiz_id', $quiz->id)->whereNull('submitted_at')->count())->toBe(1);

    // Final submit (1 correct, 1 wrong)
    $response = $this->actingAs($student)
        ->post(route('quizzes.attempts.store', $quiz), [
            'answers' => [
                (string) $q1->id => 1,
                (string) $q2->id => 1,
            ],
        ]);

    $attempt = QuizAttempt::where('quiz_id', $quiz->id)->whereNotNull('submitted_at')->first();
    expect($attempt)->not->toBeNull();
    expect($attempt->score)->toBe(1);
    expect($attempt->total)->toBe(2);

    $response->assertRedirect(route('attempts.show', $attempt));

    $this->actingAs($student)
        ->get(route('attempts.show', $attempt))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Quizzes/Result')
            ->where('attempt.score', 1)
            ->where('attempt.total', 2)
        );
});

test('student cannot access another students quiz or attempt', function () {
    $owner = User::factory()->create();
    $intruder = User::factory()->create();
    $course = Course::factory()->for($owner)->create();
    $document = Document::factory()->for($owner)->for($course)->create(['status' => 'ready']);

    $quiz = Quiz::create([
        'user_id' => $owner->id,
        'document_id' => $document->id,
        'title' => 'امتحان خاص',
        'difficulty' => 'medium',
        'question_count' => 1,
    ]);

    $attempt = QuizAttempt::create([
        'quiz_id' => $quiz->id,
        'user_id' => $owner->id,
        'answers' => [],
        'score' => 0,
        'total' => 1,
        'submitted_at' => now(),
    ]);

    $this->actingAs($intruder)->post(route('documents.summaries.store', $document), ['length' => 'short'])->assertForbidden();
    $this->actingAs($intruder)->post(route('documents.quizzes.store', $document), ['question_count' => 5, 'difficulty' => 'easy'])->assertForbidden();
    $this->actingAs($intruder)->get(route('quizzes.show', $quiz))->assertForbidden();
    $this->actingAs($intruder)->post(route('quizzes.attempts.store', $quiz), ['answers' => []])->assertForbidden();
    $this->actingAs($intruder)->get(route('attempts.show', $attempt))->assertForbidden();
});

test('student can view quizzes tab, generate course essay quiz, and grade essay answers', function () {
    config()->set('ai.gemini.api_key', 'test-gemini');

    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create(['name' => 'هندسة البرمجيات']);
    $document = Document::factory()->for($student)->for($course)->create(['status' => 'ready']);

    DocumentChunk::create([
        'document_id' => $document->id,
        'chunk_index' => 0,
        'page_number' => 3,
        'content' => 'تطور البرمجيات يهدف لتعديل النظام بعد تسليمه لتلبية المتطلبات الجديدة.',
        'token_count' => 15,
    ]);

    $this->actingAs($student)
        ->get(route('quizzes.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Quizzes/Index')
            ->has('courses', 1)
        );

    $essayJson = json_encode([
        'questions' => [
            [
                'type' => 'essay',
                'question' => 'اشرح مفهوم تطور البرمجيات.',
                'options' => [],
                'correct_index' => 0,
                'explanation' => 'هو تعديل النظام بعد تسليمه لمواكبة المتطلبات الجديدة.',
                'page_number' => 3,
            ],
        ],
    ], JSON_UNESCAPED_UNICODE);

    $gradeJson = json_encode([
        'grades' => [
            '1' => ['correct' => true, 'feedback' => 'إجابة ممتازة ومطابقة.'],
        ],
    ], JSON_UNESCAPED_UNICODE);

    Http::fake([
        'generativelanguage.googleapis.com/*' => Http::sequence()
            ->push(geminiResponse($essayJson, 40, 50), 200)
            ->push(geminiResponse($gradeJson, 30, 20), 200),
    ]);

    $response = $this->actingAs($student)->post(route('quizzes.store'), [
        'course_id' => $course->id,
        'question_type' => 'essay',
        'question_count' => 5,
        'difficulty' => 'medium',
    ]);

    $quiz = Quiz::latest('id')->first();
    expect($quiz)->not->toBeNull();
    expect($quiz->questions->first()->type)->toBe('essay');
    $response->assertRedirect(route('quizzes.show', $quiz));

    $questionId = $quiz->questions->first()->id;

    $attemptResp = $this->actingAs($student)->post(route('quizzes.attempts.store', $quiz), [
        'answers' => [(string) $questionId => 'تعديل النظام بعد التسليم لتلبية الاحتياجات الجديدة'],
    ]);

    $attempt = QuizAttempt::latest('id')->first();
    expect($attempt->score)->toBe(1);
    expect($attempt->total)->toBe(1);
    $attemptResp->assertRedirect(route('attempts.show', $attempt));
});
