<?php

namespace App\Providers;

use App\Models\User;
use App\Services\Ai\GeminiClient;
use App\Services\Ai\LlmClient;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use InvalidArgumentException;
use Pgvector\Laravel\Schema as PgvectorSchema;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // The only place that knows which LLM provider is in use.
        $this->app->bind(LlmClient::class, fn ($app) => match (config('ai.provider')) {
            'gemini' => $app->make(GeminiClient::class),
            default => throw new InvalidArgumentException(
                'مزود الذكاء الاصطناعي غير مدعوم: '.config('ai.provider')
            ),
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        PgvectorSchema::register();

        Gate::define('admin', fn (User $user): bool => $user->isAdmin());
    }
}
