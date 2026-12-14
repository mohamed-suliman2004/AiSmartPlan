<?php

namespace App\Services\Pdf;

use Smalot\PdfParser\Parser;

class PdfTextExtractor
{
    public function __construct(
        private readonly Parser $parser = new Parser,
    ) {}

    /**
     * Extract text page-by-page from a PDF file.
     *
     * @return array{page_count: int, pages: array<int, string>}
     */
    public function extract(string $filePath): array
    {
        $pdf = $this->parser->parseFile($filePath);
        $rawPages = $pdf->getPages();
        $pageCount = count($rawPages);

        $pages = [];
        foreach ($rawPages as $index => $page) {
            $pageNumber = $index + 1;
            $text = trim(preg_replace('/\s+/u', ' ', $page->getText()) ?? '');

            if ($text !== '') {
                $pages[$pageNumber] = $text;
            }
        }

        return [
            'page_count' => $pageCount,
            'pages' => $pages,
        ];
    }
}
