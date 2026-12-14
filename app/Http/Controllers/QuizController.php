<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreQuizRequest;
use App\Models\Course;
use App\Models\Document;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Services\Ai\QuizGenerator;
use App\Services\Usage\UsageLimiter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class QuizController extends Controller
{
    public function index(Request $request, UsageLimiter $limiter): Response
    {
        $user = $request->user();

        $courses = $user->courses()
            ->with(['documents' => fn ($q) => $q->where('status', 'ready')->select('id', 'course_id', 'title', 'page_count')->latest()])
            ->latest()
            ->get(['id', 'name', 'color']);

        $quizzes = $user->quizzes()
            ->with([
                'document:id,title,course_id',
                'attempts' => fn ($q) => $q->whereNotNull('submitted_at')->latest('id'),
            ])
            ->latest('id')
            ->get();

        $dailyLimit = (int) config('ai.limits.daily_quizzes', 5);
        $usedToday = $user->aiUsageLogs()
            ->where('type', 'quiz')
            ->where('created_at', '>=', now()->startOfDay())
            ->count();

        return Inertia::render('Quizzes/Index', [
            'courses' => $courses,
            'quizzes' => $quizzes,
            'remainingQuizzes' => max(0, $dailyLimit - $usedToday),
            'dailyLimit' => $dailyLimit,
        ]);
    }

    public function storeFromCourse(
        StoreQuizRequest $request,
        QuizGenerator $generator,
        UsageLimiter $limiter,
    ): RedirectResponse {
        $courseId = $request->validated('course_id');
        if (! $courseId) {
            return back()->withErrors(['course_id' => 'يرجى اختيار المقرر أولاً.']);
        }

        $course = Course::findOrFail($courseId);
        Gate::authorize('view', $course);

        $user = $request->user();
        if (! $limiter->canGenerateQuiz($user)) {
            return back()->with('error', 'وصلت للحد اليومي لتوليد الامتحانات (5 امتحانات يومياً).');
        }

        $docsQuery = $course->documents()
            ->where('user_id', $user->id)
            ->where('status', 'ready');

        $documentId = $request->validated('document_id');
        if ($documentId) {
            $docsQuery->where('id', $documentId);
        }

        $documents = $docsQuery->get();
        if ($documents->isEmpty()) {
            return back()->with('error', 'لا توجد ملفات جاهزة في هذا المقرر لتوليد الامتحان.');
        }

        $title = $documentId
            ? "امتحان: {$documents->first()->title}"
            : "امتحان شامل: {$course->name}";

        try {
            $quiz = $generator->generateFromDocuments(
                $user,
                $documents,
                $title,
                (int) $request->validated('question_count'),
                (string) $request->validated('difficulty'),
                (string) ($request->validated('question_type') ?? 'mcq'),
                $request->validated('from_page'),
                $request->validated('to_page'),
            );
        } catch (Throwable $e) {
            return back()->with('error', $e->getMessage());
        }

        return to_route('quizzes.show', $quiz)
            ->with('success', 'تم توليد الامتحان بنجاح. بالتوفيق!');
    }

    public function store(
        StoreQuizRequest $request,
        Document $document,
        QuizGenerator $generator,
        UsageLimiter $limiter,
    ): RedirectResponse {
        Gate::authorize('view', $document);

        if ($document->status !== 'ready') {
            return back()->with('error', 'يجب أن تكتمل معالجة الملف أولاً قبل توليد الامتحان.');
        }

        $user = $request->user();
        if (! $limiter->canGenerateQuiz($user)) {
            return back()->with('error', 'وصلت للحد اليومي لتوليد الامتحانات (5 امتحانات يومياً).');
        }

        try {
            $quiz = $generator->generate(
                $user,
                $document,
                (int) $request->validated('question_count'),
                (string) $request->validated('difficulty'),
                (string) ($request->validated('question_type') ?? 'mcq'),
                $request->validated('from_page'),
                $request->validated('to_page'),
            );
        } catch (Throwable $e) {
            return back()->with('error', $e->getMessage());
        }

        return to_route('quizzes.show', $quiz)
            ->with('success', 'تم توليد الامتحان بنجاح. بالتوفيق!');
    }

    public function show(Request $request, Quiz $quiz): Response
    {
        Gate::authorize('view', $quiz);

        $quiz->load([
            'document:id,title,course_id',
            'questions' => fn ($query) => $query->select('id', 'quiz_id', 'type', 'question', 'options', 'page_number')->orderBy('id'),
        ]);

        $draftAttempt = QuizAttempt::query()
            ->where('quiz_id', $quiz->id)
            ->where('user_id', $request->user()->id)
            ->whereNull('submitted_at')
            ->latest('id')
            ->first();

        return Inertia::render('Quizzes/Take', [
            'quiz' => $quiz,
            'draftAnswers' => $draftAttempt?->answers ?? [],
        ]);
    }
}
