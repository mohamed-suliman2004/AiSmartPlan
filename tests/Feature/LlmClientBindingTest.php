<?php

use App\Services\Ai\GeminiClient;
use App\Services\Ai\LlmClient;

test('gemini provider resolves the gemini implementation', function () {
    config()->set('ai.provider', 'gemini');

    expect(app(LlmClient::class))->toBeInstanceOf(GeminiClient::class);
});

test('unsupported provider fails loudly instead of silently picking one', function () {
    config()->set('ai.provider', 'unknown-provider');

    app(LlmClient::class);
})->throws(InvalidArgumentException::class);
