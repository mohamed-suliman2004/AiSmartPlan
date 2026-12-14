import { QuizQuestionCard } from '@/components/quiz-question-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type QuizItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowRight, CheckCheck, ChevronLeft, ChevronRight, List, Rows3 } from 'lucide-react';
import { useState } from 'react';

interface QuizzesTakeProps {
    quiz: QuizItem & {
        document: {
            id: number;
            title: string;
            course_id: number;
        };
    };
    draftAnswers: Record<string, number | string | null>;
}

const DIFFICULTY_LABELS: Record<QuizItem['difficulty'], string> = {
    easy: 'سهل',
    medium: 'متوسط',
    hard: 'صعب',
};

function getCsrfToken(): string {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
}

export default function QuizzesTake({ quiz, draftAnswers }: QuizzesTakeProps) {
    const questions = quiz.questions ?? [];
    const [answers, setAnswers] = useState<Record<string, number | string | null>>(draftAnswers ?? {});
    const [viewMode, setViewMode] = useState<'single' | 'all'>('single');
    const [currentIndex, setCurrentIndex] = useState(0);
    const [submitting, setSubmitting] = useState(false);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'الامتحانات', href: '/quizzes' },
        { title: quiz.document.title, href: `/documents/${quiz.document.id}` },
        { title: quiz.title, href: `/quizzes/${quiz.id}` },
    ];

    const answeredCount = questions.filter((q) => {
        const val = answers[String(q.id)];
        return val !== undefined && val !== null && val !== '';
    }).length;

    const saveDraft = (nextAnswers: Record<string, number | string | null>) => {
        void fetch(route('quizzes.attempts.store', quiz.id), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
                'X-Requested-With': 'XMLHttpRequest',
            },
            body: JSON.stringify({ answers: nextAnswers, draft: true }),
        }).catch(() => undefined);
    };

    const handleSelect = (questionId: number, value: number | string) => {
        const nextAnswers = { ...answers, [String(questionId)]: value };
        setAnswers(nextAnswers);
        saveDraft(nextAnswers);
    };

    const handleSubmit = () => {
        setSubmitting(true);
        router.post(
            route('quizzes.attempts.store', quiz.id),
            { answers },
            {
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const currentQuestion = questions[currentIndex];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={quiz.title} />

            <div dir="rtl" className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-xl font-bold">{quiz.title}</h1>
                            <Badge variant="secondary">{DIFFICULTY_LABELS[quiz.difficulty]}</Badge>
                        </div>
                        <p className="text-muted-foreground text-sm">
                            تمت الإجابة على {answeredCount} من {questions.length} سؤال
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setViewMode((m) => (m === 'single' ? 'all' : 'single'))}
                        >
                            {viewMode === 'single' ? <List className="size-4" /> : <Rows3 className="size-4" />}
                            {viewMode === 'single' ? 'عرض كل الأسئلة' : 'سؤال تلو الآخر'}
                        </Button>
                        <Button asChild size="sm" variant="outline">
                            <Link href={route('documents.show', quiz.document.id)}>
                                <ArrowRight className="size-4" />
                                العودة للملف
                            </Link>
                        </Button>
                    </div>
                </div>

                {viewMode === 'single' && currentQuestion ? (
                    <div className="space-y-4">
                        <QuizQuestionCard
                            index={currentIndex}
                            question={currentQuestion}
                            selectedOption={answers[String(currentQuestion.id)]}
                            mode="take"
                            onSelect={(optIdx) => handleSelect(currentQuestion.id, optIdx)}
                        />

                        <div className="flex items-center justify-between gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={currentIndex === 0}
                                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                            >
                                <ChevronRight className="size-4" />
                                السابق
                            </Button>

                            {currentIndex < questions.length - 1 ? (
                                <Button type="button" onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}>
                                    التالي
                                    <ChevronLeft className="size-4" />
                                </Button>
                            ) : (
                                <Button type="button" onClick={handleSubmit} disabled={submitting}>
                                    <CheckCheck className="size-4" />
                                    {submitting ? 'جاري التصحيح...' : 'تسليم الامتحان'}
                                </Button>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {questions.map((q, idx) => (
                            <QuizQuestionCard
                                key={q.id}
                                index={idx}
                                question={q}
                                selectedOption={answers[String(q.id)]}
                                mode="take"
                                onSelect={(optIdx) => handleSelect(q.id, optIdx)}
                            />
                        ))}

                        <div className="flex justify-end pt-2">
                            <Button type="button" size="lg" onClick={handleSubmit} disabled={submitting}>
                                <CheckCheck className="size-4" />
                                {submitting ? 'جاري التصحيح...' : 'تسليم الامتحان'}
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
