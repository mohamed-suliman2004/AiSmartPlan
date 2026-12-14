import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { AlertTriangle, Coins, FileText, MessageSquare, Users } from 'lucide-react';

interface AdminDashboardProps {
    metrics: {
        active_users: number;
        total_users: number;
        total_documents: number;
        failed_documents: number;
        total_messages: number;
        monthly_tokens: number;
        monthly_cost_usd: number;
    };
    monthlyByType: Array<{
        type: string;
        calls: number;
        tokens: number;
        cost_usd: number;
    }>;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'لوحة الإدارة', href: '/admin' },
];

export default function AdminDashboard({ metrics, monthlyByType }: AdminDashboardProps) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="لوحة الإدارة" />

            <div dir="rtl" className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">لوحة الإدارة</h1>
                        <p className="text-muted-foreground text-sm">متابعة المستخدمين النشطين والملفات واستهلاك الذكاء الاصطناعي.</p>
                    </div>
                    <div className="flex gap-2">
                        <Button asChild variant="outline">
                            <Link href={route('admin.users.index')}>إدارة المستخدمين</Link>
                        </Button>
                        <Button asChild variant="outline">
                            <Link href={route('admin.documents.failed')}>
                                الملفات الفاشلة ({metrics.failed_documents})
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>المستخدمون النشطون</CardDescription>
                            <Users className="text-muted-foreground size-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold">
                                {metrics.active_users} <span className="text-muted-foreground text-sm font-normal">/ {metrics.total_users}</span>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>إجمالي الملفات</CardDescription>
                            <FileText className="text-muted-foreground size-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold">{metrics.total_documents}</div>
                            {metrics.failed_documents > 0 && (
                                <p className="text-destructive mt-1 flex items-center gap-1 text-xs">
                                    <AlertTriangle className="size-3" />
                                    {metrics.failed_documents} ملف فشل
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>رسائل الطلبة</CardDescription>
                            <MessageSquare className="text-muted-foreground size-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold">{metrics.total_messages}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>تكلفة الشهر التقديرية</CardDescription>
                            <Coins className="text-muted-foreground size-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold">${metrics.monthly_cost_usd.toFixed(4)}</div>
                            <p className="text-muted-foreground mt-1 text-xs">{metrics.monthly_tokens.toLocaleString()} توكن</p>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">استهلاك الذكاء الاصطناعي هذا الشهر حسب النوع</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {monthlyByType.length === 0 ? (
                            <p className="text-muted-foreground text-sm">لا توجد سجلات استهلاك لهذا الشهر بعد.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-right text-sm">
                                    <thead>
                                        <tr className="border-b">
                                            <th className="py-2 font-semibold">النوع</th>
                                            <th className="py-2 font-semibold">عدد الاستدعاءات</th>
                                            <th className="py-2 font-semibold">التوكنات</th>
                                            <th className="py-2 font-semibold">التكلفة التقديرية</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {monthlyByType.map((row) => (
                                            <tr key={row.type} className="border-b last:border-0">
                                                <td className="py-2.5">
                                                    <Badge variant="outline">{row.type}</Badge>
                                                </td>
                                                <td className="py-2.5">{row.calls}</td>
                                                <td className="py-2.5">{row.tokens.toLocaleString()}</td>
                                                <td className="py-2.5">${row.cost_usd.toFixed(4)}</td>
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
