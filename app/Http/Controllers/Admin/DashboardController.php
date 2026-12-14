<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AiUsageLog;
use App\Models\Document;
use App\Models\Message;
use App\Models\User;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(): Response
    {
        $monthStart = now()->startOfMonth();

        $monthlyAggregates = AiUsageLog::query()
            ->where('created_at', '>=', $monthStart)
            ->selectRaw('COALESCE(SUM(input_tokens + output_tokens), 0) as total_tokens, COALESCE(SUM(cost_usd), 0) as total_cost')
            ->first();

        $byType = AiUsageLog::query()
            ->where('created_at', '>=', $monthStart)
            ->selectRaw('type, COUNT(*) as calls, COALESCE(SUM(input_tokens + output_tokens), 0) as tokens, COALESCE(SUM(cost_usd), 0) as cost_usd')
            ->groupBy('type')
            ->get()
            ->map(fn ($row) => [
                'type' => $row->type,
                'calls' => (int) $row->calls,
                'tokens' => (int) $row->tokens,
                'cost_usd' => (float) $row->cost_usd,
            ]);

        return Inertia::render('Admin/Dashboard', [
            'metrics' => [
                'active_users' => User::where('is_active', true)->count(),
                'total_users' => User::count(),
                'total_documents' => Document::count(),
                'failed_documents' => Document::where('status', 'failed')->count(),
                'total_messages' => Message::where('role', 'user')->count(),
                'monthly_tokens' => (int) ($monthlyAggregates->total_tokens ?? 0),
                'monthly_cost_usd' => round((float) ($monthlyAggregates->total_cost ?? 0), 4),
            ],
            'monthlyByType' => $byType,
        ]);
    }
}
