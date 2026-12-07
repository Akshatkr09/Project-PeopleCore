'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  CalendarDays,
  Wallet,
  FileText,
  LogOut,
  Menu,
  Bell,
  Search,
  ClipboardList,
  Building2,
} from 'lucide-react';
import { api, clearSession } from '@/lib/api';

type Role = 'EMPLOYEE' | 'MANAGER' | 'HR_OFFICER' | 'PAYROLL_SPECIALIST' | 'ADMIN';
type SessionUser = {
  id: string;
  email: string;
  role: Role;
  employee?: {
    firstName: string;
    lastName: string;
    title: string;
  } | null;
};

const nav = [
  { label: 'Overview', href: '/', icon: LayoutDashboard, roles: ['EMPLOYEE', 'MANAGER', 'HR_OFFICER', 'PAYROLL_SPECIALIST', 'ADMIN'] },
  { label: 'Employees', href: '/employees', icon: Users, roles: ['EMPLOYEE', 'MANAGER', 'HR_OFFICER', 'PAYROLL_SPECIALIST', 'ADMIN'] },
  { label: 'Attendance', href: '/attendance', icon: CalendarCheck, roles: ['EMPLOYEE', 'MANAGER', 'HR_OFFICER', 'ADMIN'] },
  { label: 'Leave management', href: '/leave', icon: CalendarDays, roles: ['EMPLOYEE', 'MANAGER', 'HR_OFFICER', 'ADMIN'] },
  { label: 'Payroll', href: '/payroll', icon: Wallet, roles: ['PAYROLL_SPECIALIST', 'ADMIN'] },
  { label: 'Performance', href: '/performance', icon: ClipboardList, roles: ['MANAGER', 'HR_OFFICER', 'ADMIN'] },
  { label: 'Documents', href: '/documents', icon: FileText, roles: ['EMPLOYEE', 'MANAGER', 'HR_OFFICER', 'ADMIN'] },
  { label: 'Organization', href: '/organization', icon: Building2, roles: ['MANAGER', 'HR_OFFICER', 'ADMIN'] },
] as const;

const roleLabels: Record<Role, string> = {
  EMPLOYEE: 'Employee',
  MANAGER: 'Manager',
  HR_OFFICER: 'HR Officer',
  PAYROLL_SPECIALIST: 'Payroll Specialist',
  ADMIN: 'Administrator',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobile, setMobile] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const isLogin = pathname === '/login';

  useEffect(() => {
    if (isLogin) {
      setAuthChecked(true);
      return;
    }

    let active = true;
    const token = sessionStorage.getItem('peoplecore_access_token');

    if (!token) {
      clearSession();
      router.replace('/login');
      setAuthChecked(true);
      return;
    }

    api<{ data: SessionUser }>('/auth/me')
      .then((result) => {
        if (active) setUser(result.data);
      })
      .catch(() => {
        if (!active) return;
        clearSession();
        router.replace('/login');
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });

    return () => {
      active = false;
    };
  }, [isLogin, pathname, router]);

  async function signOut() {
    const refreshToken = sessionStorage.getItem('peoplecore_refresh_token');
    try {
      await api('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // Clear the local session even if the API is unavailable.
    } finally {
      clearSession();
      setUser(null);
      router.replace('/login');
    }
  }

  if (isLogin) return <>{children}</>;

  // Do not render protected pages until the session has been verified.
  if (!authChecked || !user) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f5f7fb]">
        <p className="text-sm text-[#667085]">Verifying your PeopleCore session…</p>
      </main>
    );
  }

  const visibleNav = nav.filter((item) =>
    (item.roles as readonly string[]).includes(user.role),
  );
  const displayName = user.employee
    ? `${user.employee.firstName} ${user.employee.lastName}`
    : user.email;

  return (
    <div className="min-h-screen">
      <aside className={`fixed inset-y-0 left-0 z-40 w-[248px] border-r border-[#e8ecf3] bg-white px-4 py-5 transition-transform lg:translate-x-0 ${mobile ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="mb-9 flex items-center gap-3 px-2">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#3659d9] text-lg font-black text-white">P</div>
          <div>
            <div className="text-[17px] font-extrabold tracking-tight">PeopleCore</div>
            <div className="text-[10px] font-semibold uppercase tracking-[.16em] text-[#98a2b3]">People operations</div>
          </div>
        </div>
        <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-[#98a2b3]">Workspace</div>
        <nav className="space-y-1">
          {visibleNav.map(({ label, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMobile(false)}
              className={`nav-link ${pathname === href ? 'active' : ''}`}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="absolute bottom-5 left-4 right-4">
          <div className="mb-3 rounded-xl bg-[#f5f7fb] p-3">
            <div className="text-xs font-bold">People operations</div>
            <div className="mt-1 text-[11px] leading-5 text-[#667085]">Keep teams, time and payroll in sync.</div>
          </div>
          <button onClick={signOut} className="nav-link w-full">
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-[248px]">
        <header className="sticky top-0 z-30 flex h-[70px] items-center justify-between border-b border-[#e8ecf3] bg-white/90 px-5 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button className="text-[#667085] lg:hidden" onClick={() => setMobile(!mobile)}>
              <Menu />
            </button>
            <div className="hidden items-center gap-2 rounded-lg bg-[#f5f7fb] px-3 py-2 text-xs text-[#98a2b3] sm:flex">
              <Search size={14} />
              Search people, teams, requests...
            </div>
            <div className="text-xs text-[#98a2b3] sm:hidden">PeopleCore / Workspace</div>
          </div>
          <div className="flex items-center gap-4">
            <button className="relative text-[#667085]" aria-label="Notifications">
              <Bell size={18} />
            </button>
            <div className="flex items-center gap-2 border-l border-[#e8ecf3] pl-4">
              <div className="grid h-8 w-8 place-items-center rounded-full bg-[#e9edff] text-xs font-bold text-[#3659d9]">
                {displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <div className="text-xs font-bold">{displayName}</div>
                <div className="text-[10px] text-[#98a2b3]">{roleLabels[user.role]}</div>
              </div>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1440px] p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}
