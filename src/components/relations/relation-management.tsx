"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";

type MemberOption = {
  id: string;
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  paternalGeneration: number | null;
};

type AdminRole = "SUPER_ADMIN" | "ADMIN" | "EDITOR" | "VIEWER";

type RelationItem = {
  id: string;
  relationType: "FATHER_OF" | "MOTHER_OF" | "SPOUSE_OF";
  fromMember: MemberOption;
  toMember: MemberOption;
  createdAt: string | Date;
};

type Props = {
  members: MemberOption[];
  initialRelations: RelationItem[];
  role: AdminRole;
};

function relationLabel(type: RelationItem["relationType"]) {
  if (type === "FATHER_OF") return "父子";
  if (type === "MOTHER_OF") return "母子";
  return "配偶";
}

function memberLabel(member: MemberOption) {
  const generation = member.paternalGeneration == null ? "未定代际" : `${member.paternalGeneration} 代`;
  return `${member.fullName} · ${generation}`;
}

export function RelationManagement({ members, initialRelations, role }: Props) {
  const [relations, setRelations] = useState(initialRelations);
  const [keyword, setKeyword] = useState("");
  const [fromMemberId, setFromMemberId] = useState(members[0]?.id ?? "");
  const [toMemberId, setToMemberId] = useState(members[1]?.id ?? members[0]?.id ?? "");
  const [relationType, setRelationType] = useState<RelationItem["relationType"]>("FATHER_OF");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const canWriteRelation = role === "SUPER_ADMIN" || role === "ADMIN" || role === "EDITOR";
  const canDeleteRelation = role === "SUPER_ADMIN" || role === "ADMIN";

  const visibleRelations = useMemo(() => {
    const trimmedKeyword = keyword.trim().toLowerCase();

    if (!trimmedKeyword) {
      return relations;
    }

    return relations.filter((relation) => {
      return (
        relation.fromMember.fullName.toLowerCase().includes(trimmedKeyword) ||
        relation.toMember.fullName.toLowerCase().includes(trimmedKeyword) ||
        relationLabel(relation.relationType).includes(trimmedKeyword)
      );
    });
  }, [keyword, relations]);

  function resetSelection() {
    setFromMemberId(members[0]?.id ?? "");
    setToMemberId(members[1]?.id ?? members[0]?.id ?? "");
    setRelationType("FATHER_OF");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const response = await fetch("/api/relations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ fromMemberId, toMemberId, relationType }),
      });

      const payload = (await response.json().catch(() => null)) as {
        item?: RelationItem;
        message?: string;
      } | null;

      if (!response.ok || !payload?.item) {
        setFeedback(payload?.message ?? "关系创建失败，请检查输入。");
        return;
      }

      setRelations((prev) => [payload.item!, ...prev]);
      resetSelection();
      setFeedback("关系已创建。");
    });
  }

  function handleDelete(relation: RelationItem) {
    if (!window.confirm(`确认删除关系 ${relation.fromMember.fullName} -> ${relation.toMember.fullName} 吗？`)) {
      return;
    }

    setFeedback(null);

    startTransition(async () => {
      const response = await fetch(`/api/relations/${relation.id}`, {
        method: "DELETE",
      });

      const payload = (await response.json().catch(() => null)) as { message?: string } | null;

      if (!response.ok) {
        setFeedback(payload?.message ?? "删除关系失败。");
        return;
      }

      setRelations((prev) => prev.filter((item) => item.id !== relation.id));
      setFeedback("关系已删除。");
    });
  }

  return (
    <section className="rounded-[24px] border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-[0_18px_70px_rgba(92,47,18,0.05)] sm:rounded-[28px] sm:p-5 lg:rounded-[32px] lg:p-6">
      <div className="flex flex-col gap-3 border-b border-[color:var(--border)] pb-6">
        <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">关系管理</p>
        <h3 className="mobile-title font-[family-name:var(--font-serif)] text-3xl">父子、母子与配偶关系维护</h3>
        <p className="max-w-3xl text-sm leading-7 text-[color:var(--muted)]">
          当前已支持关系新增与删除，并包含父母唯一性校验、配偶去重和祖先闭环保护。
        </p>
      </div>

      <div className="mt-6 space-y-6">
        <div className="space-y-4">
          <div className="rounded-3xl border border-[color:var(--border)] bg-white p-4">
            <label className="text-sm text-[color:var(--muted)]" htmlFor="relation-search">
              搜索关系
            </label>
            <input
              id="relation-search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="按成员姓名搜索"
              className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
            />
          </div>

          <div className="space-y-3 md:hidden">
            {visibleRelations.length === 0 ? (
              <div className="rounded-2xl border border-[color:var(--border)] bg-white px-4 py-8 text-center text-sm text-[color:var(--muted)]">
                当前没有匹配关系。
              </div>
            ) : (
              visibleRelations.map((relation) => (
                <article key={relation.id} className="rounded-2xl border border-[color:var(--border)] bg-white p-4">
                  <p className="text-sm font-semibold">{relationLabel(relation.relationType)}</p>
                  <p className="mt-2 text-sm text-[color:var(--muted)]">
                    {relation.fromMember.fullName} → {relation.toMember.fullName}
                  </p>
                  {canDeleteRelation ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(relation)}
                      className="mt-3 rounded-xl border border-red-200 px-3 py-2 text-xs text-red-600"
                    >
                      删除
                    </button>
                  ) : null}
                </article>
              ))
            )}
          </div>

          <div className="table-scroll hidden rounded-[28px] border border-[color:var(--border)] bg-white md:block">
            <table className="divide-y divide-[color:var(--border)] text-left text-sm">
              <thead className="bg-[color:var(--surface)] text-[color:var(--muted)]">
                <tr>
                  <th className="px-4 py-3 font-medium">关系类型</th>
                  <th className="px-4 py-3 font-medium">起点成员</th>
                  <th className="px-4 py-3 font-medium">终点成员</th>
                  <th className="px-4 py-3 font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--border)]">
                {visibleRelations.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-[color:var(--muted)]">
                      当前没有匹配关系。
                    </td>
                  </tr>
                ) : (
                  visibleRelations.map((relation) => (
                    <tr key={relation.id} className="transition hover:bg-[color:var(--surface)]/70">
                      <td className="px-4 py-3 font-medium">{relationLabel(relation.relationType)}</td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">{relation.fromMember.fullName}</td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">{relation.toMember.fullName}</td>
                      <td className="px-4 py-3">
                        {canDeleteRelation ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(relation)}
                            className="rounded-xl border border-red-200 px-3 py-2 text-xs text-red-600"
                          >
                            删除
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {canWriteRelation ? (
          <div className="rounded-3xl border border-[color:var(--border)] bg-white p-5">
            <p className="text-xs tracking-[0.2em] text-[color:var(--muted)]">新增关系</p>
            <h4 className="mt-2 font-[family-name:var(--font-serif)] text-2xl">录入成员关系</h4>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <label className="block text-sm text-[color:var(--muted)]">
              关系类型
              <select
                value={relationType}
                onChange={(event) => setRelationType(event.target.value as RelationItem["relationType"])}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              >
                <option value="FATHER_OF">父子关系</option>
                <option value="MOTHER_OF">母子关系</option>
                <option value="SPOUSE_OF">配偶关系</option>
              </select>
            </label>

            <label className="block text-sm text-[color:var(--muted)]">
              起点成员
              <select
                value={fromMemberId}
                onChange={(event) => setFromMemberId(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              >
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {memberLabel(member)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm text-[color:var(--muted)]">
              终点成员
              <select
                value={toMemberId}
                onChange={(event) => setToMemberId(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              >
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {memberLabel(member)}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="submit"
              disabled={isPending}
              className="rounded-2xl bg-[color:var(--accent)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-70"
            >
              {isPending ? "提交中..." : "新增关系"}
            </button>
          </form>

          {feedback ? (
            <p className="mt-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-3 text-sm text-[color:var(--muted)]">
              {feedback}
            </p>
          ) : null}
        </div>
        ) : null}
      </div>
    </section>
  );
}
