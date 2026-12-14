<?php

namespace App\Services\Ai;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class GeminiClient implements LlmClient
{
    private const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

    public function resolveModel(string $purpose = 'chat'): string
    {
        return match ($purpose) {
            'summary' => (string) config('ai.gemini.summary_model'),
            'quiz' => (string) config('ai.gemini.quiz_model'),
            default => (string) config('ai.gemini.chat_model'),
        };
    }

    public function streamMessage(
        string $systemPrompt,
        array $messages,
        callable $onDelta,
        ?string $model = null,
    ): array {
        $resolvedModel = $model ?? $this->resolveModel('chat');
        $maxTokens = (int) config('ai.gemini.max_tokens', 2048);

        $response = Http::withHeaders(['x-goog-api-key' => $this->apiKey()])
            ->timeout(120)
            ->withOptions(['stream' => true])
            ->post(
                self::BASE_URL."/{$resolvedModel}:streamGenerateContent?alt=sse",
                $this->buildPayload($systemPrompt, $messages, $maxTokens),
            );

        if ($response->failed()) {
            throw new RuntimeException(
                'فشل الاتصال بخدمة Gemini (HTTP '.$response->status().'): '.$response->body()
            );
        }

        $body = $response->toPsrResponse()->getBody();
        $buffer = '';
        $fullText = '';
        $inputTokens = 0;
        $outputTokens = 0;

        while (! $body->eof()) {
            $chunk = $body->read(1024);
            if ($chunk === '') {
                continue;
            }

            $buffer .= $chunk;

            while (($newlinePos = strpos($buffer, "\n")) !== false) {
                $line = trim(substr($buffer, 0, $newlinePos));
                $buffer = substr($buffer, $newlinePos + 1);

                if (! str_starts_with($line, 'data:')) {
                    continue;
                }

                $event = json_decode(trim(substr($line, 5)), true);
                if (! is_array($event)) {
                    continue;
                }

                foreach ($event['candidates'][0]['content']['parts'] ?? [] as $part) {
                    $delta = (string) ($part['text'] ?? '');
                    if ($delta !== '') {
                        $fullText .= $delta;
                        $onDelta($delta);
                    }
                }

                if (isset($event['usageMetadata'])) {
                    $inputTokens = (int) ($event['usageMetadata']['promptTokenCount'] ?? $inputTokens);
                    $outputTokens = (int) ($event['usageMetadata']['candidatesTokenCount'] ?? $outputTokens);
                }
            }
        }

        return [
            'content' => $fullText,
            'input_tokens' => $inputTokens,
            'output_tokens' => $outputTokens,
            'model' => $resolvedModel,
        ];
    }

    public function complete(
        string $systemPrompt,
        array $messages,
        ?string $model = null,
        ?int $maxTokens = null,
    ): array {
        $resolvedModel = $model ?? $this->resolveModel('chat');
        $resolvedMaxTokens = $maxTokens ?? (int) config('ai.gemini.max_tokens', 2048);

        $response = Http::withHeaders(['x-goog-api-key' => $this->apiKey()])
            ->timeout(120)
            ->acceptJson()
            ->post(
                self::BASE_URL."/{$resolvedModel}:generateContent",
                $this->buildPayload($systemPrompt, $messages, $resolvedMaxTokens),
            );

        if ($response->failed()) {
            throw new RuntimeException(
                'فشل الاتصال بخدمة Gemini (HTTP '.$response->status().'): '.$response->body()
            );
        }

        $payload = $response->json();
        $parts = $payload['candidates'][0]['content']['parts'] ?? [];

        return [
            'content' => collect($parts)->pluck('text')->implode(''),
            'input_tokens' => (int) ($payload['usageMetadata']['promptTokenCount'] ?? 0),
            'output_tokens' => (int) ($payload['usageMetadata']['candidatesTokenCount'] ?? 0),
            'model' => $resolvedModel,
        ];
    }

    private function apiKey(): string
    {
        $apiKey = (string) config('ai.gemini.api_key');

        if ($apiKey === '') {
            throw new RuntimeException('مفتاح Google Gemini غير مضبوط في الإعدادات (GEMINI_API_KEY).');
        }

        return $apiKey;
    }

    /**
     * Gemini calls the assistant role "model" and takes the system prompt separately.
     *
     * @param  list<array{role: string, content: string}>  $messages
     * @return array<string, mixed>
     */
    private function buildPayload(string $systemPrompt, array $messages, int $maxTokens): array
    {
        return [
            'system_instruction' => [
                'parts' => [['text' => $systemPrompt]],
            ],
            'contents' => array_map(fn (array $msg) => [
                'role' => $msg['role'] === 'assistant' ? 'model' : 'user',
                'parts' => [['text' => $msg['content']]],
            ], $messages),
            'generationConfig' => [
                'maxOutputTokens' => $maxTokens,
            ],
        ];
    }
}
