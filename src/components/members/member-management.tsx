"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";

type MemberItem = {
  id: string;
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  birthYearMonth: string | null;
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
  address: string;
  aliveStatus: MemberItem["aliveStatus"];
  paternalGeneration: string;
};

const emptyFormState: FormState = {
  fullName: "",
  gender: "UNKNOWN",
  birthYearMonth: "",
  address: "",
  aliveStatus: "UNKNOWN",
  paternalGeneration: "",
};

function mapMemberToFormState(member: MemberItem): FormState {
  return {
    fullName: member.fullName,
    gender: member.gender,
    birthYearMonth: member.birthYearMonth ?? "",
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

export function MemberManagement({ initialMembers }: Props) {
  const [members, setMembers] = useState(initialMembers);
  const [keyword, setKeyword] = useState("");
  const [formState, setFormState] = useState<FormState>(emptyFormState);
  const [editingId, setEditingId] = useState<string | null>(null);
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
    setFeedback(`正在编辑：${member.fullName}`);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const payload = {
        fullName: formState.fullName,
        gender: formState.gender,
        birthYearMonth: formState.birthYearMonth,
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
      } | null;

      if (!response.ok || !data?.item) {
        setFeedback(data?.message ?? "提交失败，请检查输入后重试。");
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
      const response = await fetch(`/api/members/${member.id}`, {
        method: "DELETE",
      });

      const data = (await response.json().catch(() => null)) as { message?: string } | null;

      if (!response.ok) {
        setFeedback(data?.message ?? "删除失败，该成员可能存在关联数据。");
        return;
      }

      setMembers((prev) => prev.filter((item) => item.id !== member.id));

      if (editingId === member.id) {
        resetForm();
      }

      setFeedback("成员已删除。");
    });
  }

  return (
    <section className="rounded-[32px] border border-[color:var(--border)] bg-[color:var(--surface)] p-6 shadow-[0_18px_70px_rgba(92,47,18,0.05)]">
      <div className="flex flex-col gap-3 border-b border-[color:var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">成员管理</p>
          <h3 className="mt-2 font-[family-name:var(--font-serif)] text-3xl">成员新增、编辑与删除</h3>
          <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
            当前阶段已接入 M2 核心链路：成员新增、编辑、删除，并保留删除关联保护。
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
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

          <div className="overflow-hidden rounded-[28px] border border-[color:var(--border)] bg-white">
            <table className="min-w-full divide-y divide-[color:var(--border)] text-left text-sm">
              <thead className="bg-[color:var(--surface)] text-[color:var(--muted)]">
                <tr>
                  <th className="px-4 py-3 font-medium">姓名</th>
                  <th className="px-4 py-3 font-medium">性别</th>
                  <th className="px-4 py-3 font-medium">出生年月</th>
                  <th className="px-4 py-3 font-medium">父系代际</th>
                  <th className="px-4 py-3 font-medium">状态</th>
                  <th className="px-4 py-3 font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--border)]">
                {visibleMembers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-[color:var(--muted)]">
                      没有匹配成员。
                    </td>
                  </tr>
                ) : (
                  visibleMembers.map((member) => (
                    <tr key={member.id} className="transition hover:bg-[color:var(--surface)]/70">
                      <td className="px-4 py-3 font-medium">{member.fullName}</td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">{genderLabel(member.gender)}</td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">{member.birthYearMonth ?? "未填写"}</td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">{member.paternalGeneration ?? "未填写"}</td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">{aliveStatusLabel(member.aliveStatus)}</td>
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

            <div className="grid grid-cols-2 gap-3">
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

            <label className="block text-sm text-[color:var(--muted)]">
              出生年月（YYYY-MM）
              <input
                value={formState.birthYearMonth}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, birthYearMonth: event.target.value }))
                }
                placeholder="例如 1988-06"
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              />
            </label>

            <label className="block text-sm text-[color:var(--muted)]">
              地址
              <input
                value={formState.address}
                onChange={(event) => setFormState((prev) => ({ ...prev, address: event.target.value }))}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              />
            </label>

            <label className="block text-sm text-[color:var(--muted)]">
              父系代际
              <input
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
    </section>
  );
}
