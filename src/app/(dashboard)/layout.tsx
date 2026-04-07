import Link from "next/link";

import { requireAdminSession } from "@/lib/auth";

const navigationItems = [
  { href: "/members", label: "成员管理" },
  { href: "/relations", label: "关系管理" },
  { href: "/tree", label: "家谱树" },
  { href: "/materials", label: "资料库" },
  { href: "/logs", label: "操作日志" },
];

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireAdminSession();

  return (
    <div className="min-h-screen bg-[color:var(--background)] px-6 py-6 lg:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-3rem)] max-w-[1600px] grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="rounded-[32px] border border-[color:var(--border)] bg-[color:var(--surface)] p-6 shadow-[0_18px_70px_rgba(92,47,18,0.08)]">
          <div className="space-y-3 border-b border-[color:var(--border)] pb-6">
            <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">GENEALOGY ADMIN</p>
            <h1 className="font-[family-name:var(--font-serif)] text-3xl leading-tight">族谱管理系统</h1>
            <p className="text-sm leading-7 text-[color:var(--muted)]">当前登录：{session.username}</p>
          </div>

          <nav className="mt-6 flex flex-col gap-2">
            {navigationItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-2xl border border-transparent px-4 py-3 text-sm text-[color:var(--muted)] transition hover:border-[color:var(--border)] hover:bg-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <form action="/api/auth/logout" method="post" className="mt-8">
            <button
              type="submit"
              className="w-full rounded-2xl border border-[color:var(--border)] bg-white px-4 py-3 text-sm font-medium text-[color:var(--foreground)] transition hover:border-[color:var(--accent)]"
            >
              退出登录
            </button>
          </form>
        </aside>

        <div className="flex min-h-full flex-col gap-6">
          <header className="rounded-[32px] border border-[color:var(--border)] bg-[color:var(--surface)] px-6 py-5 shadow-[0_18px_70px_rgba(92,47,18,0.05)]">
            <p className="text-sm tracking-[0.16em] text-[color:var(--muted)]">M1 基础骨架</p>
            <h2 className="mt-2 font-[family-name:var(--font-serif)] text-3xl">管理员登录、后台布局与成员基础管理</h2>
          </header>
          <div className="flex-1">{children}</div>
        </div>
      </div>
    </div>
  );
}
