<?php

namespace App\Services\Ai;

use App\Models\Document;
use App\Models\Summary;
use App\Models\User;
use App\Services\Usage\UsageLimiter;
use RuntimeException;

class SummaryGenerator
{
    public function __construct(
        private readonly LlmClient $llm,
        private readonly UsageLimiter $limiter,
    ) {}

    public function generate(User $user, Document $document, string $length = 'detailed'): Summary
    {
        $chunks = $document->chunks()
            ->orderBy('chunk_index')
            ->get(['page_number', 'content']);

        if ($chunks->isEmpty()) {
            throw new RuntimeException('لا توجد نصوص مستخرجة لهذا الملف بعد.');
        }

        // Keep context within safe bounds while covering the whole document
        $contentBlocks = [];
        $charCount = 0;
        $maxChars = $length === 'short' ? 35_000 : 80_000;

        foreach ($chunks as $chunk) {
            $block = "[صفحة {$chunk->page_number}]\n{$chunk->content}";
            if ($charCount + mb_strlen($block) > $maxChars && $contentBlocks !== []) {
                break;
            }
            $contentBlocks[] = $block;
            $charCount += mb_strlen($block);
        }

        $joinedContent = implode("\n\n---\n\n", $contentBlocks);

        $styleInstruction = $length === 'short'
            ? 'اكتب ملخصاً قصيراً ومركزاً في نقاط رئيسية سريعة مع أهم المصطلحات فقط (مناسب للمراجعة السريعة).'
            : 'اكتب ملخصاً مفصلاً ومنظماً بصيغة Markdown يشمل: عناوين رئيسية وفرعية، شرحاً واضحاً لكل فكرة، نقاطاً رئيسية، وقسماً خاصاً بأهم المصطلحات والتعريفات.';

        $systemPrompt = <<<PROMPT
أنت مساعد مذاكرة أكاديمي متخصص في تلخيص المقررات الدراسية.
{$styleInstruction}
القواعد:
- اعتمد فقط على محتوى الملف المرفق.
- اكتب بنفس لغة الملف (عربي أو إنجليزي).
- استخدم تنسيق Markdown النظيف (عناوين، قوائم نقطية، خط عريض للمصطلحات).
- لا تخترع معلومات غير موجودة في النص.
PROMPT;

        $model = $length === 'detailed'
            ? $this->llm->resolveModel('summary')
            : $this->llm->resolveModel('chat');

        $result = $this->llm->complete(
            $systemPrompt,
            [['role' => 'user', 'content' => "لخّص المحتوى التالي للملف «{$document->title}»:\n\n{$joinedContent}"]],
            $model,
            $length === 'detailed' ? 4096 : 1536,
        );

        $this->limiter->log(
            $user,
            'summary',
            $result['model'],
            $result['input_tokens'],
            $result['output_tokens'],
        );

        return Summary::updateOrCreate(
            ['document_id' => $document->id, 'length' => $length],
            ['content' => trim($result['content'])],
        );
    }
}
