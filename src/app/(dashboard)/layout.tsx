import Link from "next/link";

import { requireAdminSession } from "@/lib/auth";

const baseNavigationItems = [
  { href: "/tree", label: "家谱树" },
  { href: "/members", label: "成员管理" },
  { href: "/relations", label: "关系管理" },
  { href: "/materials", label: "资料库" },
  { href: "/logs", label: "操作日志" },
];

const adminNavItem = { href: "/admins", label: "权限管理" };

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireAdminSession();

  return (
    <div className="min-h-screen bg-[color:var(--background)] px-3 py-3 sm:px-5 sm:py-5 lg:px-8 lg:py-6">
      <div className="mx-auto grid min-h-[calc(100vh-1.5rem)] max-w-[1600px] grid-cols-1 gap-4 lg:min-h-[calc(100vh-3rem)] lg:gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="rounded-[24px] border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-[0_18px_70px_rgba(92,47,18,0.08)] sm:rounded-[28px] sm:p-5 lg:flex lg:rounded-[32px] lg:flex-col lg:p-6">
          <div className="space-y-3 border-b border-[color:var(--border)] pb-6">
            <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">GENEALOGY ADMIN</p>
            <h1 className="font-[family-name:var(--font-serif)] text-2xl leading-tight sm:text-3xl">族谱管理系统</h1>
            <p className="text-sm leading-7 text-[color:var(--muted)]">当前登录：{session.username}</p>
          </div>

          <nav className="mt-5 flex gap-2 overflow-x-auto pb-1 lg:mt-6 lg:flex-col lg:overflow-visible lg:pb-0">
            {baseNavigationItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-2xl border border-transparent px-4 py-2.5 text-sm text-[color:var(--muted)] transition hover:border-[color:var(--border)] hover:bg-white lg:py-3"
              >
                {item.label}
              </Link>
            ))}
            {session.role === "SUPER_ADMIN" ? (
              <Link
                key={adminNavItem.href}
                href={adminNavItem.href}
                className="shrink-0 rounded-2xl border border-transparent px-4 py-2.5 text-sm text-[color:var(--muted)] transition hover:border-[color:var(--border)] hover:bg-white lg:py-3"
              >
                {adminNavItem.label}
              </Link>
            ) : null}
          </nav>

          <form action="/api/auth/logout" method="post" className="mt-8 hidden lg:mt-auto lg:block">
            <button
              type="submit"
              className="w-full rounded-2xl border border-[color:var(--border)] bg-white px-4 py-3 text-sm font-medium text-[color:var(--foreground)] transition hover:border-[color:var(--accent)]"
            >
              退出登录
            </button>
          </form>
        </aside>

        <div className="flex min-h-full flex-col gap-4 lg:gap-6">
          <div className="flex-1">{children}</div>
          <form action="/api/auth/logout" method="post" className="lg:hidden">
            <button
              type="submit"
              className="w-full rounded-2xl border border-[color:var(--border)] bg-white px-4 py-3 text-sm font-medium text-[color:var(--foreground)] transition hover:border-[color:var(--accent)]"
            >
              退出登录
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
