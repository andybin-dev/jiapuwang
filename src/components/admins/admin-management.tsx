"use client";

import { FormEvent, useState, useTransition } from "react";

import { useBodyScrollLock } from "@/hooks/use-body-scroll-lock";

type AdminRole = "SUPER_ADMIN" | "ADMIN" | "EDITOR" | "VIEWER";

type AdminItem = {
  id: string;
  username: string;
  displayName: string | null;
  role: AdminRole;
  createdAt: string;
  updatedAt: string;
};

type Props = {
  initialAdmins: AdminItem[];
  currentAdminId: string;
};

function roleLabel(role: AdminRole) {
  const map: Record<AdminRole, string> = {
    SUPER_ADMIN: "超级管理员",
    ADMIN: "管理员",
    EDITOR: "编辑者",
    VIEWER: "观察者",
  };
  return map[role];
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "未知";
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminManagement({ initialAdmins, currentAdminId }: Props) {
  const [admins, setAdmins] = useState(initialAdmins);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Create form
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    username: "",
    password: "",
    displayName: "",
    role: "VIEWER" as AdminRole,
  });

  // Edit form
  const [editOpen, setEditOpen] = useState(false);

  useBodyScrollLock(createOpen || editOpen);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    displayName: "",
    role: "VIEWER" as AdminRole,
    newPassword: "",
  });

  function resetCreateForm() {
    setCreateForm({ username: "", password: "", displayName: "", role: "VIEWER" });
    setCreateOpen(false);
    setFeedback(null);
  }

  function resetEditForm() {
    setEditForm({ displayName: "", role: "VIEWER", newPassword: "" });
    setEditingId(null);
    setEditOpen(false);
    setFeedback(null);
  }

  function openEditDialog(admin: AdminItem) {
    setEditingId(admin.id);
    setEditForm({
      displayName: admin.displayName ?? "",
      role: admin.role,
      newPassword: "",
    });
    setEditOpen(true);
    setFeedback(null);
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await fetch("/api/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });

      const data = await res.json();

      if (!res.ok) {
        setFeedback(data.message ?? "创建失败");
        return;
      }

      setAdmins((prev) => [...prev, data.item]);
      setFeedback(`管理员 ${data.item.username} 已创建`);
      resetCreateForm();
    });
  }

  function handleEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingId) return;

    setFeedback(null);

    startTransition(async () => {
      const body: Record<string, unknown> = {
        displayName: editForm.displayName || null,
        role: editForm.role,
      };
      if (editForm.newPassword) {
        body.newPassword = editForm.newPassword;
      }

      const res = await fetch(`/api/admins/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        setFeedback(data.message ?? "更新失败");
        return;
      }

      setAdmins((prev) => prev.map((a) => (a.id === editingId ? data.item : a)));
      setFeedback(`管理员 ${data.item.username} 已更新`);
      resetEditForm();
    });
  }

  function handleDelete(admin: AdminItem) {
    if (admin.id === currentAdminId) {
      setFeedback("不能删除自己的账号");
      return;
    }

    const confirmed = window.confirm(`确认删除管理员 ${admin.username} 吗？此操作不可撤销。`);

    if (!confirmed) return;

    setFeedback(null);

    startTransition(async () => {
      const res = await fetch(`/api/admins/${admin.id}`, { method: "DELETE" });
      const data = await res.json();

      if (!res.ok) {
        setFeedback(data.message ?? "删除失败");
        return;
      }

      setAdmins((prev) => prev.filter((a) => a.id !== admin.id));
      setFeedback(`管理员 ${admin.username} 已删除`);
    });
  }

  return (
    <section className="rounded-[24px] border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-[0_18px_70px_rgba(92,47,18,0.05)] sm:rounded-[28px] sm:p-5 lg:rounded-[32px] lg:p-6">
      <div className="flex flex-col gap-3 border-b border-[color:var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">权限管理</p>
          <h3 className="mt-2 font-[family-name:var(--font-serif)] text-3xl">管理员账号管理</h3>
          <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
            管理可访问系统的账号及其角色权限。仅超级管理员可操作。
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetCreateForm();
            setCreateOpen(true);
          }}
          className="rounded-2xl bg-[color:var(--accent)] px-4 py-3 text-sm font-semibold text-white"
        >
          新增管理员
        </button>
      </div>

      <div className="mt-6 space-y-6">
        <div className="table-scroll rounded-[28px] border border-[color:var(--border)] bg-white">
          <table className="divide-y divide-[color:var(--border)] text-left text-sm">
            <thead className="bg-[color:var(--surface)] text-[color:var(--muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">账号</th>
                <th className="px-4 py-3 font-medium">显示名称</th>
                <th className="px-4 py-3 font-medium">角色</th>
                <th className="px-4 py-3 font-medium">创建时间</th>
                <th className="px-4 py-3 font-medium">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--border)]">
              {admins.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-[color:var(--muted)]">
                    暂无管理员。
                  </td>
                </tr>
              ) : (
                admins.map((admin) => (
                  <tr key={admin.id} className="transition hover:bg-[color:var(--surface)]/70">
                    <td className="px-4 py-3 font-medium">
                      {admin.username}
                      {admin.id === currentAdminId ? (
                        <span className="ml-2 rounded-full bg-[color:var(--accent)]/10 px-2 py-0.5 text-xs text-[color:var(--accent)]">
                          当前
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-[color:var(--muted)]">{admin.displayName ?? "-"}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[color:var(--surface)] px-2.5 py-1 text-xs font-medium">
                        {roleLabel(admin.role)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[color:var(--muted)]">{formatDateTime(admin.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEditDialog(admin)}
                          className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs text-[color:var(--foreground)]"
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(admin)}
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

        {feedback ? (
          <p className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-3 text-sm text-[color:var(--muted)]">
            {feedback}
          </p>
        ) : null}
      </div>

      {/* Create Modal */}
      {createOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3">
          <div className="w-full max-w-md rounded-3xl border border-[color:var(--border)] bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h4 className="font-[family-name:var(--font-serif)] text-xl">新增管理员</h4>

            <form onSubmit={handleCreate} className="mt-6 space-y-4">
              <div>
                <label className="text-sm text-[color:var(--muted)]" htmlFor="create-username">
                  账号
                </label>
                <input
                  id="create-username"
                  type="text"
                  required
                  value={createForm.username}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, username: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                  placeholder="登录账号名"
                />
              </div>

              <div>
                <label className="text-sm text-[color:var(--muted)]" htmlFor="create-password">
                  密码
                </label>
                <input
                  id="create-password"
                  type="password"
                  required
                  minLength={6}
                  value={createForm.password}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, password: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                  placeholder="至少6位"
                />
              </div>

              <div>
                <label className="text-sm text-[color:var(--muted)]" htmlFor="create-display-name">
                  显示名称
                </label>
                <input
                  id="create-display-name"
                  type="text"
                  value={createForm.displayName}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, displayName: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                  placeholder="可选"
                />
              </div>

              <div>
                <label className="text-sm text-[color:var(--muted)]" htmlFor="create-role">
                  角色
                </label>
                <select
                  id="create-role"
                  value={createForm.role}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, role: e.target.value as AdminRole }))}
                  className="mt-1 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                >
                  <option value="SUPER_ADMIN">超级管理员</option>
                  <option value="ADMIN">管理员</option>
                  <option value="EDITOR">编辑者</option>
                  <option value="VIEWER">观察者</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex-1 rounded-2xl bg-[color:var(--accent)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {isPending ? "创建中..." : "创建"}
                </button>
                <button
                  type="button"
                  onClick={resetCreateForm}
                  className="flex-1 rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm text-[color:var(--muted)]"
                >
                  取消
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Edit Modal */}
      {editOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3">
          <div className="w-full max-w-md rounded-3xl border border-[color:var(--border)] bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h4 className="font-[family-name:var(--font-serif)] text-xl">编辑管理员</h4>

            <form onSubmit={handleEdit} className="mt-6 space-y-4">
              <div>
                <label className="text-sm text-[color:var(--muted)]" htmlFor="edit-display-name">
                  显示名称
                </label>
                <input
                  id="edit-display-name"
                  type="text"
                  value={editForm.displayName}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, displayName: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                  placeholder="可选"
                />
              </div>

              <div>
                <label className="text-sm text-[color:var(--muted)]" htmlFor="edit-role">
                  角色
                </label>
                <select
                  id="edit-role"
                  value={editForm.role}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, role: e.target.value as AdminRole }))}
                  className="mt-1 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                >
                  <option value="SUPER_ADMIN">超级管理员</option>
                  <option value="ADMIN">管理员</option>
                  <option value="EDITOR">编辑者</option>
                  <option value="VIEWER">观察者</option>
                </select>
              </div>

              <div>
                <label className="text-sm text-[color:var(--muted)]" htmlFor="edit-new-password">
                  新密码（留空则不修改）
                </label>
                <input
                  id="edit-new-password"
                  type="password"
                  minLength={6}
                  value={editForm.newPassword}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                  placeholder="至少6位，留空不变"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex-1 rounded-2xl bg-[color:var(--accent)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {isPending ? "保存中..." : "保存"}
                </button>
                <button
                  type="button"
                  onClick={resetEditForm}
                  className="flex-1 rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm text-[color:var(--muted)]"
                >
                  取消
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
