"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";

type MemberItem = {
  id: string;
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  birthYearMonth: string | null;
  birthCalendar: "SOLAR" | "LUNAR";
  deathYearMonth: string | null;
  deathCalendar: "SOLAR" | "LUNAR" | null;
  remark: string | null;
  address: string | null;
  aliveStatus: "ALIVE" | "DECEASED" | "UNKNOWN";
  paternalGeneration: number | null;
};

type Props = {
  initialMembers: MemberItem[];
};

type FormState = {
  fullName: string;
  gender: MemberItem["gender"];
  birthYearMonth: string;
  birthCalendar: MemberItem["birthCalendar"];
  deathYearMonth: string;
  deathCalendar: "" | NonNullable<MemberItem["deathCalendar"]>;
  remark: string;
  address: string;
  aliveStatus: MemberItem["aliveStatus"];
  paternalGeneration: string;
};

const emptyFormState: FormState = {
  fullName: "",
  gender: "UNKNOWN",
  birthYearMonth: "",
  birthCalendar: "SOLAR",
  deathYearMonth: "",
  deathCalendar: "",
  remark: "",
  address: "",
  aliveStatus: "UNKNOWN",
  paternalGeneration: "",
};

function mapMemberToFormState(member: MemberItem): FormState {
  return {
    fullName: member.fullName,
    gender: member.gender,
    birthYearMonth: member.birthYearMonth ?? "",
    birthCalendar: member.birthCalendar,
    deathYearMonth: member.deathYearMonth ?? "",
    deathCalendar: member.deathCalendar ?? "",
    remark: member.remark ?? "",
    address: member.address ?? "",
    aliveStatus: member.aliveStatus,
    paternalGeneration: member.paternalGeneration == null ? "" : String(member.paternalGeneration),
  };
}

function genderLabel(gender: MemberItem["gender"]) {
  if (gender === "MALE") return "男";
  if (gender === "FEMALE") return "女";
  return "未知";
}

function aliveStatusLabel(status: MemberItem["aliveStatus"]) {
  if (status === "ALIVE") return "在世";
  if (status === "DECEASED") return "已故";
  return "未知";
}

function calendarLabel(calendar: "SOLAR" | "LUNAR" | null) {
  if (calendar === "LUNAR") return "农历";
  if (calendar === "SOLAR") return "公历";
  return "未设置";
}

function formatYearMonthWithCalendar(yearMonth: string | null, calendar: "SOLAR" | "LUNAR" | null) {
  if (!yearMonth) {
    return "未填写";
  }

  return `${yearMonth}（${calendarLabel(calendar)}）`;
}

