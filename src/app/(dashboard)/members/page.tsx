import Link from "next/link";

import { prisma } from "@/lib/prisma";

export default async function MembersPage() {
  const members = await prisma.familyMember.findMany({
    orderBy: [{ paternalGeneration: "asc" }, { createdAt: "desc" }],
    take: 50,
  });

  return (
    <section className="rounded-[32px] border border-[color:var(--border)] bg-[color:var(--surface)] p-6 shadow-[0_18px_70px_rgba(92,47,18,0.05)]">
      <div className="flex flex-col gap-3 border-b border-[color:var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">成员列表</p>
          <h3 className="mt-2 font-[family-name:var(--font-serif)] text-3xl">家族成员基础数据</h3>
          <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
            当前页面用于验证 M1 数据链路是否跑通。后续将在这里加入搜索、分页、新增、编辑和删除操作。
          </p>
        </div>

        <div className="flex gap-3 text-sm">
          <Link
            href="/api/members"
            className="rounded-2xl border border-[color:var(--border)] bg-white px-4 py-3 text-[color:var(--foreground)] transition hover:border-[color:var(--accent)]"
          >
            查看 JSON 接口
          </Link>
          <span className="rounded-2xl bg-[color:var(--surface-strong)] px-4 py-3 text-[color:var(--accent-strong)]">
            当前显示最近 50 条
          </span>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-[28px] border border-[color:var(--border)] bg-white">
        <table className="min-w-full divide-y divide-[color:var(--border)] text-left text-sm">
          <thead className="bg-[color:var(--surface)] text-[color:var(--muted)]">
            <tr>
              <th className="px-5 py-4 font-medium">姓名</th>
              <th className="px-5 py-4 font-medium">性别</th>
              <th className="px-5 py-4 font-medium">出生年月</th>
              <th className="px-5 py-4 font-medium">地址</th>
              <th className="px-5 py-4 font-medium">父系代际</th>
              <th className="px-5 py-4 font-medium">状态</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[color:var(--border)]">
            {members.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-[color:var(--muted)]">
                  当前还没有成员数据，请先执行数据库迁移和种子初始化。
                </td>
              </tr>
            ) : (
              members.map((member) => (
                <tr key={member.id} className="transition hover:bg-[color:var(--surface)]/70">
                  <td className="px-5 py-4 font-medium">{member.fullName}</td>
                  <td className="px-5 py-4 text-[color:var(--muted)]">{member.gender}</td>
                  <td className="px-5 py-4 text-[color:var(--muted)]">{member.birthYearMonth ?? "未填写"}</td>
                  <td className="px-5 py-4 text-[color:var(--muted)]">{member.address ?? "未填写"}</td>
                  <td className="px-5 py-4 text-[color:var(--muted)]">{member.paternalGeneration ?? "未计算"}</td>
                  <td className="px-5 py-4 text-[color:var(--muted)]">{member.aliveStatus}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
