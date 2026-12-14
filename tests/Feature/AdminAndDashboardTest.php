<?php

use App\Jobs\ProcessDocumentJob;
use App\Models\AiUsageLog;
use App\Models\Conversation;
use App\Models\Course;
use App\Models\Document;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\User;
use Illuminate\Support\Facades\Queue;
use Inertia\Testing\AssertableInertia as Assert;

test('student dashboard returns stats, score history, recent items, and remaining usage', function () {
    $student = User::factory()->create(['daily_message_limit' => 50]);
    $course = Course::factory()->for($student)->create();
    $document = Document::factory()->for($student)->for($course)->create(['status' => 'ready']);
    Conversation::factory()->for($student)->for($course)->create();

    $quiz = Quiz::create([
        'user_id' => $student->id,
        'document_id' => $document->id,
        'title' => 'امتحان أول',
        'difficulty' => 'medium',
        'question_count' => 10,
    ]);

    QuizAttempt::create([
        'quiz_id' => $quiz->id,
        'user_id' => $student->id,
        'answers' => [],
        'score' => 7,
        'total' => 10,
        'submitted_at' => now(),
    ]);

    AiUsageLog::create([
        'user_id' => $student->id,
        'type' => 'chat',
        'model' => 'gemini-3.5-flash-lite',
        'input_tokens' => 100,
        'output_tokens' => 50,
        'cost_usd' => 0.0002,
    ]);

    $this->actingAs($student)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('stats.courses_count', 1)
            ->where('stats.documents_count', 1)
            ->where('stats.conversations_count', 1)
            ->where('stats.quizzes_count', 1)
            ->has('scoreHistory', 1)
            ->where('scoreHistory.0.percentage', 70)
            ->where('usage.messages_remaining', 49)
        );
});

test('students are forbidden from accessing admin routes', function () {
    $student = User::factory()->create();
    $other = User::factory()->create();
    $course = Course::factory()->for($student)->create();
    $doc = Document::factory()->for($student)->for($course)->create(['status' => 'failed']);

    $this->actingAs($student)->get(route('admin.dashboard'))->assertForbidden();
    $this->actingAs($student)->get(route('admin.users.index'))->assertForbidden();
    $this->actingAs($student)->patch(route('admin.users.update', $other), ['is_active' => false])->assertForbidden();
    $this->actingAs($student)->get(route('admin.documents.failed'))->assertForbidden();
    $this->actingAs($student)->post(route('admin.documents.retry', $doc))->assertForbidden();
});

test('admin can view dashboard metrics, manage users, and retry failed documents', function () {
    Queue::fake();

    $admin = User::factory()->admin()->create();
    $student = User::factory()->create(['name' => 'سارة', 'daily_message_limit' => 50]);
    $course = Course::factory()->for($student)->create();
    $failedDoc = Document::factory()->for($student)->for($course)->create([
        'status' => 'failed',
        'error_message' => 'Voyage timeout',
    ]);

    AiUsageLog::create([
        'user_id' => $student->id,
        'type' => 'chat',
        'model' => 'gemini-3.5-flash-lite',
        'input_tokens' => 1000,
        'output_tokens' => 500,
        'cost_usd' => 0.0028,
    ]);

    $this->actingAs($admin)
        ->get(route('admin.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Dashboard')
            ->where('metrics.active_users', 2)
            ->where('metrics.failed_documents', 1)
            ->where('metrics.monthly_tokens', 1500)
        );

    $this->actingAs($admin)
        ->get(route('admin.users.index', ['search' => 'سارة']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Users')
            ->has('users.data', 1)
            ->where('users.data.0.id', $student->id)
        );

    $this->actingAs($admin)
        ->patch(route('admin.users.update', $student), [
            'is_active' => false,
            'daily_message_limit' => 25,
        ])
        ->assertRedirect();

    expect($student->fresh()->is_active)->toBeFalse();
    expect($student->fresh()->daily_message_limit)->toBe(25);

    // Admin cannot disable self
    $this->actingAs($admin)
        ->patch(route('admin.users.update', $admin), ['is_active' => false])
        ->assertSessionHas('error');
    expect($admin->fresh()->is_active)->toBeTrue();

    $this->actingAs($admin)
        ->get(route('admin.documents.failed'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/FailedDocuments')
            ->has('documents', 1)
        );

    $this->actingAs($admin)
        ->post(route('admin.documents.retry', $failedDoc))
        ->assertRedirect();

    expect($failedDoc->fresh()->status)->toBe('pending');
    expect($failedDoc->fresh()->error_message)->toBeNull();
    Queue::assertPushed(ProcessDocumentJob::class, fn (ProcessDocumentJob $job) => $job->document->id === $failedDoc->id);
});
