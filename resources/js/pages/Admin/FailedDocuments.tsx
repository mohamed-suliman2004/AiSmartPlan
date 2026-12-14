import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type DocumentItem, type SharedData } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { RotateCcw } from 'lucide-react';

interface FailedDocument extends DocumentItem {
    user: { id: number; name: string; email: string } | null;
    course: { id: number; name: string } | null;
}

interface FailedDocumentsProps {
    documents: FailedDocument[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'لوحة الإدارة', href: '/admin' },
    { title: 'الملفات الفاشلة', href: '/admin/documents/failed' },
];

export default function AdminFailedDocuments({ documents }: FailedDocumentsProps) {
    const { flash } = usePage<SharedData>().props;

    const retryDocument = (id: number) => {
        router.post(route('admin.documents.retry', id), {}, { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="الملفات الفاشلة" />

            <div dir="rtl" className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">الملفات التي فشلت معالجتها</h1>
                    <p className="text-muted-foreground text-sm">مراجعة سبب الفشل وإعادة جدولة المعالجة.</p>
                </div>

                {flash?.success && (
                    <Alert>
                        <AlertDescription>{flash.success}</AlertDescription>
                    </Alert>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">القائمة ({documents.length})</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {documents.length === 0 ? (
                            <p className="text-muted-foreground text-sm">لا توجد ملفات فاشلة حالياً.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-right text-sm">
                                    <thead>
                                        <tr className="border-b">
                                            <th className="py-2 font-semibold">الملف</th>
                                            <th className="py-2 font-semibold">الطالب</th>
                                            <th className="py-2 font-semibold">سبب الفشل</th>
                                            <th className="py-2 font-semibold">إجراء</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {documents.map((doc) => (
                                            <tr key={doc.id} className="border-b last:border-0">
                                                <td className="py-3">
                                                    <p className="font-medium">{doc.title}</p>
                                                    <p className="text-muted-foreground text-xs">{doc.course?.name}</p>
                                                </td>
                                                <td className="py-3 text-xs">
                                                    <p>{doc.user?.name}</p>
                                                    <p className="text-muted-foreground">{doc.user?.email}</p>
                                                </td>
                                                <td className="text-destructive py-3 text-xs">{doc.error_message || 'غير محدد'}</td>
                                                <td className="py-3">
                                                    <Button type="button" size="sm" variant="outline" onClick={() => retryDocument(doc.id)}>
                                                        <RotateCcw className="size-3.5" />
                                                        إعادة المحاولة
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
