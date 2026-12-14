<?php

namespace App\Jobs;

use App\Models\Document;
use App\Models\User;
use App\Services\Ai\SummaryGenerator;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class GenerateSummaryJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public int $timeout = 180;

    public function __construct(
        public readonly User $user,
        public readonly Document $document,
        public readonly string $length = 'detailed',
    ) {}

    public function handle(SummaryGenerator $generator): void
    {
        $generator->generate($this->user, $this->document, $this->length);
    }
}