export function MemberManagement({ initialMembers }: Props) {
  const [members, setMembers] = useState(initialMembers);
  const [keyword, setKeyword] = useState("");
  const [formState, setFormState] = useState<FormState>(emptyFormState);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailMemberId, setDetailMemberId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const visibleMembers = useMemo(() => {
    const trimmedKeyword = keyword.trim().toLowerCase();

    if (!trimmedKeyword) {
      return members;
    }

    return members.filter((member) => {
      return (
        member.fullName.toLowerCase().includes(trimmedKeyword) ||
        (member.address ?? "").toLowerCase().includes(trimmedKeyword) ||
        (member.birthYearMonth ?? "").toLowerCase().includes(trimmedKeyword)
      );
    });
  }, [keyword, members]);

  function resetForm() {
    setEditingId(null);
    setFormState(emptyFormState);
  }

  function fillForEdit(member: MemberItem) {
    setEditingId(member.id);
    setFormState(mapMemberToFormState(member));
    setDetailMemberId(null);
    setFeedback(`正在编辑：${member.fullName}`);
  }

  const detailMember = useMemo(() => {
    if (!detailMemberId) {
      return null;
    }

    return members.find((item) => item.id === detailMemberId) ?? null;
  }, [detailMemberId, members]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const payload = {
        fullName: formState.fullName,
        gender: formState.gender,
        birthYearMonth: formState.birthYearMonth,
        birthCalendar: formState.birthCalendar,
        deathYearMonth: formState.deathYearMonth,
        deathCalendar: formState.deathCalendar || null,
        remark: formState.remark,
        address: formState.address,
        aliveStatus: formState.aliveStatus,
        paternalGeneration: formState.paternalGeneration,
      };

      const endpoint = editingId ? `/api/members/${editingId}` : "/api/members";
      const method = editingId ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => null)) as {
        item?: MemberItem;
        message?: string;
        errors?: {
          fieldErrors?: Record<string, string[] | undefined>;
          formErrors?: string[];
        };
      } | null;

      if (!response.ok || !data?.item) {
        const firstFieldError = data?.errors?.fieldErrors
          ? Object.values(data.errors.fieldErrors).find((value) => Array.isArray(value) && value.length > 0)?.[0]
          : null;
        const firstFormError = data?.errors?.formErrors?.[0] ?? null;
        setFeedback(firstFieldError ?? firstFormError ?? data?.message ?? "提交失败，请检查输入后重试。");
        return;
      }

      if (editingId) {
        setMembers((prev) => prev.map((member) => (member.id === editingId ? data.item! : member)));
        setFeedback("成员信息已更新。");
      } else {
        setMembers((prev) => [data.item!, ...prev]);
        setFeedback("成员已新增。");
      }

      resetForm();
    });
  }

  function handleDelete(member: MemberItem) {
    const confirmed = window.confirm(`确认删除成员 ${member.fullName} 吗？`);

    if (!confirmed) {
      return;
    }

    setFeedback(null);

    startTransition(async () => {
      let response = await fetch(`/api/members/${member.id}`, {
        method: "DELETE",
      });

      let data = (await response.json().catch(() => null)) as
        | {
            message?: string;
            relationCount?: number;
            bindingCount?: number;
            canForceDelete?: boolean;
          }
        | null;

      if (response.status === 409 && data?.canForceDelete) {
        const relationCount = data.relationCount ?? 0;
        const bindingCount = data.bindingCount ?? 0;
        const forceConfirmed = window.confirm(
          `${data.message ?? "该成员存在关联数据。"}\n\n` +
            `关联关系：${relationCount} 条\n关联资料：${bindingCount} 条\n\n` +
            "是否执行强制删除？\n强制删除会清理该成员的所有关系和资料绑定记录。"
        );

        if (!forceConfirmed) {
          setFeedback("已取消强制删除。请先清理关联关系或资料后再删除。");
          return;
        }

        response = await fetch(`/api/members/${member.id}?force=true`, {
          method: "DELETE",
          headers: {
            "x-force-delete": "1",
          },
        });

        data = (await response.json().catch(() => null)) as { message?: string } | null;
      }

      if (!response.ok) {
        setFeedback(data?.message ?? "删除失败，请稍后重试。");
        return;
      }

      setMembers((prev) => prev.filter((item) => item.id !== member.id));

      if (editingId === member.id) {
        resetForm();
      }

      if (detailMemberId === member.id) {
        setDetailMemberId(null);
      }

      setFeedback("成员已删除。若存在关联关系或资料绑定，已一并清理。");
    });
  }

  return (
    <section className="rounded-[24px] border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-[0_18px_70px_rgba(92,47,18,0.05)] sm:rounded-[28px] sm:p-5 lg:rounded-[32px] lg:p-6">
      <div className="flex flex-col gap-3 border-b border-[color:var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">成员管理</p>
          <h3 className="mobile-title mt-2 font-[family-name:var(--font-serif)] text-3xl">成员新增、编辑与删除</h3>
          <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
            支持成员新增、编辑、删除，并可维护出生/去世时间（公历/农历）与备注信息。
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-6">
        <div className="space-y-4">
          <div className="rounded-3xl border border-[color:var(--border)] bg-white p-4">
            <label className="text-sm text-[color:var(--muted)]" htmlFor="member-search">
              搜索成员
            </label>
            <input
              id="member-search"
              type="text"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="按姓名、出生年月、地址搜索"
              className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none transition focus:border-[color:var(--accent)]"
            />
          </div>

          <div className="space-y-3 md:hidden">
            {visibleMembers.length === 0 ? (
              <div className="rounded-2xl border border-[color:var(--border)] bg-white px-4 py-8 text-center text-sm text-[color:var(--muted)]">
                没有匹配成员。
              </div>
            ) : (
              visibleMembers.map((member) => (
                <article key={member.id} className="rounded-2xl border border-[color:var(--border)] bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-base font-semibold">{member.fullName}</h4>
                      <p className="mt-1 text-xs text-[color:var(--muted)]">
                        {genderLabel(member.gender)} · {aliveStatusLabel(member.aliveStatus)} · {member.paternalGeneration ?? "未定"} 代
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1 text-sm text-[color:var(--muted)]">
                    <p>出生：{formatYearMonthWithCalendar(member.birthYearMonth, member.birthCalendar)}</p>
                    <p>去世：{formatYearMonthWithCalendar(member.deathYearMonth, member.deathCalendar)}</p>
                    <p>备注：{member.remark ?? "-"}</p>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailMemberId(member.id)}
                      className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs text-[color:var(--foreground)]"
                    >
                      查看详情
                    </button>
                    <button
                      type="button"
                      onClick={() => fillForEdit(member)}
                      className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs text-[color:var(--foreground)]"
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(member)}
                      className="rounded-xl border border-red-200 px-3 py-2 text-xs text-red-600"
                    >
                      删除
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>

          <div className="table-scroll hidden rounded-[28px] border border-[color:var(--border)] bg-white md:block">
            <table className="divide-y divide-[color:var(--border)] text-left text-sm">
              <thead className="bg-[color:var(--surface)] text-[color:var(--muted)]">
                <tr>
                  <th className="px-4 py-3 font-medium">姓名</th>
                  <th className="px-4 py-3 font-medium">性别</th>
                  <th className="px-4 py-3 font-medium">出生时间</th>
                  <th className="px-4 py-3 font-medium">去世时间</th>
                  <th className="px-4 py-3 font-medium">父系代际</th>
                  <th className="px-4 py-3 font-medium">状态</th>
                  <th className="px-4 py-3 font-medium">备注</th>
                  <th className="px-4 py-3 font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--border)]">
                {visibleMembers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-10 text-center text-[color:var(--muted)]">
                      没有匹配成员。
                    </td>
                  </tr>
                ) : (
                  visibleMembers.map((member) => (
                    <tr key={member.id} className="transition hover:bg-[color:var(--surface)]/70">
                      <td className="px-4 py-3 font-medium">{member.fullName}</td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">{genderLabel(member.gender)}</td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">
                        {formatYearMonthWithCalendar(member.birthYearMonth, member.birthCalendar)}
                      </td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">
                        {formatYearMonthWithCalendar(member.deathYearMonth, member.deathCalendar)}
                      </td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">{member.paternalGeneration ?? "未填写"}</td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">{aliveStatusLabel(member.aliveStatus)}</td>
                      <td className="max-w-[240px] truncate px-4 py-3 text-[color:var(--muted)]">
                        {member.remark ?? "-"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => fillForEdit(member)}
                            className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs text-[color:var(--foreground)]"
                          >
                            编辑
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(member)}
                            className="rounded-xl border border-red-200 px-3 py-2 text-xs text-red-600"
                          >
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-3xl border border-[color:var(--border)] bg-white p-5">
          <p className="text-xs tracking-[0.2em] text-[color:var(--muted)]">{editingId ? "编辑成员" : "新增成员"}</p>
          <h4 className="mt-2 font-[family-name:var(--font-serif)] text-2xl">
            {editingId ? "更新成员资料" : "录入新成员"}
          </h4>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <label className="block text-sm text-[color:var(--muted)]">
              姓名
              <input
                required
                value={formState.fullName}
                onChange={(event) => setFormState((prev) => ({ ...prev, fullName: event.target.value }))}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm text-[color:var(--muted)]">
                性别
                <select
                  value={formState.gender}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      gender: event.target.value as MemberItem["gender"],
                    }))
                  }
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                >
                  <option value="UNKNOWN">未知</option>
                  <option value="MALE">男</option>
                  <option value="FEMALE">女</option>
                </select>
              </label>

              <label className="block text-sm text-[color:var(--muted)]">
                在世状态
                <select
                  value={formState.aliveStatus}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      aliveStatus: event.target.value as MemberItem["aliveStatus"],
                    }))
                  }
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                >
                  <option value="UNKNOWN">未知</option>
                  <option value="ALIVE">在世</option>
                  <option value="DECEASED">已故</option>
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm text-[color:var(--muted)]">
                出生时间（YYYY-MM）
                <input
                  type="month"
                  value={formState.birthYearMonth}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, birthYearMonth: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                />
              </label>

              <label className="block text-sm text-[color:var(--muted)]">
                出生历法
                <select
                  value={formState.birthCalendar}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      birthCalendar: event.target.value as MemberItem["birthCalendar"],
                    }))
                  }
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                >
                  <option value="SOLAR">公历</option>
                  <option value="LUNAR">农历</option>
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm text-[color:var(--muted)]">
                去世时间（YYYY-MM）
                <input
                  type="month"
                  value={formState.deathYearMonth}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, deathYearMonth: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                />
              </label>

              <label className="block text-sm text-[color:var(--muted)]">
                去世历法
                <select
                  value={formState.deathCalendar}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      deathCalendar: event.target.value as FormState["deathCalendar"],
                    }))
                  }
                  className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                >
                  <option value="">未设置</option>
                  <option value="SOLAR">公历</option>
                  <option value="LUNAR">农历</option>
                </select>
              </label>
            </div>

            <label className="block text-sm text-[color:var(--muted)]">
              地址
              <input
                value={formState.address}
                onChange={(event) => setFormState((prev) => ({ ...prev, address: event.target.value }))}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              />
            </label>

            <label className="block text-sm text-[color:var(--muted)]">
              备注
              <textarea
                value={formState.remark}
                onChange={(event) => setFormState((prev) => ({ ...prev, remark: event.target.value }))}
                rows={3}
                maxLength={500}
                placeholder="可填写人物生平、字号、别名等补充信息"
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              />
            </label>

            <label className="block text-sm text-[color:var(--muted)]">
              父系代际
              <input
                type="number"
                min={1}
                max={99}
                value={formState.paternalGeneration}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, paternalGeneration: event.target.value }))
                }
                placeholder="例如 3"
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              />
            </label>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={isPending}
                className="rounded-2xl bg-[color:var(--accent)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-70"
              >
                {isPending ? "提交中..." : editingId ? "保存更新" : "新增成员"}
              </button>
              {editingId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm"
                >
                  取消编辑
                </button>
              ) : null}
            </div>
          </form>

          {feedback ? (
            <p className="mt-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-3 text-sm text-[color:var(--muted)]">
              {feedback}
            </p>
          ) : null}
        </div>
      </div>

      {detailMember ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-3 sm:hidden">
          <div className="w-full max-w-xl rounded-3xl border border-[color:var(--border)] bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-xl font-[family-name:var(--font-serif)]">{detailMember.fullName}</h4>
                <p className="mt-1 text-sm text-[color:var(--muted)]">
                  {genderLabel(detailMember.gender)} · {aliveStatusLabel(detailMember.aliveStatus)} · {detailMember.paternalGeneration ?? "未定"} 代
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailMemberId(null)}
                className="rounded-xl border border-[color:var(--border)] px-3 py-1 text-xs"
              >
                关闭
              </button>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4 text-sm text-[color:var(--muted)]">
              <p>出生：{formatYearMonthWithCalendar(detailMember.birthYearMonth, detailMember.birthCalendar)}</p>
              <p>去世：{formatYearMonthWithCalendar(detailMember.deathYearMonth, detailMember.deathCalendar)}</p>
              <p>地址：{detailMember.address ?? "未填写"}</p>
              <p>备注：{detailMember.remark ?? "-"}</p>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => fillForEdit(detailMember)}
                className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs text-[color:var(--foreground)]"
              >
                编辑成员
              </button>
              <button
                type="button"
                onClick={() => handleDelete(detailMember)}
                className="rounded-xl border border-red-200 px-3 py-2 text-xs text-red-600"
              >
                删除成员
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
