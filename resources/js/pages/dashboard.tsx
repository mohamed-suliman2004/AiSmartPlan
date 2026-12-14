import { ScoreChart, type ScorePoint } from '@/components/score-chart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { BookOpen, ClipboardList, ExternalLink, FileText, MessageSquare, TrendingUp } from 'lucide-react';

interface DashboardProps {
    stats: {
        courses_count: number;
        documents_count: number;
        conversations_count: number;
        quizzes_count: number;
    };
    recentDocuments: Array<{
        id: number;
        course_id: number;
        title: string;
        status: 'pending' | 'processing' | 'ready' | 'failed';
        page_count: number | null;
        course: { id: number; name: string; color: string } | null;
    }>;
    recentConversations: Array<{
        id: number;
        course_id: number;
        title: string;
        course: { id: number; name: string; color: string } | null;
    }>;
    scoreHistory: ScorePoint[];
    usage: {
        messages_remaining: number;
        messages_limit: number;
        quizzes_remaining: number;
        quizzes_limit: number;
        summaries_remaining: number;
        summaries_limit: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'لوحة التحكم',
        href: '/dashboard',
    },
];

export default function Dashboard({ stats, recentDocuments, recentConversations, scoreHistory, usage }: DashboardProps) {
    const statCards = [
        { label: 'المقررات', value: stats.courses_count, icon: BookOpen, href: '/courses' },
        { label: 'الملفات المرفوعة', value: stats.documents_count, icon: FileText, href: '/courses' },
        { label: 'المحادثات', value: stats.conversations_count, icon: MessageSquare, href: '/courses' },
        { label: 'الامتحانات', value: stats.quizzes_count, icon: ClipboardList, href: '/courses' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="لوحة التحكم" />

            <div dir="rtl" className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">لوحة تحكم الطالب</h1>
                        <p className="text-muted-foreground text-sm">ملخص تقدمك الدراسي واستهلاكك اليومي.</p>
                    </div>
                    <Button asChild>
                        <Link href={route('courses.index')}>تصفح المقررات</Link>
                    </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {statCards.map((item) => {
                        const Icon = item.icon;
                        return (
                            <Link key={item.label} href={item.href}>
                                <Card className="transition-shadow hover:shadow-md">
                                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                                        <CardDescription>{item.label}</CardDescription>
                                        <Icon className="text-muted-foreground size-4" />
                                    </CardHeader>
                                    <CardContent>
                                        <div className="text-3xl font-bold">{item.value}</div>
                                    </CardContent>
                                </Card>
                            </Link>
                        );
                    })}
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <TrendingUp className="size-5" />
                                تطور درجات الامتحانات
                            </CardTitle>
                            <CardDescription>نسبك المئوية عبر محاولات الامتحانات المسلمة.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ScoreChart data={scoreHistory} />
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">الاستهلاك اليومي المتبقي</CardTitle>
                            <CardDescription>يتجدد الرصيد اليومي تلقائياً عند منتصف الليل.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4 text-sm">
                            <div className="flex items-center justify-between rounded-lg border p-3">
                                <span>رسائل الدردشة</span>
                                <Badge variant="secondary">
                                    {usage.messages_remaining} / {usage.messages_limit}
                                </Badge>
                            </div>
                            <div className="flex items-center justify-between rounded-lg border p-3">
                                <span>توليد الامتحانات</span>
                                <Badge variant="secondary">
                                    {usage.quizzes_remaining} / {usage.quizzes_limit}
                                </Badge>
                            </div>
                            <div className="flex items-center justify-between rounded-lg border p-3">
                                <span>توليد الملخصات</span>
                                <Badge variant="secondary">
                                    {usage.summaries_remaining} / {usage.summaries_limit}
                                </Badge>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">آخر الملفات</CardTitle>
                            <CardDescription>وصول سريع لأحدث ملزماتك المرفوعة.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {recentDocuments.length === 0 ? (
                                <p className="text-muted-foreground text-sm">لم ترفع أي ملفات بعد.</p>
                            ) : (
                                <ul className="space-y-2">
                                    {recentDocuments.map((doc) => (
                                        <li key={doc.id}>
                                            <Link
                                                href={route('documents.show', doc.id)}
                                                className="hover:bg-muted/50 flex items-center justify-between rounded-lg border p-3 text-sm transition-colors"
                                            >
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">{doc.title}</p>
                                                    <p className="text-muted-foreground text-xs">{doc.course?.name}</p>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Badge variant={doc.status === 'ready' ? 'default' : 'secondary'}>{doc.status}</Badge>
                                                    <ExternalLink className="text-muted-foreground size-3.5" />
                                                </div>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">آخر المحادثات</CardTitle>
                            <CardDescription>أكمل جلسات المذاكرة السابقة.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {recentConversations.length === 0 ? (
                                <p className="text-muted-foreground text-sm">لا توجد محادثات بعد.</p>
                            ) : (
                                <ul className="space-y-2">
                                    {recentConversations.map((conv) => (
                                        <li key={conv.id}>
                                            <Link
                                                href={route('conversations.show', conv.id)}
                                                className="hover:bg-muted/50 flex items-center justify-between rounded-lg border p-3 text-sm transition-colors"
                                            >
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">{conv.title}</p>
                                                    <p className="text-muted-foreground text-xs">{conv.course?.name}</p>
                                                </div>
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
        </AppLayout>
    );
}
