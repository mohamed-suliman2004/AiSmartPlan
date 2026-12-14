<?php

namespace App\Services\Usage;

use App\Models\AiUsageLog;
use App\Models\User;

class UsageLimiter
{
    public function dailyMessageLimit(User $user): int
    {
        return $user->daily_message_limit ?: (int) config('ai.limits.daily_messages', 50);
    }

    public function usedMessagesToday(User $user): int
    {
        return AiUsageLog::query()
            ->where('user_id', $user->id)
            ->where('type', 'chat')
            ->where('created_at', '>=', now()->startOfDay())
            ->count();
    }

    public function remainingMessages(User $user): int
    {
        return max(0, $this->dailyMessageLimit($user) - $this->usedMessagesToday($user));
    }

    public function canSendMessage(User $user): bool
    {
        return $this->remainingMessages($user) > 0;
    }

    public function canGenerateQuiz(User $user): bool
    {
        $limit = (int) config('ai.limits.daily_quizzes', 5);
        $used = AiUsageLog::query()
            ->where('user_id', $user->id)
            ->where('type', 'quiz')
            ->where('created_at', '>=', now()->startOfDay())
            ->count();

        return $used < $limit;
    }

    public function canGenerateSummary(User $user): bool
    {
        $limit = (int) config('ai.limits.daily_summaries', 5);
        $used = AiUsageLog::query()
            ->where('user_id', $user->id)
            ->where('type', 'summary')
            ->where('created_at', '>=', now()->startOfDay())
            ->count();

        return $used < $limit;
    }

    public function log(
        User $user,
        string $type,
        string $model,
        int $inputTokens,
        int $outputTokens,
    ): AiUsageLog {
        return AiUsageLog::create([
            'user_id' => $user->id,
            'type' => $type,
            'model' => $model,
            'input_tokens' => $inputTokens,
            'output_tokens' => $outputTokens,
            'cost_usd' => $this->estimateCostUsd($model, $inputTokens, $outputTokens),
        ]);
    }

    private function estimateCostUsd(string $model, int $inputTokens, int $outputTokens): float
    {
        if (str_contains($model, 'voyage')) {
            return round(($inputTokens / 1_000_000) * 0.06, 6);
        }

        // Gemini runs on the free tier.
        return 0.0;
    }
}
