<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreDocumentRequest;
use App\Http\Requests\UpdateDocumentRequest;
use App\Jobs\ProcessDocumentJob;
use App\Models\Course;
use App\Models\Document;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DocumentController extends Controller
{
    public function store(StoreDocumentRequest $request, Course $course): RedirectResponse
    {
        Gate::authorize('view', $course);

        $user = $request->user();
        $maxDocs = (int) config('ai.limits.max_documents_per_user', 30);

        if ($user->documents()->count() >= $maxDocs) {
            return back()->withErrors([
                'file' => "وصلت للحد الأقصى المسموح للملفات ({$maxDocs} ملفاً).",
            ]);
        }

        $file = $request->file('file');
        $disk = (string) config('ai.storage.disk', 'local');
        $directory = "users/{$user->id}/courses/{$course->id}";
        $filename = Str::uuid().'.pdf';

        $storagePath = Storage::disk($disk)->putFileAs($directory, $file, $filename);

        $originalName = $file->getClientOriginalName();
        $defaultTitle = pathinfo($originalName, PATHINFO_FILENAME) ?: 'ملف بدون عنوان';

        $document = Document::create([
            'user_id' => $user->id,
            'course_id' => $course->id,
            'title' => $request->input('title') ?: $defaultTitle,
            'original_filename' => $originalName,
            'storage_path' => $storagePath,
            'size_bytes' => $file->getSize() ?: 0,
            'status' => 'pending',
            'progress' => 0,
        ]);

        ProcessDocumentJob::dispatch($document);

        return back()->with('success', 'تم رفع الملف وبدأت معالجته في الخلفية.');
    }

    public function show(Document $document): Response
    {
        Gate::authorize('view', $document);

        $document->load([
            'course:id,name,color',
            'summaries' => fn ($query) => $query->latest(),
            'quizzes' => fn ($query) => $query->with(['attempts' => fn ($q) => $q->whereNotNull('submitted_at')->latest('id')])->latest('id'),
        ]);

        return Inertia::render('Documents/Show', [
            'document' => $document,
            'fileUrl' => route('documents.file', $document),
        ]);
    }

    public function file(Document $document): RedirectResponse|BinaryFileResponse|StreamedResponse
    {
        Gate::authorize('view', $document);

        $disk = (string) config('ai.storage.disk', 'local');
        $storage = Storage::disk($disk);

        abort_unless($storage->exists($document->storage_path), 404);

        if ($disk === 'supabase') {
            return redirect()->away(
                $storage->temporaryUrl($document->storage_path, now()->addMinutes(10))
            );
        }

        return response()->file($storage->path($document->storage_path), [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="'.addslashes($document->original_filename).'"',
        ]);
    }

    public function status(Document $document): JsonResponse
    {
        Gate::authorize('view', $document);

        return response()->json([
            'id' => $document->id,
            'status' => $document->status,
            'progress' => $document->progress,
            'page_count' => $document->page_count,
            'error_message' => $document->error_message,
        ]);
    }

    public function update(UpdateDocumentRequest $request, Document $document): RedirectResponse
    {
        Gate::authorize('update', $document);

        $document->update($request->validated());

        return back()->with('success', 'تم تحديث اسم الملف.');
    }

    public function destroy(Document $document): RedirectResponse
    {
        Gate::authorize('delete', $document);

        $courseId = $document->course_id;
        $disk = (string) config('ai.storage.disk', 'local');

        if ($document->storage_path && Storage::disk($disk)->exists($document->storage_path)) {
            Storage::disk($disk)->delete($document->storage_path);
        }

        $document->delete();

        return to_route('courses.show', $courseId)
            ->with('success', 'تم حذف الملف وجميع أجزائه.');
    }
}
