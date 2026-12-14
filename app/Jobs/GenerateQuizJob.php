<?php

namespace App\Jobs;

use App\Models\Document;
use App\Models\User;
use App\Services\Ai\QuizGenerator;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class GenerateQuizJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public int $timeout = 180;

    public function __construct(
        public readonly User $user,
        public readonly Document $document,
        public readonly int $questionCount = 10,
        public readonly string $difficulty = 'medium',
        public readonly string $questionType = 'mcq',
        public readonly ?int $fromPage = null,
        public readonly ?int $toPage = null,
    ) {}

    public function handle(QuizGenerator $generator): void
    {
        $generator->generate(
            $this->user,
            $this->document,
            $this->questionCount,
            $this->difficulty,
            $this->questionType,
            $this->fromPage,
            $this->toPage,
        );
    }
}
