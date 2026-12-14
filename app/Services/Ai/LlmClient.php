<?php

namespace App\Services\Ai;

/**
 * Contract for any large language model provider (Gemini today, others later).
 *
 * Controllers and services depend on this interface only, so switching providers
 * means adding one implementation and changing the binding in AppServiceProvider.
 */
interface LlmClient
{
    /**
     * Resolve the model name configured for a given purpose.
     *
     * @param  'chat'|'summary'|'quiz'  $purpose
     */
    public function resolveModel(string $purpose = 'chat'): string;

    /**
     * Stream a response and invoke $onDelta for each text chunk as it arrives.
     *
     * @param  list<array{role: string, content: string}>  $messages
     * @param  callable(string): void  $onDelta
     * @return array{content: string, input_tokens: int, output_tokens: int, model: string}
     */
    public function streamMessage(
        string $systemPrompt,
        array $messages,
        callable $onDelta,
        ?string $model = null,
    ): array;

    /**
     * Send a request and return the full response at once (summaries, quizzes, grading).
     *
     * @param  list<array{role: string, content: string}>  $messages
     * @return array{content: string, input_tokens: int, output_tokens: int, model: string}
     */
    public function complete(
        string $systemPrompt,
        array $messages,
        ?string $model = null,
        ?int $maxTokens = null,
    ): array;
}
