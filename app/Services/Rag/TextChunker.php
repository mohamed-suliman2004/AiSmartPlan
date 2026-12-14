<?php

namespace App\Services\Rag;

class TextChunker
{
    /**
     * Split extracted pages into overlapping chunks while preserving starting page numbers.
     *
     * @param  array<int, string>  $pages  1-indexed map of page_number => text
     * @return list<array{chunk_index: int, page_number: int, content: string, token_count: int}>
     */
    public function chunk(array $pages, int $targetTokens = 800, int $overlapTokens = 100): array
    {
        $words = [];
        foreach ($pages as $pageNumber => $text) {
            $pageWords = preg_split('/\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY);
            if (! $pageWords) {
                continue;
            }

            foreach ($pageWords as $word) {
                $words[] = [
                    'word' => $word,
                    'page' => (int) $pageNumber,
                    'tokens' => $this->estimateWordTokens($word),
                ];
            }
        }

        if ($words === []) {
            return [];
        }

        $chunks = [];
        $totalWords = count($words);
        $startIndex = 0;
        $chunkIndex = 0;

        while ($startIndex < $totalWords) {
            $currentTokens = 0;
            $endIndex = $startIndex;
            $chunkWords = [];

            while ($endIndex < $totalWords) {
                $wordTokens = $words[$endIndex]['tokens'];

                if ($chunkWords !== [] && ($currentTokens + $wordTokens) > $targetTokens) {
                    break;
                }

                $chunkWords[] = $words[$endIndex]['word'];
                $currentTokens += $wordTokens;
                $endIndex++;
            }

            $chunks[] = [
                'chunk_index' => $chunkIndex++,
                'page_number' => $words[$startIndex]['page'],
                'content' => implode(' ', $chunkWords),
                'token_count' => $currentTokens,
            ];

            if ($endIndex >= $totalWords) {
                break;
            }

            $overlapCount = 0;
            $nextStart = $endIndex;
            while ($nextStart > $startIndex + 1 && $overlapCount < $overlapTokens) {
                $nextStart--;
                $overlapCount += $words[$nextStart]['tokens'];
            }

            $startIndex = max($startIndex + 1, $nextStart);
        }

        return $chunks;
    }

    /**
     * Approximate token count for mixed Arabic/English text.
     */
    public function estimateTokens(string $text): int
    {
        $words = preg_split('/\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY);
        if (! $words) {
            return 0;
        }

        $tokens = 0;
        foreach ($words as $word) {
            $tokens += $this->estimateWordTokens($word);
        }

        return $tokens;
    }

    private function estimateWordTokens(string $word): int
    {
        $length = mb_strlen($word, 'UTF-8');

        return max(1, (int) ceil($length / 3.2));
    }
}
