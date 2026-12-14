import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type Course } from '@/types';
import { useForm } from '@inertiajs/react';
import { FormEventHandler, useEffect } from 'react';

const COURSE_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];

interface CourseFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    course?: Course | null;
}

export function CourseFormDialog({ open, onOpenChange, course }: CourseFormDialogProps) {
    const isEditing = Boolean(course);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        name: course?.name ?? '',
        description: course?.description ?? '',
        color: course?.color ?? COURSE_COLORS[0],
    });

    useEffect(() => {
        if (open) {
            setData({
                name: course?.name ?? '',
                description: course?.description ?? '',
                color: course?.color ?? COURSE_COLORS[0],
            });
            clearErrors();
        }
    }, [open, course, setData, clearErrors]);

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onOpenChange(false);
            },
        };

        if (isEditing && course) {
            put(route('courses.update', course.id), options);
            return;
        }

        post(route('courses.store'), options);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent dir="rtl" className="sm:max-w-md">
                <DialogHeader className="text-right sm:text-right">
                    <DialogTitle>{isEditing ? 'تعديل المقرر' : 'مقرر جديد'}</DialogTitle>
                    <DialogDescription>
                        {isEditing ? 'حدّث اسم المقرر أو وصفه أو لونه المميز.' : 'أضف مقرراً جديداً لتنظيم ملفات PDF والمحادثات الخاصة به.'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={submit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="course-name">اسم المقرر</Label>
                        <Input
                            id="course-name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder="مثال: قواعد البيانات"
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="course-description">الوصف (اختياري)</Label>
                        <textarea
                            id="course-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            placeholder="ملاحظات مختصرة عن المقرر أو رمز المادة..."
                            className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50"
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="space-y-2">
                        <Label>لون البطاقة</Label>
                        <div className="flex flex-wrap items-center gap-2">
                            {COURSE_COLORS.map((swatch) => (
                                <button
                                    key={swatch}
                                    type="button"
                                    onClick={() => setData('color', swatch)}
                                    aria-label={`اختر اللون ${swatch}`}
                                    className={`size-7 rounded-full border-2 transition-transform ${
                                        data.color.toLowerCase() === swatch ? 'border-foreground scale-110' : 'border-transparent'
                                    }`}
                                    style={{ backgroundColor: swatch }}
                                />
                            ))}
                            <input
                                type="color"
                                value={data.color}
                                onChange={(e) => setData('color', e.target.value)}
                                className="h-7 w-9 cursor-pointer rounded border bg-transparent p-0.5"
                                title="اختيار لون مخصص"
                            />
                        </div>
                        <InputError message={errors.color} />
                    </div>

                    <DialogFooter className="gap-2 sm:justify-start">
                        <Button type="submit" disabled={processing}>
                            {isEditing ? 'حفظ التعديلات' : 'إنشاء المقرر'}
                        </Button>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            إلغاء
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
