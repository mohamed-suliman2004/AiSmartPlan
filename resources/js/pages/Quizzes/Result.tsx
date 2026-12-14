import { QuizQuestionCard } from '@/components/quiz-question-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type EssayGradeFeedback, type QuizAttemptItem, type QuizItem } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { ArrowRight, RotateCcw, Trophy } from 'lucide-react';

interface QuizzesResultProps {
    attempt: QuizAttemptItem & {
        quiz: QuizItem & {
            document: {
                id: number;
                title: string;
                course_id: number;
            };
        };
    };
}

export default function QuizzesResult({ attempt }: QuizzesResultProps) {
    const { quiz } = attempt;
    const questions = quiz.questions ?? [];
    const percentage = attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'المقررات', href: '/courses' },
        { title: quiz.document.title, href: `/documents/${quiz.document.id}` },
        { title: 'نتيجة الامتحان', href: `/attempts/${attempt.id}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`نتيجة: ${quiz.title}`} />

            <div dir="rtl" className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:p-6">
                <Card>
                    <CardHeader>
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="bg-primary/10 text-primary rounded-full p-3">
                                    <Trophy className="size-6" />
                                </div>
                                <div>
                                    <CardTitle className="text-xl">{quiz.title}</CardTitle>
                                    <p className="text-muted-foreground mt-1 text-sm">
                                        درجتك النهائية: <span className="text-foreground font-bold">{attempt.score}</span> من{' '}
                                        <span className="text-foreground font-bold">{attempt.total}</span>
                                    </p>
                                </div>
                            </div>

                            <Badge variant={percentage >= 60 ? 'default' : 'destructive'} className="px-3 py-1 text-base">
                                {percentage}%
                            </Badge>
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-wrap gap-2">
                        <Button asChild size="sm">
                            <Link href={route('quizzes.show', quiz.id)}>
                                <RotateCcw className="size-4" />
                                إعادة نفس الامتحان
                            </Link>
                        </Button>
                        <Button asChild size="sm" variant="outline">
                            <Link href={route('documents.show', quiz.document.id)}>
                                <ArrowRight className="size-4" />
                                العودة للملف لتوليد امتحان جديد
                            </Link>
                        </Button>
                    </CardContent>
                </Card>

                <div className="space-y-4">
                    <h2 className="text-lg font-semibold">مراجعة الإجابات والشرح</h2>
                    {questions.map((q, idx) => {
                        const rawAnswer = attempt.answers?.[String(q.id)];
                        const selected = typeof rawAnswer === 'number' || typeof rawAnswer === 'string' ? rawAnswer : null;
                        const feedbackMap = attempt.answers?._feedback as Record<string, EssayGradeFeedback> | undefined;

                        return (
                            <QuizQuestionCard
                                key={q.id}
                                index={idx}
                                question={q}
                                selectedOption={selected}
                                essayFeedback={feedbackMap?.[String(q.id)]}
                                mode="review"
                                documentId={quiz.document.id}
                            />
                        );
                    })}
                </div>
            </div>
        </AppLayout>
    );
}
