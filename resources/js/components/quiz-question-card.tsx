import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { type EssayGradeFeedback, type QuizQuestionItem } from '@/types';
import { Link } from '@inertiajs/react';
import { BookOpen, CheckCircle2, XCircle } from 'lucide-react';

interface QuizQuestionCardProps {
    index: number;
    question: QuizQuestionItem;
    selectedOption: number | string | null | undefined;
    mode: 'take' | 'review';
    documentId?: number;
    essayFeedback?: EssayGradeFeedback;
    onSelect?: (value: number | string) => void;
}

const TYPE_LABELS: Record<QuizQuestionItem['type'], string> = {
    mcq: 'اختيار من متعدد',
    true_false: 'صح / خطأ',
    essay: 'مقالي',
};

export function QuizQuestionCard({
    index,
    question,
    selectedOption,
    mode,
    documentId,
    essayFeedback,
    onSelect,
}: QuizQuestionCardProps) {
    const isReview = mode === 'review';
    const isEssay = question.type === 'essay';
    const isCorrect = isReview
        ? isEssay
            ? Boolean(essayFeedback?.correct)
            : selectedOption !== null && selectedOption !== undefined && Number(selectedOption) === question.correct_index
        : false;

    return (
        <Card>
            <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <CardTitle className="text-base leading-relaxed font-semibold">
                        <span className="text-muted-foreground ml-1.5">س{index + 1}.</span>
                        {question.question}
                    </CardTitle>
                    <div className="flex items-center gap-1.5">
                        <Badge variant="outline">{TYPE_LABELS[question.type]}</Badge>
                        {isReview && (!isEssay || essayFeedback) && (
                            <Badge variant={isCorrect ? 'default' : 'destructive'} className="gap-1">
                                {isCorrect ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
                                {isCorrect ? 'إجابة صحيحة' : 'إجابة خاطئة'}
                            </Badge>
                        )}
                    </div>
                </div>
            </CardHeader>

            <CardContent className="space-y-3">
                {isEssay ? (
                    <div className="space-y-2">
                        {isReview ? (
                            <div className="bg-background rounded-lg border p-3 text-sm">
                                <p className="text-muted-foreground mb-1 text-xs font-medium">إجابتك:</p>
                                <p className="whitespace-pre-wrap">
                                    {typeof selectedOption === 'string' && selectedOption.trim() !== ''
                                        ? selectedOption
                                        : 'لم تكتب إجابة لهذا السؤال.'}
                                </p>
                            </div>
                        ) : (
                            <textarea
                                rows={4}
                                value={typeof selectedOption === 'string' ? selectedOption : ''}
                                onChange={(e) => onSelect?.(e.target.value)}
                                placeholder="اكتب إجابتك المقالية هنا..."
                                className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-hidden"
                            />
                        )}
                    </div>
                ) : (
                    <div className="space-y-2">
                        {question.options.map((option, optIdx) => {
                            const isSelected = selectedOption !== null && selectedOption !== undefined && Number(selectedOption) === optIdx;
                            const isRightOption = isReview && question.correct_index === optIdx;
                            const isWrongSelection = isReview && isSelected && question.correct_index !== optIdx;

                            let optionClasses = 'border-border hover:bg-muted/50';
                            if (isReview) {
                                if (isRightOption) {
                                    optionClasses = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                                } else if (isWrongSelection) {
                                    optionClasses = 'border-destructive bg-destructive/10 text-destructive';
                                }
                            } else if (isSelected) {
                                optionClasses = 'border-primary bg-primary/10 font-medium';
                            }

                            return (
                                <button
                                    key={optIdx}
                                    type="button"
                                    disabled={isReview}
                                    onClick={() => onSelect?.(optIdx)}
                                    className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-right text-sm transition-colors ${optionClasses} ${
                                        isReview ? 'cursor-default' : 'cursor-pointer'
                                    }`}
                                >
                                    <span>{option}</span>
                                    {isReview && isRightOption && <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />}
                                    {isReview && isWrongSelection && <XCircle className="text-destructive size-4 shrink-0" />}
                                </button>
                            );
                        })}
                    </div>
                )}

                {isReview && (
                    <div className="bg-muted/50 space-y-2 rounded-lg border p-3 text-sm">
                        {essayFeedback?.feedback && (
                            <p className="leading-relaxed">
                                <span className="font-semibold">التقييم: </span>
                                {essayFeedback.feedback}
                            </p>
                        )}
                        <p className="leading-relaxed">
                            <span className="font-semibold">{isEssay ? 'الإجابة النموذجية: ' : 'الشرح: '}</span>
                            {question.explanation}
                        </p>
                        {documentId ? (
                            <Link
                                href={`${route('documents.show', documentId)}?page=${question.page_number}`}
                                className="text-primary inline-flex items-center gap-1 text-xs font-medium hover:underline"
                            >
                                <BookOpen className="size-3.5" />
                                مراجعة الصفحة {question.page_number} في الملف
                            </Link>
                        ) : (
                            <span className="text-muted-foreground text-xs">المرجع: صفحة {question.page_number}</span>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
