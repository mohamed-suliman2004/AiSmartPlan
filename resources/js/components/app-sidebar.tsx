import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { type NavItem, type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { AlertTriangle, BookOpen, ClipboardList, LayoutGrid, Shield, Users } from 'lucide-react';
import AppLogo from './app-logo';

const mainNavItems: NavItem[] = [
    {
        title: 'لوحة التحكم',
        url: '/dashboard',
        icon: LayoutGrid,
    },
    {
        title: 'المقررات',
        url: '/courses',
        icon: BookOpen,
    },
    {
        title: 'الامتحانات',
        url: '/quizzes',
        icon: ClipboardList,
    },
];

const adminNavItems: NavItem[] = [
    {
        title: 'لوحة الإدارة',
        url: '/admin',
        icon: Shield,
    },
    {
        title: 'المستخدمون',
        url: '/admin/users',
        icon: Users,
    },
    {
        title: 'الملفات الفاشلة',
        url: '/admin/documents/failed',
        icon: AlertTriangle,
    },
];

export function AppSidebar() {
    const { auth } = usePage<SharedData>().props;
    const isAdmin = auth.user?.role === 'admin';

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={isAdmin ? [...mainNavItems, ...adminNavItems] : mainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
