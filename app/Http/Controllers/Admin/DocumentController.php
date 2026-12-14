<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessDocumentJob;
use App\Models\Document;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class DocumentController extends Controller
{
    public function failed(): Response
    {
        $documents = Document::query()
            ->with(['user:id,name,email', 'course:id,name'])
            ->where('status', 'failed')
            ->latest('updated_at')
            ->get();

        return Inertia::render('Admin/FailedDocuments', [
            'documents' => $documents,
        ]);
    }

    public function retry(Document $document): RedirectResponse
    {
        $document->update([
            'status' => 'pending',
            'progress' => 0,
            'error_message' => null,
        ]);

        ProcessDocumentJob::dispatch($document);

        return back()->with('success', 'تمت إعادة جدولة معالجة الملف.');
    }
}
