<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreMessageRequest;
use App\Models\Conversation;
use App\Models\Message;
use App\Services\Ai\LlmClient;
use App\Services\Rag\PromptBuilder;
use App\Services\Rag\Retriever;
use App\Services\Usage\UsageLimiter;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class MessageController extends Controller
{
    public function store(
        StoreMessageRequest $request,
        Conversation $conversation,
        Retriever $retriever,
        PromptBuilder $promptBuilder,
        LlmClient $llm,
        UsageLimiter $limiter,
    ): StreamedResponse|JsonResponse {
        Gate::authorize('view', $conversation);

        $user = $request->user();
        if (! $limiter->canSendMessage($user)) {
            return response()->json([
                'message' => 'وصلت للحد اليومي للرسائل. يتجدد الحد في منتصف الليل.',
            ], 429);
        }

        $question = trim((string) $request->validated('content'));
        $history = $conversation->messages()->orderBy('id')->get();

        Message::create([
            'conversation_id' => $conversation->id,
            'role' => 'user',
            'content' => $question,
        ]);

        if ($conversation->title === 'محادثة جديدة') {
            $autoTitle = mb_substr($question, 0, 60);
            if (mb_strlen($question) > 60) {
                $autoTitle .= '...';
            }
            $conversation->update(['title' => $autoTitle]);
        }

        $documentIds = $conversation->documents()->pluck('documents.id')->all();

        return response()->stream(function () use (
            $user,
            $conversation,
            $question,
            $history,
            $documentIds,
            $retriever,
            $promptBuilder,
            $llm,
            $limiter,
        ) {
            $emit = function (string $event, array $data): void {
                echo "event: {$event}\n";
                echo 'data: '.json_encode($data, JSON_UNESCAPED_UNICODE)."\n\n";
                if (ob_get_level() > 0) {
                    @ob_flush();
                }
                flush();
            };

            try {
                $retrieval = $retriever->retrieve($question, $documentIds);

                if ($retrieval['total_tokens'] > 0) {
                    $limiter->log($user, 'embedding', $retrieval['model'], $retrieval['total_tokens'], 0);
                }

                $chunks = $retrieval['chunks'];
                $sources = $chunks
                    ->map(fn (object $chunk) => [
                        'document_id' => (int) $chunk->document_id,
                        'document_title' => (string) ($chunk->document_title ?? ''),
                        'page' => (int) $chunk->page_number,
                        'chunk_id' => (int) $chunk->id,
                    ])
                    ->unique(fn (array $s) => $s['document_id'].'-'.$s['page'])
                    ->values()
                    ->all();

                $messages = $promptBuilder->buildMessages($history, $chunks, $question);

                $result = $llm->streamMessage(
                    $promptBuilder->systemPrompt(),
                    $messages,
                    function (string $delta) use ($emit): void {
                        $emit('delta', ['text' => $delta]);
                    },
                );

                $assistantMessage = Message::create([
                    'conversation_id' => $conversation->id,
                    'role' => 'assistant',
                    'content' => $result['content'],
                    'sources' => $sources,
                    'input_tokens' => $result['input_tokens'],
                    'output_tokens' => $result['output_tokens'],
                ]);

                $limiter->log(
                    $user,
                    'chat',
                    $result['model'],
                    $result['input_tokens'],
                    $result['output_tokens'],
                );

                $emit('done', [
                    'message' => $assistantMessage,
                    'sources' => $sources,
                    'conversation_title' => $conversation->fresh()->title,
                    'remaining_messages' => $limiter->remainingMessages($user),
                ]);
            } catch (Throwable $e) {
                $emit('error', [
                    'message' => 'حدث خطأ أثناء الاتصال بالذكاء الاصطناعي. يمكنك إعادة المحاولة.',
                    'detail' => app()->isLocal() ? $e->getMessage() : null,
                ]);
            }
        }, 200, [
            'Content-Type' => 'text/event-stream; charset=UTF-8',
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'X-Accel-Buffering' => 'no',
        ]);
    }
}
