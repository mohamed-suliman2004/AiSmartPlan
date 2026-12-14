import InputError from '@/components/input-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type QuizItem, type SharedData } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ClipboardList, Sparkles } from 'lucide-react';
import { FormEventHandler } from 'react';

interface CourseWithReadyDocs {
    id: number;
    name: string;
    color: string;
    documents: Array<{
        id: number;
        course_id: number;
        title: string;
        page_count: number | null;
    }>;
}

interface QuizzesIndexProps {
    courses: CourseWithReadyDocs[];
    quizzes: Array<
        QuizItem & {
            document: { id: number; title: string; course_id: number } | null;
        }
    >;
    remainingQuizzes: number;
    dailyLimit: number;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'الامتحانات', href: '/quizzes' },
];

const QUESTION_PRESETS = [5, 10, 15, 20, 25, 30];

const QUIZ_TYPES: Array<{ value: 'mcq' | 'essay' | 'true_false' | 'mixed'; label: string; desc: string }> = [
    { value: 'mcq', label: 'اختيار من متعدد (MCQ)', desc: '4 خيارات لكل سؤال' },
    { value: 'essay', label: 'مقالي', desc: 'إجابات كتابية مع تصحيح ذكي' },
    { value: 'true_false', label: 'صح وخطأ', desc: 'أسئلة سريعة للمراجعة' },
    { value: 'mixed', label: 'مخلط', desc: 'اختيار متعدد + مقالي + صح وخطأ' },
];

const DIFFICULTY_LABELS: Record<QuizItem['difficulty'], string> = {
    easy: 'سهل',
    medium: 'متوسط',
    hard: 'صعب',
};

