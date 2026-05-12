import Link from "next/link";

import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const [memberCount, relationCount, materialCount] = await Promise.all([
    prisma.familyMember.count(),
    prisma.memberRelation.count(),
    prisma.materialAsset.count(),
  ]);

  const metrics = [
    { label: "家族成员", value: memberCount, description: "当前已录入成员总数" },
    { label: "关系记录", value: relationCount, description: "父子、母子与配偶关系" },
    { label: "资料文件", value: materialCount, description: "资料库已绑定文件数量" },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
      <section className="rounded-[24px] border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-[0_18px_70px_rgba(92,47,18,0.05)] sm:rounded-[28px] sm:p-5 lg:rounded-[32px] lg:p-6">
        <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">项目概览</p>
        <h3 className="mobile-title mt-2 font-[family-name:var(--font-serif)] text-3xl">后台骨架已经就位</h3>
        <p className="mt-4 max-w-3xl text-sm leading-8 text-[color:var(--muted)]">
          当前版本已打通登录、权限拦截、SQLite 数据库、Prisma 模型和成员列表查询。后续可继续推进成员新增、关系维护和家谱树渲染。
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {metrics.map((metric) => (
            <article key={metric.label} className="rounded-3xl border border-[color:var(--border)] bg-white p-5">
              <p className="text-sm text-[color:var(--muted)]">{metric.label}</p>
              <p className="mt-4 text-4xl font-semibold text-[color:var(--accent-strong)]">{metric.value}</p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{metric.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-[24px] border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-[0_18px_70px_rgba(92,47,18,0.05)] sm:rounded-[28px] sm:p-5 lg:rounded-[32px] lg:p-6">
        <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">下一步</p>
        <ul className="mt-4 space-y-4 text-sm leading-7 text-[color:var(--foreground)]">
          <li className="rounded-2xl border border-[color:var(--border)] bg-white px-4 py-4">完成成员新增、编辑、删除接口</li>
          <li className="rounded-2xl border border-[color:var(--border)] bg-white px-4 py-4">实现父子、母子、配偶关系维护</li>
          <li className="rounded-2xl border border-[color:var(--border)] bg-white px-4 py-4">接入 React Flow 家谱树展示</li>
        </ul>

        <Link
          href="/members"
          className="mt-6 inline-flex rounded-2xl bg-[color:var(--accent)] px-5 py-3 text-sm font-semibold tracking-[0.14em] text-white transition hover:bg-[color:var(--accent-strong)]"
        >
          查看成员列表
        </Link>
      </section>
    </div>
  );
}
