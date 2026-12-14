<?php

use App\Models\AiUsageLog;
use App\Models\Conversation;
use App\Models\Course;
use App\Models\Document;
use App\Models\DocumentChunk;
use App\Models\Message;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Pgvector\Laravel\Vector;

test('student can start a conversation on ready documents and view chat page', function () {
    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create();
    $doc = Document::factory()->for($student)->for($course)->create(['status' => 'ready']);
    Document::factory()->pending()->for($student)->for($course)->create();

    $response = $this->actingAs($student)
        ->post(route('courses.conversations.store', $course));

    $conversation = Conversation::first();
    expect($conversation)->not->toBeNull();
    expect($conversation->documents()->pluck('documents.id')->all())->toBe([$doc->id]);

    $response->assertRedirect(route('conversations.show', $conversation));

    $this->actingAs($student)
        ->get(route('conversations.show', $conversation))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Chat/Show')
            ->where('conversation.id', $conversation->id)
            ->has('conversation.documents', 1)
            ->has('starterQuestions', 3)
        );
});

test('student cannot start a conversation when course has no ready documents', function () {
    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create();
    Document::factory()->pending()->for($student)->for($course)->create();

    $this->actingAs($student)
        ->post(route('courses.conversations.store', $course))
        ->assertSessionHas('error');

    expect(Conversation::count())->toBe(0);
});

test('student can stream rag answer with page citations and auto-title', function () {
    config()->set('ai.voyage.api_key', 'test-voyage');
    config()->set('ai.gemini.api_key', 'test-gemini');

    $student = User::factory()->create();
    $otherStudent = User::factory()->create();
    $course = Course::factory()->for($student)->create();
    $otherCourse = Course::factory()->for($otherStudent)->create();

    $doc = Document::factory()->for($student)->for($course)->create([
        'title' => 'قواعد البيانات',
        'status' => 'ready',
    ]);
    $otherDoc = Document::factory()->for($otherStudent)->for($otherCourse)->create([
        'title' => 'ملف طالب آخر',
        'status' => 'ready',
    ]);

    $queryVec = array_fill(0, 1024, 0.5);
    $otherVec = array_fill(0, 1024, 0.9);

    DocumentChunk::create([
        'document_id' => $doc->id,
        'chunk_index' => 0,
        'page_number' => 34,
        'content' => 'المفتاح الأساسي يحدد كل سجل بشكل فريد في الجدول.',
        'token_count' => 15,
        'embedding' => (string) new Vector($queryVec),
    ]);

    DocumentChunk::create([
        'document_id' => $otherDoc->id,
        'chunk_index' => 0,
        'page_number' => 99,
        'content' => 'معلومة سرية لطالب آخر.',
        'token_count' => 10,
        'embedding' => (string) new Vector($otherVec),
    ]);

    $conversation = Conversation::factory()->for($student)->for($course)->create([
        'title' => 'محادثة جديدة',
    ]);
    $conversation->documents()->attach($doc->id);

    // Two SSE events, so the answer arrives in two deltas; usage comes with the last one.
    $sseBody = implode("\n", [
        'data: {"candidates":[{"content":{"parts":[{"text":"المفتاح الأساسي يحدد "}]}}]}',
        '',
        'data: {"candidates":[{"content":{"parts":[{"text":"كل سجل بشكل فريد [ص 34]."}]}}],"usageMetadata":{"promptTokenCount":120,"candidatesTokenCount":25}}',
        '',
    ]);

    Http::fake([
        'api.voyageai.com/*' => Http::response([
            'data' => [['index' => 0, 'embedding' => $queryVec]],
            'usage' => ['total_tokens' => 12],
        ], 200),
        'generativelanguage.googleapis.com/*' => Http::response($sseBody, 200, ['Content-Type' => 'text/event-stream']),
    ]);

    $response = $this->actingAs($student)->post(route('conversations.messages.store', $conversation), [
        'content' => 'ما هو المفتاح الأساسي؟',
    ]);

    $response->assertOk();
    $streamed = $response->streamedContent();

    expect($streamed)->toContain('event: delta');
    expect($streamed)->toContain('event: done');
    expect($streamed)->toContain('المفتاح الأساسي يحدد كل سجل بشكل فريد');

    expect($conversation->fresh()->title)->toBe('ما هو المفتاح الأساسي؟');

    $assistant = Message::where('conversation_id', $conversation->id)
        ->where('role', 'assistant')
        ->first();

    expect($assistant)->not->toBeNull();
    expect($assistant->content)->toBe('المفتاح الأساسي يحدد كل سجل بشكل فريد [ص 34].');
    expect($assistant->input_tokens)->toBe(120);
    expect($assistant->output_tokens)->toBe(25);
    expect($assistant->sources)->toHaveCount(1);
    expect($assistant->sources[0]['page'])->toBe(34);
    expect($assistant->sources[0]['document_id'])->toBe($doc->id);

    expect(AiUsageLog::where('user_id', $student->id)->where('type', 'chat')->count())->toBe(1);
    expect(AiUsageLog::where('user_id', $student->id)->where('type', 'embedding')->count())->toBe(1);
});

test('daily message limit blocks further messages with 429', function () {
    $student = User::factory()->create(['daily_message_limit' => 1]);
    $course = Course::factory()->for($student)->create();
    $conversation = Conversation::factory()->for($student)->for($course)->create();

    AiUsageLog::create([
        'user_id' => $student->id,
        'type' => 'chat',
        'model' => 'gemini-3.5-flash-lite',
        'input_tokens' => 100,
        'output_tokens' => 50,
        'cost_usd' => 0.0002,
    ]);

    $this->actingAs($student)
        ->postJson(route('conversations.messages.store', $conversation), [
            'content' => 'سؤال إضافي',
        ])
        ->assertStatus(429);
});

test('student can rename and delete own conversation, but cannot access others', function () {
    $owner = User::factory()->create();
    $intruder = User::factory()->create();
    $course = Course::factory()->for($owner)->create();
    $conversation = Conversation::factory()->for($owner)->for($course)->create(['title' => 'عنوان قديم']);

    $this->actingAs($intruder)->get(route('conversations.show', $conversation))->assertForbidden();
    $this->actingAs($intruder)->put(route('conversations.update', $conversation), ['title' => 'اختراق'])->assertForbidden();
    $this->actingAs($intruder)->delete(route('conversations.destroy', $conversation))->assertForbidden();

    $this->actingAs($owner)
        ->put(route('conversations.update', $conversation), ['title' => 'مراجعة النصفي'])
        ->assertRedirect();

    expect($conversation->fresh()->title)->toBe('مراجعة النصفي');

    $this->actingAs($owner)
        ->delete(route('conversations.destroy', $conversation))
        ->assertRedirect(route('courses.show', $course));

    expect(Conversation::find($conversation->id))->toBeNull();
});
