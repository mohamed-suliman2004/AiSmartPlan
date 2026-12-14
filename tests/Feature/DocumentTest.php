<?php

use App\Jobs\ProcessDocumentJob;
use App\Models\AiUsageLog;
use App\Models\Course;
use App\Models\Document;
use App\Models\DocumentChunk;
use App\Models\User;
use App\Services\Ai\VoyageClient;
use App\Services\Pdf\PdfTextExtractor;
use App\Services\Rag\TextChunker;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('verified student can upload a pdf to their course and dispatch processing job', function () {
    Storage::fake('local');
    Queue::fake();
    config()->set('ai.storage.disk', 'local');

    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create();

    $file = UploadedFile::fake()->create('lecture-1.pdf', 512, 'application/pdf');

    $this->actingAs($student)
        ->post(route('courses.documents.store', $course), [
            'file' => $file,
            'title' => 'المحاضرة الأولى',
        ])
        ->assertRedirect();

    $document = Document::first();
    expect($document)->not->toBeNull();
    expect($document->title)->toBe('المحاضرة الأولى');
    expect($document->status)->toBe('pending');
    expect($document->storage_path)->toStartWith("users/{$student->id}/courses/{$course->id}/");

    Storage::disk('local')->assertExists($document->storage_path);
    Queue::assertPushed(ProcessDocumentJob::class, fn (ProcessDocumentJob $job) => $job->document->id === $document->id);
});

test('non-pdf upload is rejected', function () {
    Storage::fake('local');
    config()->set('ai.storage.disk', 'local');

    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create();

    $file = UploadedFile::fake()->create('notes.txt', 100, 'text/plain');

    $this->actingAs($student)
        ->post(route('courses.documents.store', $course), ['file' => $file])
        ->assertSessionHasErrors('file');

    expect(Document::count())->toBe(0);
});

test('student cannot upload more than maximum allowed documents', function () {
    Storage::fake('local');
    Queue::fake();
    config()->set('ai.storage.disk', 'local');
    config()->set('ai.limits.max_documents_per_user', 2);

    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create();
    Document::factory()->count(2)->for($student)->for($course)->create();

    $file = UploadedFile::fake()->create('extra.pdf', 100, 'application/pdf');

    $this->actingAs($student)
        ->post(route('courses.documents.store', $course), ['file' => $file])
        ->assertSessionHasErrors('file');

    expect(Document::count())->toBe(2);
});

test('process document job extracts, chunks, embeds, and marks document ready', function () {
    Storage::fake('local');
    config()->set('ai.storage.disk', 'local');
    config()->set('ai.voyage.api_key', 'test-voyage-key');

    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create();
    $path = "users/{$student->id}/courses/{$course->id}/sample.pdf";
    Storage::disk('local')->put($path, '%PDF-1.4 fake binary');

    $document = Document::factory()->pending()->for($student)->for($course)->create([
        'storage_path' => $path,
    ]);

    $fakeExtractor = new class extends PdfTextExtractor
    {
        public function extract(string $filePath): array
        {
            return [
                'page_count' => 2,
                'pages' => [
                    1 => 'مقدمة في قواعد البيانات العلائقية والمفتاح الأساسي.',
                    2 => 'المفتاح الأجنبي يربط الجداول ببعضها البعض.',
                ],
            ];
        }
    };

    $vector = array_fill(0, 1024, 0.01);
    Http::fake([
        'api.voyageai.com/*' => Http::response([
            'data' => [
                ['index' => 0, 'embedding' => $vector],
            ],
            'usage' => ['total_tokens' => 42],
        ], 200),
    ]);

    $job = new ProcessDocumentJob($document);
    $job->handle($fakeExtractor, new TextChunker, new VoyageClient);

    $document->refresh();
    expect($document->status)->toBe('ready');
    expect($document->progress)->toBe(100);
    expect($document->page_count)->toBe(2);
    expect(DocumentChunk::where('document_id', $document->id)->count())->toBe(1);
    expect(DocumentChunk::first()->page_number)->toBe(1);

    $log = AiUsageLog::where('user_id', $student->id)->first();
    expect($log)->not->toBeNull();
    expect($log->type)->toBe('embedding');
    expect($log->input_tokens)->toBe(42);
});

test('process document job marks scanned pdf without text as failed', function () {
    Storage::fake('local');
    config()->set('ai.storage.disk', 'local');

    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create();
    $path = "users/{$student->id}/courses/{$course->id}/scanned.pdf";
    Storage::disk('local')->put($path, '%PDF-1.4 scanned');

    $document = Document::factory()->pending()->for($student)->for($course)->create([
        'storage_path' => $path,
    ]);

    $emptyExtractor = new class extends PdfTextExtractor
    {
        public function extract(string $filePath): array
        {
            return ['page_count' => 5, 'pages' => []];
        }
    };

    $job = new ProcessDocumentJob($document);
    $job->handle($emptyExtractor, new TextChunker, new VoyageClient);

    $document->refresh();
    expect($document->status)->toBe('failed');
    expect($document->error_message)->toContain('ممسوح ضوئياً');
});

test('student can view, poll status, rename, and delete their document', function () {
    Storage::fake('local');
    config()->set('ai.storage.disk', 'local');

    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create();
    $path = "users/{$student->id}/courses/{$course->id}/doc.pdf";
    Storage::disk('local')->put($path, '%PDF-1.4 content');

    $document = Document::factory()->for($student)->for($course)->create([
        'title' => 'ملف قديم',
        'storage_path' => $path,
    ]);

    $this->actingAs($student)
        ->get(route('documents.show', $document))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Documents/Show')
            ->where('document.id', $document->id)
        );

    $this->actingAs($student)
        ->getJson(route('documents.status', $document))
        ->assertOk()
        ->assertJson([
            'id' => $document->id,
            'status' => 'ready',
            'progress' => 100,
        ]);

    $this->actingAs($student)
        ->get(route('documents.file', $document))
        ->assertOk();

    $this->actingAs($student)
        ->put(route('documents.update', $document), ['title' => 'ملف محدث'])
        ->assertRedirect();

    expect($document->fresh()->title)->toBe('ملف محدث');

    $this->actingAs($student)
        ->delete(route('documents.destroy', $document))
        ->assertRedirect(route('courses.show', $course));

    expect(Document::find($document->id))->toBeNull();
    Storage::disk('local')->assertMissing($path);
});

test('student cannot access or modify another students document', function () {
    $owner = User::factory()->create();
    $intruder = User::factory()->create();
    $course = Course::factory()->for($owner)->create();
    $document = Document::factory()->for($owner)->for($course)->create();

    $this->actingAs($intruder)->get(route('documents.show', $document))->assertForbidden();
    $this->actingAs($intruder)->get(route('documents.status', $document))->assertForbidden();
    $this->actingAs($intruder)->get(route('documents.file', $document))->assertForbidden();
    $this->actingAs($intruder)->put(route('documents.update', $document), ['title' => 'اختراق'])->assertForbidden();
    $this->actingAs($intruder)->delete(route('documents.destroy', $document))->assertForbidden();
});
