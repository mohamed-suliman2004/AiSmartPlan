<?php

namespace App\Jobs;

use App\Models\AiUsageLog;
use App\Models\Document;
use App\Models\DocumentChunk;
use App\Services\Ai\VoyageClient;
use App\Services\Pdf\PdfTextExtractor;
use App\Services\Rag\TextChunker;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Pgvector\Laravel\Vector;
use RuntimeException;
use Throwable;

class ProcessDocumentJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 30, 60];

    public int $timeout = 300;

    public function __construct(
        public readonly Document $document,
    ) {}

    public function handle(
        PdfTextExtractor $extractor,
        TextChunker $chunker,
        VoyageClient $voyage,
    ): void {
        $document = $this->document->fresh();
        if (! $document) {
            return;
        }

        $document->update([
            'status' => 'processing',
            'progress' => 10,
            'error_message' => null,
        ]);

        $disk = (string) config('ai.storage.disk', 'local');
        $stream = Storage::disk($disk)->readStream($document->storage_path);
        if (! $stream) {
            throw new RuntimeException('تعذر قراءة ملف PDF من التخزين.');
        }

        $tempPath = tempnam(sys_get_temp_dir(), 'aisp_pdf_');
        if ($tempPath === false) {
            fclose($stream);
            throw new RuntimeException('تعذر إنشاء ملف مؤقت للمعالجة.');
        }

        try {
            $tempHandle = fopen($tempPath, 'wb');
            if ($tempHandle === false) {
                throw new RuntimeException('تعذر فتح الملف المؤقت للكتابة.');
            }
            stream_copy_to_stream($stream, $tempHandle);
            fclose($tempHandle);
            fclose($stream);

            $extracted = $extractor->extract($tempPath);
        } finally {
            if (is_resource($stream)) {
                fclose($stream);
            }
            @unlink($tempPath);
        }

        $maxPages = (int) config('ai.limits.max_document_pages', 300);
        if ($extracted['page_count'] > $maxPages) {
            $this->markPermanentFailure(
                $document,
                "عدد صفحات الملف ({$extracted['page_count']}) يتجاوز الحد الأقصى المسموح ({$maxPages} صفحة).",
                $extracted['page_count'],
            );

            return;
        }

        if ($extracted['pages'] === []) {
            $this->markPermanentFailure(
                $document,
                'الملف ممسوح ضوئياً (لا يحتوي على نص قابل للاستخراج).',
                $extracted['page_count'],
            );

            return;
        }

        $document->update([
            'page_count' => $extracted['page_count'],
            'progress' => 35,
        ]);

        $chunks = $chunker->chunk(
            $extracted['pages'],
            (int) config('ai.rag.chunk_tokens', 800),
            (int) config('ai.rag.chunk_overlap_tokens', 100),
        );

        if ($chunks === []) {
            $this->markPermanentFailure(
                $document,
                'الملف ممسوح ضوئياً (لا يحتوي على نص قابل للاستخراج).',
                $extracted['page_count'],
            );

            return;
        }

        $document->update(['progress' => 55]);

        $embedResult = $voyage->embed(array_column($chunks, 'content'), 'document');

        $document->update(['progress' => 85]);

        DB::transaction(function () use ($document, $chunks, $embedResult) {
            $document->chunks()->delete();

            $now = now();
            $rows = [];
            foreach ($chunks as $index => $chunk) {
                $embedding = $embedResult['embeddings'][$index] ?? null;

                $rows[] = [
                    'document_id' => $document->id,
                    'chunk_index' => $chunk['chunk_index'],
                    'page_number' => $chunk['page_number'],
                    'content' => $chunk['content'],
                    'token_count' => $chunk['token_count'],
                    'embedding' => $embedding ? (string) new Vector($embedding) : null,
                    'created_at' => $now,
                ];
            }

            foreach (array_chunk($rows, 100) as $batch) {
                DocumentChunk::insert($batch);
            }

            $totalTokens = $embedResult['total_tokens'];
            AiUsageLog::create([
                'user_id' => $document->user_id,
                'type' => 'embedding',
                'model' => $embedResult['model'],
                'input_tokens' => $totalTokens,
                'output_tokens' => 0,
                'cost_usd' => round(($totalTokens / 1_000_000) * 0.06, 6),
            ]);
        });

        $document->update([
            'status' => 'ready',
            'progress' => 100,
            'processed_at' => now(),
        ]);
    }

    public function failed(Throwable $exception): void
    {
        $this->document->update([
            'status' => 'failed',
            'error_message' => mb_substr($exception->getMessage(), 0, 1000),
        ]);
    }

    private function markPermanentFailure(Document $document, string $message, ?int $pageCount = null): void
    {
        $document->update([
            'page_count' => $pageCount ?? $document->page_count,
            'status' => 'failed',
            'progress' => 0,
            'error_message' => $message,
        ]);
    }
}
