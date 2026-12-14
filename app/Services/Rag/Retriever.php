<?php

namespace App\Services\Rag;

use App\Models\DocumentChunk;
use App\Services\Ai\VoyageClient;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Pgvector\Laravel\Vector;

class Retriever
{
    public function __construct(
        private readonly VoyageClient $voyage,
    ) {}

    /**
     * Embed the query and retrieve the top-K most relevant chunks across the given documents.
     *
     * @param  list<int>  $documentIds
     * @return array{chunks: Collection<int, object>, total_tokens: int, model: string}
     */
    public function retrieve(string $query, array $documentIds, ?int $limit = null): array
    {
        $topK = $limit ?? (int) config('ai.rag.top_k', 6);

        if ($documentIds === []) {
            return [
                'chunks' => collect(),
                'total_tokens' => 0,
                'model' => (string) config('ai.voyage.model', 'voyage-3.5'),
            ];
        }

        $embedResult = $this->voyage->embed([$query], 'query');
        $queryVector = $embedResult['embeddings'][0] ?? [];

        if ($queryVector === []) {
            return [
                'chunks' => collect(),
                'total_tokens' => $embedResult['total_tokens'],
                'model' => $embedResult['model'],
            ];
        }

        if (DB::getDriverName() === 'pgsql') {
            $chunks = $this->retrievePostgres($queryVector, $documentIds, $topK);
        } else {
            $chunks = $this->retrieveFallback($queryVector, $documentIds, $topK);
        }

        return [
            'chunks' => $chunks,
            'total_tokens' => $embedResult['total_tokens'],
            'model' => $embedResult['model'],
        ];
    }

    /**
     * @param  list<float>  $queryVector
     * @param  list<int>  $documentIds
     * @return Collection<int, object>
     */
    private function retrievePostgres(array $queryVector, array $documentIds, int $limit): Collection
    {
        $vectorLiteral = (string) new Vector($queryVector);
        $placeholders = implode(',', array_fill(0, count($documentIds), '?'));

        $sql = "
            SELECT
                dc.id,
                dc.document_id,
                d.title AS document_title,
                dc.page_number,
                dc.content,
                1 - (dc.embedding <=> ?::vector) AS similarity
            FROM document_chunks dc
            INNER JOIN documents d ON d.id = dc.document_id
            WHERE dc.document_id IN ({$placeholders})
              AND dc.embedding IS NOT NULL
            ORDER BY dc.embedding <=> ?::vector
            LIMIT ?
        ";

        $bindings = array_merge([$vectorLiteral], $documentIds, [$vectorLiteral, $limit]);

        return collect(DB::select($sql, $bindings));
    }

    /**
     * Fallback cosine similarity search for SQLite-based tests.
     *
     * @param  list<float>  $queryVector
     * @param  list<int>  $documentIds
     * @return Collection<int, object>
     */
    private function retrieveFallback(array $queryVector, array $documentIds, int $limit): Collection
    {
        return DocumentChunk::query()
            ->with('document:id,title')
            ->whereIn('document_id', $documentIds)
            ->whereNotNull('embedding')
            ->get()
            ->map(function (DocumentChunk $chunk) use ($queryVector) {
                $vec = $chunk->embedding?->toArray() ?? [];
                $similarity = $this->cosineSimilarity($queryVector, $vec);

                return (object) [
                    'id' => $chunk->id,
                    'document_id' => $chunk->document_id,
                    'document_title' => $chunk->document?->title ?? '',
                    'page_number' => $chunk->page_number,
                    'content' => $chunk->content,
                    'similarity' => $similarity,
                ];
            })
            ->sortByDesc('similarity')
            ->take($limit)
            ->values();
    }

    /**
     * @param  list<float>  $a
     * @param  list<float>  $b
     */
    private function cosineSimilarity(array $a, array $b): float
    {
        $len = min(count($a), count($b));
        if ($len === 0) {
            return 0.0;
        }

        $dot = 0.0;
        $normA = 0.0;
        $normB = 0.0;

        for ($i = 0; $i < $len; $i++) {
            $dot += $a[$i] * $b[$i];
            $normA += $a[$i] * $a[$i];
            $normB += $b[$i] * $b[$i];
        }

        $denom = sqrt($normA) * sqrt($normB);

        return $denom > 0.0 ? $dot / $denom : 0.0;
    }
}
