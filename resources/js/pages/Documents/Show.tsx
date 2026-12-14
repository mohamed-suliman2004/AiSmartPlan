import InputError from '@/components/input-error';
import { PdfViewer } from '@/components/pdf-viewer';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDocumentStatusPolling } from '@/hooks/use-document-status';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type Course, type DocumentItem, type QuizItem, type SharedData, type SummaryItem } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, BookOpen, Check, ClipboardList, Copy, Download, FileText, Pencil, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { FormEventHandler, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';

interface DocumentsShowProps {
    document: DocumentItem & {
        course: Pick<Course, 'id' | 'name' | 'color'>;
        summaries?: SummaryItem[];
        quizzes?: QuizItem[];
    };
    fileUrl: string;
}

const STATUS_LABELS: Record<DocumentItem['status'], string> = {
    pending: 'في الانتظار',
    processing: 'قيد المعالجة',
    ready: 'جاهز',
    failed: 'فشل',
};

export default function DocumentsShow({ document, fileUrl }: DocumentsShowProps) {
    const { flash } = usePage<SharedData>().props;
    const [liveDoc] = useDocumentStatusPolling([document]);
    const [renameOpen, setRenameOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [summaryLength, setSummaryLength] = useState<'short' | 'detailed'>('detailed');
    const [generatingSummary, setGeneratingSummary] = useState(false);
    const [copiedSummary, setCopiedSummary] = useState(false);

    const quizForm = useForm({
        question_count: 10,
        difficulty: 'medium' as 'easy' | 'medium' | 'hard',
        question_type: 'mcq' as 'mcq' | 'essay' | 'true_false' | 'mixed',
        from_page: '',
        to_page: '',
    });

    const initialPage = useMemo(() => {
        if (typeof window === 'undefined') {
            return 1;
        }
        const raw = new URLSearchParams(window.location.search).get('page');
        const parsed = raw ? parseInt(raw, 10) : 1;
        return Number.isNaN(parsed) || parsed < 1 ? 1 : parsed;
    }, []);

    const { data, setData, put, processing, errors } = useForm({
        title: liveDoc.title,
    });

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'المقررات', href: '/courses' },
        { title: document.course.name, href: `/courses/${document.course.id}` },
        { title: liveDoc.title, href: `/documents/${liveDoc.id}` },
    ];

    const summaries = document.summaries ?? [];
    const activeSummary = summaries.find((s) => s.length === summaryLength);
    const quizzes = document.quizzes ?? [];

    const submitRename: FormEventHandler = (e) => {
        e.preventDefault();
        put(route('documents.update', liveDoc.id), {
            preserveScroll: true,
            onSuccess: () => setRenameOpen(false),
        });
    };

    const handleDelete = () => {
        setDeleting(true);
        router.delete(route('documents.destroy', liveDoc.id), {
            onFinish: () => setDeleting(false),
        });
    };

    const generateSummary = (force = false) => {
        setGeneratingSummary(true);
        router.post(
            route('documents.summaries.store', liveDoc.id),
            { length: summaryLength, force },
            {
                preserveScroll: true,
                onFinish: () => setGeneratingSummary(false),
            },
        );
    };

    const copySummary = async () => {
        if (!activeSummary) {
            return;
        }
        await navigator.clipboard.writeText(activeSummary.content);
        setCopiedSummary(true);
        window.setTimeout(() => setCopiedSummary(false), 2000);
    };

    const exportSummaryMarkdown = () => {
        if (!activeSummary) {
            return;
        }
        const blob = new Blob([activeSummary.content], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = window.document.createElement('a');
        a.href = url;
        a.download = `${liveDoc.title}-summary-${activeSummary.length}.md`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const submitQuiz: FormEventHandler = (e) => {
        e.preventDefault();
        quizForm.post(route('documents.quizzes.store', liveDoc.id));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={liveDoc.title} />

            <div dir="rtl" className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <FileText className="text-primary size-5" />
                            <h1 className="text-2xl font-bold tracking-tight">{liveDoc.title}</h1>
                            <Badge variant={liveDoc.status === 'failed' ? 'destructive' : liveDoc.status === 'ready' ? 'default' : 'secondary'}>
                                {STATUS_LABELS[liveDoc.status]}
                                {liveDoc.status === 'processing' ? ` (${liveDoc.progress}%)` : ''}
                            </Badge>
                        </div>
                        <p className="text-muted-foreground text-sm">
                            {liveDoc.original_filename}
                            {liveDoc.page_count ? ` • ${liveDoc.page_count} صفحة` : ''}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button asChild variant="outline" size="sm">
                            <Link href={route('courses.show', document.course.id)}>
                                <ArrowRight className="size-4" />
                                العودة للمقرر
                            </Link>
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setRenameOpen(true)}>
                            <Pencil className="size-4" />
                            إعادة تسمية
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
                            <Trash2 className="size-4" />
                            حذف
                        </Button>
                    </div>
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

                {liveDoc.status === 'failed' && liveDoc.error_message && (
                    <Alert variant="destructive">
                        <AlertDescription>{liveDoc.error_message}</AlertDescription>
                    </Alert>
                )}

                <div className="grid gap-6 xl:grid-cols-3">
                    <div className="xl:col-span-2">
                        <PdfViewer fileUrl={fileUrl} initialPage={initialPage} />
                    </div>

                    <div className="space-y-6">
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between gap-2">
                                    <CardTitle className="flex items-center gap-2 text-lg">
                                        <BookOpen className="size-5" />
                                        ملخص الملف
                                    </CardTitle>
                                    <div className="flex gap-1">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={summaryLength === 'short' ? 'default' : 'outline'}
                                            onClick={() => setSummaryLength('short')}
                                        >
                                            قصير
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={summaryLength === 'detailed' ? 'default' : 'outline'}
                                            onClick={() => setSummaryLength('detailed')}
                                        >
                                            مفصل
                                        </Button>
                                    </div>
                                </div>
                                <CardDescription>ملخص منظم بعناوين ومصطلحات يُحفظ للمراجعة السريعة.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {activeSummary ? (
                                    <>
                                        <div className="flex flex-wrap gap-2">
                                            <Button type="button" size="sm" variant="outline" onClick={() => void copySummary()}>
                                                {copiedSummary ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                                                {copiedSummary ? 'تم النسخ' : 'نسخ'}
                                            </Button>
                                            <Button type="button" size="sm" variant="outline" onClick={exportSummaryMarkdown}>
                                                <Download className="size-3.5" />
                                                تصدير
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={generatingSummary || liveDoc.status !== 'ready'}
                                                onClick={() => generateSummary(true)}
                                            >
                                                <RefreshCw className="size-3.5" />
                                                إعادة التوليد
                                            </Button>
                                        </div>

                                        <div className="prose prose-sm dark:prose-invert max-h-96 max-w-none overflow-y-auto rounded-lg border p-3">
                                            <ReactMarkdown>{activeSummary.content}</ReactMarkdown>
                                        </div>
                                    </>
                                ) : (
                                    <div className="space-y-3 rounded-lg border border-dashed p-4 text-center">
                                        <p className="text-muted-foreground text-sm">لا يوجد ملخص {summaryLength === 'short' ? 'قصير' : 'مفصل'} محفوظ بعد.</p>
                                        <Button
                                            type="button"
                                            disabled={generatingSummary || liveDoc.status !== 'ready'}
                                            onClick={() => generateSummary(false)}
                                        >
                                            <Sparkles className="size-4" />
                                            {generatingSummary ? 'جاري توليد الملخص...' : 'توليد ملخص'}
                                        </Button>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <ClipboardList className="size-5" />
                                    امتحان تدريبي
                                </CardTitle>
                                <CardDescription>ولّد امتحاناً من هذا الملف مع التصحيح الفوري والشرح.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <form onSubmit={submitQuiz} className="space-y-3">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <Label htmlFor="quiz-count" className="text-xs">
                                                عدد الأسئلة (5–30)
                                            </Label>
                                            <Input
                                                id="quiz-count"
                                                type="number"
                                                min={5}
                                                max={30}
                                                value={quizForm.data.question_count}
                                                onChange={(e) => quizForm.setData('question_count', parseInt(e.target.value, 10) || 5)}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label htmlFor="quiz-diff" className="text-xs">
                                                المستوى
                                            </Label>
                                            <select
                                                id="quiz-diff"
                                                value={quizForm.data.difficulty}
                                                onChange={(e) => quizForm.setData('difficulty', e.target.value as 'easy' | 'medium' | 'hard')}
                                                className="border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm"
                                            >
                                                <option value="easy">سهل</option>
                                                <option value="medium">متوسط</option>
                                                <option value="hard">صعب</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="space-y-1">
                                            <Label htmlFor="quiz-type" className="text-xs">
                                                النوع
                                            </Label>
                                            <select
                                                id="quiz-type"
                                                value={quizForm.data.question_type}
                                                onChange={(e) => quizForm.setData('question_type', e.target.value as 'mcq' | 'essay' | 'true_false' | 'mixed')}
                                                className="border-input bg-background flex h-9 w-full rounded-md border px-2 text-xs"
                                            >
                                                <option value="mcq">اختيار متعدد</option>
                                                <option value="essay">مقالي</option>
                                                <option value="true_false">صح وخطأ</option>
                                                <option value="mixed">مخلط</option>
                                            </select>
                                        </div>
                                        <div className="space-y-1">
                                            <Label htmlFor="from-page" className="text-xs">
                                                من ص
                                            </Label>
                                            <Input
                                                id="from-page"
                                                type="number"
                                                min={1}
                                                placeholder="1"
                                                value={quizForm.data.from_page}
                                                onChange={(e) => quizForm.setData('from_page', e.target.value)}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label htmlFor="to-page" className="text-xs">
                                                إلى ص
                                            </Label>
                                            <Input
                                                id="to-page"
                                                type="number"
                                                min={1}
                                                placeholder={String(liveDoc.page_count ?? '')}
                                                value={quizForm.data.to_page}
                                                onChange={(e) => quizForm.setData('to_page', e.target.value)}
                                            />
                                        </div>
                                    </div>

                                    <Button type="submit" className="w-full" disabled={quizForm.processing || liveDoc.status !== 'ready'}>
                                        {quizForm.processing ? 'جاري توليد الأسئلة...' : 'توليد وبدء الامتحان'}
                                    </Button>
                                </form>

                                {quizzes.length > 0 && (
                                    <div className="space-y-2 border-t pt-3">
                                        <p className="text-xs font-semibold">الامتحانات السابقة</p>
                                        <ul className="space-y-2">
                                            {quizzes.map((q) => {
                                                const lastAttempt = q.attempts?.[0];
                                                return (
                                                    <li key={q.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs">
                                                        <div className="min-w-0">
                                                            <p className="truncate font-medium">{q.title}</p>
                                                            <p className="text-muted-foreground">
                                                                {q.question_count} سؤال
                                                                {lastAttempt ? ` • آخر درجة: ${lastAttempt.score}/${lastAttempt.total}` : ''}
                                                            </p>
                                                        </div>
                                                        <div className="flex shrink-0 gap-1">
                                                            <Button asChild size="sm" variant="outline">
                                                                <Link href={route('quizzes.show', q.id)}>حل</Link>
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
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>

            <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
                <DialogContent dir="rtl" className="sm:max-w-md">
                    <DialogHeader className="text-right sm:text-right">
                        <DialogTitle>إعادة تسمية الملف</DialogTitle>
                        <DialogDescription>أدخل العنوان الجديد للملف.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitRename} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="rename-title">عنوان الملف</Label>
                            <Input id="rename-title" value={data.title} onChange={(e) => setData('title', e.target.value)} required />
                            <InputError message={errors.title} />
                        </div>
                        <DialogFooter className="gap-2 sm:justify-start">
                            <Button type="submit" disabled={processing}>
                                حفظ
                            </Button>
                            <Button type="button" variant="outline" onClick={() => setRenameOpen(false)}>
                                إلغاء
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent dir="rtl" className="sm:max-w-md">
                    <DialogHeader className="text-right sm:text-right">
                        <DialogTitle>تأكيد حذف الملف</DialogTitle>
                        <DialogDescription>هل أنت متأكد من حذف «{liveDoc.title}»؟ سيتم حذفه نهائياً مع أجزائه.</DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:justify-start">
                        <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
                            {deleting ? 'جاري الحذف...' : 'نعم، احذف الملف'}
                        </Button>
                        <Button variant="outline" onClick={() => setDeleteOpen(false)}>
                            إلغاء
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
