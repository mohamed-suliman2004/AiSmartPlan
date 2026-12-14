<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreConversationRequest;
use App\Http\Requests\UpdateConversationRequest;
use App\Models\Conversation;
use App\Models\Course;
use App\Services\Usage\UsageLimiter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ConversationController extends Controller
{
    public function store(StoreConversationRequest $request, Course $course): RedirectResponse
    {
        Gate::authorize('view', $course);

        $requestedIds = $request->input('document_ids', []);

        $readyDocsQuery = $course->documents()
            ->where('user_id', $request->user()->id)
            ->where('status', 'ready');

        if (! empty($requestedIds)) {
            $readyDocsQuery->whereIn('id', $requestedIds);
        }

        $documentIds = $readyDocsQuery->pluck('id')->all();

        if ($documentIds === []) {
            return back()->with('error', 'يجب أن يكون هناك ملف واحد جاهز على الأقل لبدء محادثة.');
        }

        $conversation = Conversation::create([
            'user_id' => $request->user()->id,
            'course_id' => $course->id,
            'title' => $request->input('title') ?: 'محادثة جديدة',
        ]);

        $conversation->documents()->sync($documentIds);

        return to_route('conversations.show', $conversation);
    }

    public function show(Request $request, Conversation $conversation, UsageLimiter $limiter): Response
    {
        Gate::authorize('view', $conversation);

        $conversation->load([
            'course:id,name,color',
            'documents:id,title,original_filename,page_count,status',
            'messages' => fn ($query) => $query->orderBy('id'),
        ]);

        $documentsWithUrls = $conversation->documents->map(fn ($doc) => [
            'id' => $doc->id,
            'title' => $doc->title,
            'original_filename' => $doc->original_filename,
            'page_count' => $doc->page_count,
            'status' => $doc->status,
            'file_url' => route('documents.file', $doc),
        ]);

        $starterQuestions = [
            'ما هي أهم الأفكار والمفاهيم الرئيسية في هذا الملف؟',
            'لخّص لي النقاط التي يُحتمل أن تأتي في الامتحان.',
            'اشرح لي المفاهيم الأساسية بأسلوب مبسط مع أمثلة من المقرر.',
        ];

        return Inertia::render('Chat/Show', [
            'conversation' => [
                'id' => $conversation->id,
                'title' => $conversation->title,
                'course_id' => $conversation->course_id,
                'course' => $conversation->course,
                'documents' => $documentsWithUrls,
                'messages' => $conversation->messages,
            ],
            'remainingMessages' => $limiter->remainingMessages($request->user()),
            'dailyLimit' => $limiter->dailyMessageLimit($request->user()),
            'starterQuestions' => $starterQuestions,
        ]);
    }

    public function update(UpdateConversationRequest $request, Conversation $conversation): RedirectResponse
    {
        Gate::authorize('update', $conversation);

        $conversation->update($request->validated());

        return back()->with('success', 'تم تحديث عنوان المحادثة.');
    }

    public function destroy(Conversation $conversation): RedirectResponse
    {
        Gate::authorize('delete', $conversation);

        $courseId = $conversation->course_id;
        $conversation->delete();

        return to_route('courses.show', $courseId)
            ->with('success', 'تم حذف المحادثة.');
    }
}
