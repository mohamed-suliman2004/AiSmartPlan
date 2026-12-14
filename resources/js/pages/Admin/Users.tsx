import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData, type User } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { FormEventHandler, useState } from 'react';

interface AdminUser extends User {
    courses_count: number;
    documents_count: number;
}

interface AdminUsersProps {
    users: {
        data: AdminUser[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
    };
    filters: {
        search: string;
        status: string;
        role: string;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'لوحة الإدارة', href: '/admin' },
    { title: 'المستخدمون', href: '/admin/users' },
];

export default function AdminUsers({ users, filters }: AdminUsersProps) {
    const { flash } = usePage<SharedData>().props;
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [role, setRole] = useState(filters.role);
    const [limits, setLimits] = useState<Record<number, number>>({});

    const applyFilters: FormEventHandler = (e) => {
        e.preventDefault();
        router.get(route('admin.users.index'), { search, status, role }, { preserveState: true });
    };

    const toggleActive = (user: AdminUser) => {
        router.patch(
            route('admin.users.update', user.id),
            { is_active: !user.is_active },
            { preserveScroll: true },
        );
    };

    const saveLimit = (user: AdminUser) => {
        const value = limits[user.id] ?? user.daily_message_limit;
        router.patch(
            route('admin.users.update', user.id),
            { daily_message_limit: value },
            { preserveScroll: true },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="إدارة المستخدمين" />

            <div dir="rtl" className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">إدارة المستخدمين</h1>
                    <p className="text-muted-foreground text-sm">البحث والتصفية، تفعيل أو تعطيل الحسابات، وضبط الحدود اليومية.</p>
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

                <form onSubmit={applyFilters} className="flex flex-wrap items-center gap-3">
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="ابحث بالاسم أو البريد..."
                        className="max-w-xs"
                    />
                    <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="border-input bg-background h-9 rounded-md border px-3 text-sm"
                    >
                        <option value="all">كل الحالات</option>
                        <option value="active">نشط</option>
                        <option value="inactive">معطّل</option>
                    </select>
                    <select
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="border-input bg-background h-9 rounded-md border px-3 text-sm"
                    >
                        <option value="all">كل الأدوار</option>
                        <option value="student">طالب</option>
                        <option value="admin">أدمن</option>
                    </select>
                    <Button type="submit">تصفية</Button>
                </form>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">قائمة المستخدمين</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full text-right text-sm">
                                <thead>
                                    <tr className="border-b">
                                        <th className="py-2 font-semibold">المستخدم</th>
                                        <th className="py-2 font-semibold">الدور</th>
                                        <th className="py-2 font-semibold">المقررات / الملفات</th>
                                        <th className="py-2 font-semibold">الحد اليومي</th>
                                        <th className="py-2 font-semibold">الحالة</th>
                                        <th className="py-2 font-semibold">إجراء</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.data.map((user) => (
                                        <tr key={user.id} className="border-b last:border-0">
                                            <td className="py-3">
                                                <p className="font-medium">{user.name}</p>
                                                <p className="text-muted-foreground text-xs">{user.email}</p>
                                            </td>
                                            <td className="py-3">
                                                <Badge variant={user.role === 'admin' ? 'default' : 'outline'}>
                                                    {user.role === 'admin' ? 'أدمن' : 'طالب'}
                                                </Badge>
                                            </td>
                                            <td className="py-3 text-xs">
                                                {user.courses_count} مقرر • {user.documents_count} ملف
                                            </td>
                                            <td className="py-3">
                                                <div className="flex items-center gap-1.5">
                                                    <Input
                                                        type="number"
                                                        min={0}
                                                        max={1000}
                                                        value={limits[user.id] ?? user.daily_message_limit}
                                                        onChange={(e) =>
                                                            setLimits((prev) => ({
                                                                ...prev,
                                                                [user.id]: parseInt(e.target.value, 10) || 0,
                                                            }))
                                                        }
                                                        className="h-8 w-20"
                                                    />
                                                    <Button type="button" size="sm" variant="outline" onClick={() => saveLimit(user)}>
                                                        حفظ
                                                    </Button>
                                                </div>
                                            </td>
                                            <td className="py-3">
                                                <Badge variant={user.is_active ? 'default' : 'destructive'}>
                                                    {user.is_active ? 'نشط' : 'معطّل'}
                                                </Badge>
                                            </td>
                                            <td className="py-3">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant={user.is_active ? 'destructive' : 'outline'}
                                                    onClick={() => toggleActive(user)}
                                                >
                                                    {user.is_active ? 'تعطيل' : 'تفعيل'}
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
