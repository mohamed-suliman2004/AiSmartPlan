import { CourseFormDialog } from '@/components/course-form-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type Course, type SharedData } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { BookOpen, FileText, MessageSquare, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

interface CoursesIndexProps {
    courses: Course[];
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'المقررات',
        href: '/courses',
    },
];

export default function CoursesIndex({ courses }: CoursesIndexProps) {
    const { flash } = usePage<SharedData>().props;
    const [formOpen, setFormOpen] = useState(false);
    const [editingCourse, setEditingCourse] = useState<Course | null>(null);
    const [deletingCourse, setDeletingCourse] = useState<Course | null>(null);
    const [deleting, setDeleting] = useState(false);

    const openCreate = () => {
        setEditingCourse(null);
        setFormOpen(true);
    };

    const openEdit = (course: Course) => {
        setEditingCourse(course);
        setFormOpen(true);
    };

    const confirmDelete = () => {
        if (!deletingCourse) {
            return;
        }
        setDeleting(true);
        router.delete(route('courses.destroy', deletingCourse.id), {
            onFinish: () => {
                setDeleting(false);
                setDeletingCourse(null);
            },
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="المقررات" />

            <div dir="rtl" className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">المقررات الدراسية</h1>
                        <p className="text-muted-foreground text-sm">نظّم ملفات PDF والمحادثات والامتحانات حسب كل مقرر.</p>
                    </div>
                    <Button onClick={openCreate}>
                        <Plus className="size-4" />
                        مقرر جديد
                    </Button>
                </div>

                {flash?.success && (
                    <Alert>
                        <AlertDescription>{flash.success}</AlertDescription>
                    </Alert>
                )}

                {courses.length === 0 ? (
                    <Card className="border-dashed py-12 text-center">
                        <CardContent className="flex flex-col items-center gap-3">
                            <div className="bg-muted rounded-full p-3">
                                <BookOpen className="text-muted-foreground size-6" />
                            </div>
                            <h2 className="text-lg font-semibold">لا توجد مقررات بعد</h2>
                            <p className="text-muted-foreground max-w-md text-sm">
                                أنشئ مقررك الأول الآن لتبدأ برفع ملزمات PDF والدردشة معها وتوليد الملخصات والامتحانات.
                            </p>
                            <Button onClick={openCreate} className="mt-2">
                                <Plus className="size-4" />
                                إنشاء أول مقرر
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {courses.map((course) => (
                            <Card key={course.id} className="flex flex-col overflow-hidden transition-shadow hover:shadow-md">
                                <div className="h-2 w-full" style={{ backgroundColor: course.color }} />
                                <CardHeader className="pb-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <Link href={route('courses.show', course.id)} className="hover:underline">
                                            <CardTitle className="text-lg">{course.name}</CardTitle>
                                        </Link>
                                        <span className="mt-1 size-3 shrink-0 rounded-full" style={{ backgroundColor: course.color }} />
                                    </div>
                                    <CardDescription className="line-clamp-2 min-h-[2.5rem]">
                                        {course.description || 'لا يوجد وصف مضاف لهذا المقرر.'}
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="flex flex-wrap gap-2 pb-4">
                                    <Badge variant="secondary" className="gap-1">
                                        <FileText className="size-3.5" />
                                        {course.documents_count ?? 0} ملف
                                    </Badge>
                                    <Badge variant="outline" className="gap-1">
                                        <MessageSquare className="size-3.5" />
                                        {course.conversations_count ?? 0} محادثة
                                    </Badge>
                                </CardContent>

                                <CardFooter className="mt-auto justify-between gap-2 border-t pt-3">
                                    <Button asChild size="sm" variant="default">
                                        <Link href={route('courses.show', course.id)}>فتح المقرر</Link>
                                    </Button>
                                    <div className="flex items-center gap-1">
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            onClick={() => openEdit(course)}
                                            aria-label={`تعديل ${course.name}`}
                                        >
                                            <Pencil className="size-4" />
                                        </Button>
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            onClick={() => setDeletingCourse(course)}
                                            aria-label={`حذف ${course.name}`}
                                            className="text-destructive hover:text-destructive"
                                        >
                                            <Trash2 className="size-4" />
                                        </Button>
                                    </div>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            <CourseFormDialog open={formOpen} onOpenChange={setFormOpen} course={editingCourse} />

            <Dialog open={Boolean(deletingCourse)} onOpenChange={(open) => !open && setDeletingCourse(null)}>
                <DialogContent dir="rtl" className="sm:max-w-md">
                    <DialogHeader className="text-right sm:text-right">
                        <DialogTitle>حذف المقرر</DialogTitle>
                        <DialogDescription>
                            هل أنت متأكد من حذف مقرر «{deletingCourse?.name}»؟ سيتم حذف جميع ملفاته ومحادثاته المرتبطة نهائياً.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:justify-start">
                        <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>
                            {deleting ? 'جاري الحذف...' : 'تأكيد الحذف'}
                        </Button>
                        <Button variant="outline" onClick={() => setDeletingCourse(null)}>
                            إلغاء
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
