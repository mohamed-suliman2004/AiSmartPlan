<?php

namespace App\Http\Controllers;

use App\Services\Usage\UsageLimiter;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request, UsageLimiter $limiter): Response
    {
        $user = $request->user();

        $stats = [
            'courses_count' => $user->courses()->count(),
            'documents_count' => $user->documents()->count(),
            'conversations_count' => $user->conversations()->count(),
            'quizzes_count' => $user->quizzes()->count(),
        ];

        $recentDocuments = $user->documents()
            ->with('course:id,name,color')
            ->latest()
            ->take(5)
            ->get(['id', 'course_id', 'title', 'status', 'page_count', 'created_at']);

        $recentConversations = $user->conversations()
            ->with('course:id,name,color')
            ->latest('updated_at')
            ->take(5)
            ->get(['id', 'course_id', 'title', 'updated_at']);

        $scoreHistory = $user->quizAttempts()
            ->with('quiz:id,title')
            ->whereNotNull('submitted_at')
            ->orderBy('submitted_at')
            ->take(15)
            ->get()
            ->map(fn ($attempt) => [
                'id' => $attempt->id,
                'quiz_title' => $attempt->quiz?->title ?? 'امتحان',
                'score' => $attempt->score,
                'total' => $attempt->total,
                'percentage' => $attempt->total > 0 ? (int) round(($attempt->score / $attempt->total) * 100) : 0,
                'date' => $attempt->submitted_at?->format('Y-m-d'),
            ]);

        $todayStart = now()->startOfDay();
        $usedQuizzes = $user->aiUsageLogs()
            ->where('type', 'quiz')
            ->where('created_at', '>=', $todayStart)
            ->count();
        $usedSummaries = $user->aiUsageLogs()
            ->where('type', 'summary')
            ->where('created_at', '>=', $todayStart)
            ->count();

        $dailyQuizzes = (int) config('ai.limits.daily_quizzes', 5);
        $dailySummaries = (int) config('ai.limits.daily_summaries', 5);

        return Inertia::render('dashboard', [
            'stats' => $stats,
            'recentDocuments' => $recentDocuments,
            'recentConversations' => $recentConversations,
            'scoreHistory' => $scoreHistory,
            'usage' => [
                'messages_remaining' => $limiter->remainingMessages($user),
                'messages_limit' => $limiter->dailyMessageLimit($user),
                'quizzes_remaining' => max(0, $dailyQuizzes - $usedQuizzes),
                'quizzes_limit' => $dailyQuizzes,
                'summaries_remaining' => max(0, $dailySummaries - $usedSummaries),
                'summaries_limit' => $dailySummaries,
            ],
        ]);
    }
}
