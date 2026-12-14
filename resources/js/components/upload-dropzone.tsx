import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useForm } from '@inertiajs/react';
import { FileUp, UploadCloud, X } from 'lucide-react';
import { DragEvent, FormEventHandler, useRef, useState } from 'react';

interface UploadDropzoneProps {
    courseId: number;
}

const MAX_BYTES = 20 * 1024 * 1024;

export function UploadDropzone({ courseId }: UploadDropzoneProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const [clientError, setClientError] = useState<string | null>(null);

    const { data, setData, post, processing, progress, errors, reset, clearErrors } = useForm<{
        file: File | null;
        title: string;
    }>({
        file: null,
        title: '',
    });

    const selectFile = (file: File | null) => {
        setClientError(null);
        clearErrors();

        if (!file) {
            setData('file', null);
            return;
        }

        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        if (!isPdf) {
            setClientError('يُسمح فقط برفع ملفات PDF.');
            return;
        }

        if (file.size > MAX_BYTES) {
            setClientError('حجم الملف يتجاوز الحد الأقصى المسموح (20 ميجابايت).');
            return;
        }

        const baseName = file.name.replace(/\.pdf$/i, '');
        setData({
            file,
            title: data.title || baseName,
        });
    };

    const handleDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragging(false);
        const dropped = e.dataTransfer.files?.[0] ?? null;
        selectFile(dropped);
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        if (!data.file) {
            setClientError('يرجى اختيار ملف PDF أولاً.');
            return;
        }

        post(route('courses.documents.store', courseId), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                reset();
                setClientError(null);
                if (inputRef.current) {
                    inputRef.current.value = '';
                }
            },
        });
    };

    return (
        <form onSubmit={submit} className="space-y-4">
            <div
                onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => inputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                    dragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'
                }`}
            >
                <UploadCloud className="text-muted-foreground mb-2 size-8" />
                <p className="text-sm font-medium">اسحب ملف PDF وأفلته هنا، أو اضغط للاختيار</p>
                <p className="text-muted-foreground mt-1 text-xs">الحد الأقصى 20 ميجابايت و300 صفحة (ملفات نصية)</p>
                <input
                    ref={inputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
                />
            </div>

            {data.file && (
                <div className="bg-muted/40 space-y-3 rounded-lg border p-3">
                    <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 truncate">
                            <FileUp className="text-primary size-4 shrink-0" />
                            <span className="truncate font-medium">{data.file.name}</span>
                            <span className="text-muted-foreground text-xs">
                                ({(data.file.size / (1024 * 1024)).toFixed(2)} MB)
                            </span>
                        </div>
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                                reset();
                                if (inputRef.current) {
                                    inputRef.current.value = '';
                                }
                            }}
                        >
                            <X className="size-4" />
                        </Button>
                    </div>

                    <div className="space-y-1">
                        <Label htmlFor="doc-title" className="text-xs">
                            عنوان الملف
                        </Label>
                        <Input
                            id="doc-title"
                            value={data.title}
                            onChange={(e) => setData('title', e.target.value)}
                            placeholder="عنوان الملف"
                        />
                        <InputError message={errors.title} />
                    </div>

                    {progress && (
                        <div className="space-y-1">
                            <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
                                <div
                                    className="bg-primary h-full transition-all"
                                    style={{ width: `${progress.percentage ?? 0}%` }}
                                />
                            </div>
                            <p className="text-muted-foreground text-xs">جاري الرفع... {progress.percentage ?? 0}%</p>
                        </div>
                    )}

                    <Button type="submit" disabled={processing} className="w-full sm:w-auto">
                        {processing ? 'جاري الرفع...' : 'رفع وبدء المعالجة'}
                    </Button>
                </div>
            )}

            <InputError message={clientError ?? errors.file} />
        </form>
    );
}
