'use client';
// app/admin/frame.tsx — picks the frame for an admin page. The sign-in and
// two-factor screens come BEFORE access is confirmed, so they render bare;
// every other admin page sits inside the sidebar shell and its access check.
import { usePathname } from 'next/navigation';
import { ADMIN_BARE_PATHS } from '@/lib/admin/next';
import AdminShell from './shell';

export default function AdminFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (ADMIN_BARE_PATHS.includes(path)) return <>{children}</>;
  return <AdminShell>{children}</AdminShell>;
}
