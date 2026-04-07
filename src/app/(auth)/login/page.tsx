import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { getSession } from "@/lib/auth";

export default async function LoginPage() {
  const session = await getSession();

  if (session) {
    redirect("/members");
  }

  return (
    <main className="grid min-h-screen grid-cols-1 bg-[color:var(--background)] lg:grid-cols-[1.15fr_0.85fr]">
      <section className="relative overflow-hidden px-8 py-12 lg:px-14 lg:py-16">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(232,200,157,0.55),transparent_25%),radial-gradient(circle_at_80%_15%,rgba(139,69,19,0.18),transparent_20%)]" />
        <div className="relative flex h-full flex-col justify-between rounded-[32px] border border-[color:var(--border)] bg-[color:var(--surface)]/90 p-10 shadow-[0_20px_80px_rgba(92,47,18,0.08)]">
          <div className="space-y-5">
            <span className="inline-flex rounded-full border border-[color:var(--border)] bg-white/70 px-4 py-1 text-xs tracking-[0.24em] text-[color:var(--muted)]">
              FAMILY ARCHIVE CONSOLE
            </span>
            <h1 className="max-w-3xl font-[family-name:var(--font-serif)] text-5xl leading-tight text-[color:var(--foreground)]">
              族谱资料与家族关系的统一管理后台
            </h1>
            <p className="max-w-2xl text-lg leading-8 text-[color:var(--muted)]">
              当前阶段已完成 M1 基础骨架：管理员登录、后台布局、Prisma + SQLite 初始化和成员列表基础查询。
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <article className="rounded-3xl border border-[color:var(--border)] bg-white/70 p-5">
              <p className="text-xs tracking-[0.2em] text-[color:var(--muted)]">当前状态</p>
              <p className="mt-3 text-2xl font-semibold">M1 进行中</p>
            </article>
            <article className="rounded-3xl border border-[color:var(--border)] bg-white/70 p-5">
              <p className="text-xs tracking-[0.2em] text-[color:var(--muted)]">数据库</p>
              <p className="mt-3 text-2xl font-semibold">SQLite + Prisma</p>
            </article>
            <article className="rounded-3xl border border-[color:var(--border)] bg-white/70 p-5">
              <p className="text-xs tracking-[0.2em] text-[color:var(--muted)]">访问范围</p>
              <p className="mt-3 text-2xl font-semibold">仅管理员</p>
            </article>
          </div>
        </div>
      </section>

      <section className="flex items-center px-8 py-12 lg:px-14 lg:py-16">
        <div className="w-full max-w-md rounded-[32px] border border-[color:var(--border)] bg-[color:var(--surface)] p-8 shadow-[0_20px_60px_rgba(92,47,18,0.08)]">
          <div className="mb-8 space-y-2">
            <p className="text-sm tracking-[0.2em] text-[color:var(--muted)]">管理员登录</p>
            <h2 className="font-[family-name:var(--font-serif)] text-3xl text-[color:var(--foreground)]">
              进入族谱管理台
            </h2>
            <p className="text-sm leading-7 text-[color:var(--muted)]">
              默认种子账号会在执行数据库初始化后写入。首次登录后建议尽快修改密码。
            </p>
          </div>

          <LoginForm />
        </div>
      </section>
    </main>
  );
}