export default function QuizzesIndex({ courses, quizzes, remainingQuizzes, dailyLimit }: QuizzesIndexProps) {
    const { flash } = usePage<SharedData>().props;
    const coursesWithDocs = courses.filter((c) => c.documents.length > 0);

    const { data, setData, post, processing, errors } = useForm({
        course_id: coursesWithDocs[0]?.id ? String(coursesWithDocs[0].id) : '',
        document_id: '',
        question_type: 'mcq' as 'mcq' | 'essay' | 'true_false' | 'mixed',
        question_count: 10,
        difficulty: 'medium' as 'easy' | 'medium' | 'hard',
    });

    const selectedCourse = courses.find((c) => String(c.id) === data.course_id);
    const readyDocuments = selectedCourse?.documents ?? [];

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('quizzes.store'));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="الامتحانات" />

            <div dir="rtl" className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">الامتحانات التدريبية</h1>
                        <p className="text-muted-foreground text-sm">
                            اختر المقرر، نوع الأسئلة، والعدد الذي يناسبك لتوليد امتحان فوري.
                        </p>
                    </div>
                    <Badge variant="outline">
                        المتبقي اليوم: {remainingQuizzes} / {dailyLimit}
                    </Badge>
                </div>

                {flash?.success && (
                    <Alert>
                        <AlertDescription>{flash.success}</AlertDescription>
                    </Alert>
                )}

                {flash?.error && (
                    <Alert variant="destructive">
                        <AlertDescription>{flash.error}</AlertDescription>
                    </Alert>
                )}

                <div className="grid gap-6 lg:grid-cols-5">
                    <Card className="lg:col-span-3">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Sparkles className="size-5" />
                                إنشاء امتحان جديد
                            </CardTitle>
                            <CardDescription>حدد إعدادات الامتحان وسيتم توليده من ملفاتك الجاهزة.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {coursesWithDocs.length === 0 ? (
                                <div className="space-y-3 rounded-lg border border-dashed p-6 text-center">
                                    <p className="text-muted-foreground text-sm">
                                        لا توجد ملفات PDF جاهزة في أي مقرر بعد. ارفع ملفاً في أحد مقرراتك أولاً.
                                    </p>
                                    <Button asChild size="sm">
                                        <Link href={route('courses.index')}>الذهاب للمقررات</Link>
                                    </Button>
                                </div>
                            ) : (
                                <form onSubmit={submit} className="space-y-5">
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label htmlFor="quiz-course">المقرر</Label>
                                            <select
                                                id="quiz-course"
                                                value={data.course_id}
                                                onChange={(e) => {
                                                    setData({
                                                        ...data,
                                                        course_id: e.target.value,
                                                        document_id: '',
                                                    });
                                                }}
                                                className="border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm"
                                                required
                                            >
                                                {coursesWithDocs.map((course) => (
                                                    <option key={course.id} value={course.id}>
                                                        {course.name} ({course.documents.length} ملف)
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={errors.course_id} />
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="quiz-doc">الملف المستهدف</Label>
                                            <select
                                                id="quiz-doc"
                                                value={data.document_id}
                                                onChange={(e) => setData('document_id', e.target.value)}
                                                className="border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm"
                                            >
                                                <option value="">كل ملفات المقرر الجاهزة</option>
                                                {readyDocuments.map((doc) => (
                                                    <option key={doc.id} value={doc.id}>
                                                        {doc.title}
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={errors.document_id} />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label>طريقة الامتحان</Label>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            {QUIZ_TYPES.map((t) => {
                                                const active = data.question_type === t.value;
                                                return (
                                                    <button
                                                        key={t.value}
                                                        type="button"
                                                        onClick={() => setData('question_type', t.value)}
                                                        className={`rounded-lg border p-3 text-right transition-colors ${
                                                            active
                                                                ? 'border-primary bg-primary/10'
                                                                : 'border-border hover:bg-muted/50'
                                                        }`}
                                                    >
                                                        <p className="text-sm font-medium">{t.label}</p>
                                                        <p className="text-muted-foreground text-xs">{t.desc}</p>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <InputError message={errors.question_type} />
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label htmlFor="custom-count">عدد الأسئلة (5 إلى 30)</Label>
                                            <div className="flex flex-wrap gap-1.5">
                                                {QUESTION_PRESETS.map((num) => (
                                                    <Button
                                                        key={num}
                                                        type="button"
                                                        size="sm"
                                                        variant={data.question_count === num ? 'default' : 'outline'}
                                                        onClick={() => setData('question_count', num)}
                                                    >
                                                        {num}
                                                    </Button>
                                                ))}
                                            </div>
                                            <Input
                                                id="custom-count"
                                                type="number"
                                                min={5}
                                                max={30}
                                                value={data.question_count}
                                                onChange={(e) => setData('question_count', parseInt(e.target.value, 10) || 5)}
                                                placeholder="أو اكتب العدد (5-30)"
                                            />
                                            <InputError message={errors.question_count} />
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="quiz-difficulty">مستوى الصعوبة</Label>
                                            <select
                                                id="quiz-difficulty"
                                                value={data.difficulty}
                                                onChange={(e) => setData('difficulty', e.target.value as 'easy' | 'medium' | 'hard')}
                                                className="border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm"
                                            >
                                                <option value="easy">سهل</option>
                                                <option value="medium">متوسط</option>
                                                <option value="hard">صعب</option>
                                            </select>
                                            <InputError message={errors.difficulty} />
                                        </div>
                                    </div>

                                    <Button type="submit" size="lg" className="w-full" disabled={processing || remainingQuizzes <= 0}>
                                        {processing ? 'جاري توليد الامتحان...' : 'توليد وبدء الامتحان'}
                                    </Button>
                                </form>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <ClipboardList className="size-5" />
                                امتحاناتك السابقة
                            </CardTitle>
                            <CardDescription>أعد المحاولة أو راجع نتائجك السابقة.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {quizzes.length === 0 ? (
                                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
                                    لم تنشئ أي امتحان بعد.
                                </p>
                            ) : (
                                <ul className="space-y-2.5">
                                    {quizzes.map((q) => {
                                        const lastAttempt = q.attempts?.[0];
                                        return (
                                            <li key={q.id} className="space-y-2 rounded-lg border p-3 text-sm">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="truncate font-medium">{q.title}</p>
                                                        <p className="text-muted-foreground text-xs">
                                                            {q.question_count} سؤال • {DIFFICULTY_LABELS[q.difficulty]}
                                                            {lastAttempt ? ` • آخر درجة: ${lastAttempt.score}/${lastAttempt.total}` : ''}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex gap-2">
                                                    <Button asChild size="sm" variant="outline">
                                                        <Link href={route('quizzes.show', q.id)}>ابدأ / أعد الحل</Link>
                                                    </Button>
                                                    {lastAttempt && (
                                                        <Button asChild size="sm" variant="ghost">
                                                            <Link href={route('attempts.show', lastAttempt.id)}>النتيجة</Link>
                                                        </Button>
                                                    )}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
