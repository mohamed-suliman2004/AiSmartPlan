<?php

use App\Services\Rag\TextChunker;

test('text chunker splits multi-page text with overlap and preserves starting page numbers', function () {
    $chunker = new TextChunker;

    $pages = [
        1 => implode(' ', array_fill(0, 60, 'كلمة')),
        2 => implode(' ', array_fill(0, 60, 'database')),
        3 => implode(' ', array_fill(0, 60, 'نظام')),
    ];

    $chunks = $chunker->chunk($pages, targetTokens: 120, overlapTokens: 20);

    expect($chunks)->not->toBeEmpty();
    expect($chunks[0]['chunk_index'])->toBe(0);
    expect($chunks[0]['page_number'])->toBe(1);
    expect($chunks[0]['token_count'])->toBeLessThanOrEqual(120);

    $lastChunk = end($chunks);
    expect($lastChunk['page_number'])->toBeGreaterThanOrEqual(2);
});

test('text chunker returns empty array when pages have no words', function () {
    $chunker = new TextChunker;

    expect($chunker->chunk([1 => '   ', 2 => '']))->toBe([]);
});
