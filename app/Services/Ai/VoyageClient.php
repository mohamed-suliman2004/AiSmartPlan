<?php

namespace App\Services\Ai;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class VoyageClient
{
    private const API_URL = 'https://api.voyageai.com/v1/embeddings';

    /**
     * Generate embeddings for a list of texts in batches.
     *
     * @param  list<string>  $texts
     * @return array{embeddings: list<list<float>>, total_tokens: int, model: string}
     */
    public function embed(array $texts, string $inputType = 'document'): array
    {
        $apiKey = config('ai.voyage.api_key');
        $model = (string) config('ai.voyage.model', 'voyage-3.5');
        $batchSize = max(1, (int) config('ai.voyage.batch_size', 128));

        if (! $apiKey) {
            throw new RuntimeException('مفتاح Voyage AI غير مضبوط في الإعدادات (VOYAGE_API_KEY).');
        }

        $allEmbeddings = [];
        $totalTokens = 0;

        foreach (array_chunk($texts, $batchSize) as $batch) {
            $response = Http::withToken($apiKey)
                ->timeout(60)
                ->acceptJson()
                ->post(self::API_URL, [
                    'input' => array_values($batch),
                    'model' => $model,
                    'input_type' => $inputType,
                ]);

            if ($response->failed()) {
                throw new RuntimeException(
                    'فشل استدعاء Voyage AI (HTTP '.$response->status().'): '.$response->body()
                );
            }

            $payload = $response->json();
            $data = $payload['data'] ?? [];
            usort($data, fn (array $a, array $b) => ($a['index'] ?? 0) <=> ($b['index'] ?? 0));

            foreach ($data as $item) {
                $allEmbeddings[] = $item['embedding'];
            }

            $totalTokens += (int) ($payload['usage']['total_tokens'] ?? 0);
        }

        return [
            'embeddings' => $allEmbeddings,
            'total_tokens' => $totalTokens,
            'model' => $model,
        ];
    }
}
