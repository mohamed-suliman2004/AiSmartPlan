import { CourseFormDialog } from '@/components/course-form-dialog';
import InputError from '@/components/input-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { UploadDropzone } from '@/components/upload-dropzone';
import { useDocumentStatusPolling } from '@/hooks/use-document-status';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type Course, type DocumentItem, type SharedData } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, ExternalLink, FileText, MessageSquare, Pencil, Plus, Trash2 } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

interface CoursesShowProps {
    course: Course;
}

const STATUS_LABELS: Record<DocumentItem['status'], string> = {
    pending: 'في الانتظار',
    processing: 'قيد المعالجة',
    ready: 'جاهز',
    failed: 'فشل',
};

export default function CoursesShow({ course }: CoursesShowProps) {
    const { flash } = usePage<SharedData>().props;
    const [editOpen, setEditOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [renamingDoc, setRenamingDoc] = useState<DocumentItem | null>(null);
    const [deletingDoc, setDeletingDoc] = useState<DocumentItem | null>(null);
    const [deletingDocBusy, setDeletingDocBusy] = useState(false);

    const documents = useDocumentStatusPolling(course.documents ?? []);
    const conversations = course.conversations ?? [];
    const hasReadyDocuments = documents.some((doc) => doc.status === 'ready');

    const startConversation = (documentIds?: number[]) => {
        router.post(route('courses.conversations.store', course.id), {
            document_ids: documentIds ?? [],
        });
    };

    const renameForm = useForm({ title: '' });

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'المقررات', href: '/courses' },
        { title: course.name, href: `/courses/${course.id}` },
    ];

    const handleDeleteCourse = () => {
        setDeleting(true);
        router.delete(route('courses.destroy', course.id), {
            onFinish: () => setDeleting(false),
        });
    };

    const openRenameDoc = (doc: DocumentItem) => {
        setRenamingDoc(doc);
        renameForm.setData('title', doc.title);
        renameForm.clearErrors();
    };

    const submitRenameDoc: FormEventHandler = (e) => {
        e.preventDefault();
        if (!renamingDoc) {
            return;
        }
        renameForm.put(route('documents.update', renamingDoc.id), {
            preserveScroll: true,
            onSuccess: () => setRenamingDoc(null),
        });
    };

    const confirmDeleteDoc = () => {
        if (!deletingDoc) {
            return;
        }
        setDeletingDocBusy(true);
        router.delete(route('documents.destroy', deletingDoc.id), {
            preserveScroll: true,
            onFinish: () => {
                setDeletingDocBusy(false);
                setDeletingDoc(null);
            },
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={course.name} />

            <div dir="rtl" className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
                    <div className="flex items-start gap-3">
                        <span className="mt-1.5 size-4 shrink-0 rounded-full" style={{ backgroundColor: course.color }} />
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">{course.name}</h1>
                            <p className="text-muted-foreground mt-1 text-sm">
                                {course.description || 'لا يوجد وصف لهذا المقرر.'}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button asChild variant="outline" size="sm">
                            <Link href={route('courses.index')}>
                                <ArrowRight className="size-4" />
                                كل المقررات
                            </Link>
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                            <Pencil className="size-4" />
                            تعديل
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

                <div className="grid gap-6 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <FileText className="size-5" />
                                    ملفات المقرر (PDF)
                                </CardTitle>
                                <Badge variant="secondary">{documents.length}</Badge>
                            </div>
                            <CardDescription>ارفع ملزمات PDF ليتم استخراج النص وفهرستها للبحث الذكي.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <UploadDropzone courseId={course.id} />

                            {documents.length === 0 ? (
                                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
                                    لا توجد ملفات مرفوعة في هذا المقرر بعد.
                                </p>
                            ) : (
                                <ul className="space-y-3">
                                    {documents.map((doc) => (
                                        <li key={doc.id} className="space-y-2 rounded-lg border p-3 text-sm">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                    <Link
                                                        href={route('documents.show', doc.id)}
                                                        className="inline-flex items-center gap-1.5 font-medium hover:underline"
                                                    >
                                                        <span className="truncate">{doc.title}</span>
                                                        <ExternalLink className="size-3.5 shrink-0" />
                                                    </Link>
                                                    <p className="text-muted-foreground text-xs">
                                                        {doc.original_filename}
                                                        {doc.page_count ? ` • ${doc.page_count} صفحة` : ''}
                                                    </p>
                                                </div>

                                                <div className="flex items-center gap-1.5">
                                                    {doc.status === 'ready' && (
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => startConversation([doc.id])}
                                                        >
                                                            <MessageSquare className="size-3.5" />
                                                            دردشة
                                                        </Button>
                                                    )}
                                                    <Badge
                                                        variant={
                                                            doc.status === 'failed'
                                                                ? 'destructive'
                                                                : doc.status === 'ready'
                                                                  ? 'default'
                                                                  : 'secondary'
                                                        }
                                                    >
                                                        {STATUS_LABELS[doc.status]}
                                                        {doc.status === 'processing' ? ` (${doc.progress}%)` : ''}
                                                    </Badge>
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        onClick={() => openRenameDoc(doc)}
                                                        aria-label={`إعادة تسمية ${doc.title}`}
                                                    >
                                                        <Pencil className="size-4" />
                                                    </Button>
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        className="text-destructive hover:text-destructive"
                                                        onClick={() => setDeletingDoc(doc)}
                                                        aria-label={`حذف ${doc.title}`}
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </Button>
                                                </div>
                                            </div>

                                            {(doc.status === 'pending' || doc.status === 'processing') && (
                                                <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
                                                    <div
                                                        className="bg-primary h-full transition-all"
                                                        style={{ width: `${Math.max(5, doc.progress)}%` }}
                                                    />
                                                </div>
                                            )}

                                            {doc.status === 'failed' && doc.error_message && (
                                                <p className="text-destructive text-xs">{doc.error_message}</p>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between gap-2">
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <MessageSquare className="size-5" />
                                    المحادثات
                                </CardTitle>
                                <div className="flex items-center gap-2">
                                    <Badge variant="secondary">{course.conversations_count ?? conversations.length}</Badge>
                                    <Button
                                        size="sm"
                                        disabled={!hasReadyDocuments}
                                        onClick={() => startConversation()}
                                    >
                                        <Plus className="size-4" />
                                        محادثة جديدة
                                    </Button>
                                </div>
                            </div>
                            <CardDescription>جلسات الدردشة بتقنية RAG على ملفات هذا المقرر.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {conversations.length === 0 ? (
                                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
                                    لا توجد محادثات بعد. ارفع ملفاً وانتظر حتى يصبح «جاهز» ثم ابدأ الدردشة.
                                </p>
                            ) : (
                                <ul className="space-y-2">
                                    {conversations.map((conv) => (
                                        <li key={conv.id}>
                                            <Link
                                                href={route('conversations.show', conv.id)}
                                                className="hover:bg-muted/50 flex items-center justify-between rounded-lg border p-3 text-sm font-medium transition-colors"
                                            >
                                                <span className="truncate">{conv.title}</span>
                                                <ExternalLink className="text-muted-foreground size-3.5 shrink-0" />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            <CourseFormDialog open={editOpen} onOpenChange={setEditOpen} course={course} />

            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent dir="rtl" className="sm:max-w-md">
                    <DialogHeader className="text-right sm:text-right">
                        <DialogTitle>تأكيد حذف المقرر</DialogTitle>
                        <DialogDescription>
                            هل أنت متأكد من حذف «{course.name}»؟ سيتم حذف جميع ملفاته ومحادثاته نهائياً.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:justify-start">
                        <Button variant="destructive" onClick={handleDeleteCourse} disabled={deleting}>
                            {deleting ? 'جاري الحذف...' : 'نعم، احذف المقرر'}
                        </Button>
                        <Button variant="outline" onClick={() => setDeleteOpen(false)}>
                            إلغاء
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={Boolean(renamingDoc)} onOpenChange={(open) => !open && setRenamingDoc(null)}>
                <DialogContent dir="rtl" className="sm:max-w-md">
                    <DialogHeader className="text-right sm:text-right">
                        <DialogTitle>إعادة تسمية الملف</DialogTitle>
                        <DialogDescription>أدخل العنوان الجديد للملف.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitRenameDoc} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="rename-doc-title">عنوان الملف</Label>
                            <Input
                                id="rename-doc-title"
                                value={renameForm.data.title}
                                onChange={(e) => renameForm.setData('title', e.target.value)}
                                required
                            />
                            <InputError message={renameForm.errors.title} />
                        </div>
                        <DialogFooter className="gap-2 sm:justify-start">
                            <Button type="submit" disabled={renameForm.processing}>
                                حفظ
                            </Button>
                            <Button type="button" variant="outline" onClick={() => setRenamingDoc(null)}>
                                إلغاء
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={Boolean(deletingDoc)} onOpenChange={(open) => !open && setDeletingDoc(null)}>
                <DialogContent dir="rtl" className="sm:max-w-md">
                    <DialogHeader className="text-right sm:text-right">
                        <DialogTitle>تأكيد حذف الملف</DialogTitle>
                        <DialogDescription>
                            هل أنت متأكد من حذف «{deletingDoc?.title}»؟ سيتم حذفه نهائياً مع أجزائه.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:justify-start">
                        <Button variant="destructive" onClick={confirmDeleteDoc} disabled={deletingDocBusy}>
                            {deletingDocBusy ? 'جاري الحذف...' : 'نعم، احذف الملف'}
                        </Button>
                        <Button variant="outline" onClick={() => setDeletingDoc(null)}>
                            إلغاء
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
