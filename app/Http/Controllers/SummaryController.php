<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreSummaryRequest;
use App\Models\Document;
use App\Services\Ai\SummaryGenerator;
use App\Services\Usage\UsageLimiter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Throwable;

class SummaryController extends Controller
{
    public function store(
        StoreSummaryRequest $request,
        Document $document,
        SummaryGenerator $generator,
        UsageLimiter $limiter,
    ): RedirectResponse {
        Gate::authorize('view', $document);

        if ($document->status !== 'ready') {
            return back()->with('error', 'يجب أن تكتمل معالجة الملف أولاً قبل توليد الملخص.');
        }

        $length = (string) $request->validated('length');
        $force = $request->boolean('force');

        $existing = $document->summaries()->where('length', $length)->first();
        if ($existing && ! $force) {
            return back()->with('success', 'تم تحميل الملخص المحفوظ مسبقاً.');
        }

        $user = $request->user();
        if (! $limiter->canGenerateSummary($user)) {
            return back()->with('error', 'وصلت للحد اليومي لتوليد الملخصات (5 ملخصات يومياً).');
        }

        try {
            $generator->generate($user, $document, $length);
        } catch (Throwable $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'تم توليد الملخص وحفظه بنجاح.');
    }
}
