"use client";

import { FormEvent } from "react";

import { useBodyScrollLock } from "@/hooks/use-body-scroll-lock";

export type ChildFormState = {
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  birthYearMonth: string;
  birthOrder: string;
  relationType: "FATHER_OF" | "MOTHER_OF";
};

export type SpouseFormState = {
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  birthYearMonth: string;
};

type AddChildDialogProps = {
  open: boolean;
  form: ChildFormState;
  saving: boolean;
  onClose: () => void;
  onChange: (next: ChildFormState) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

type AddSpouseDialogProps = {
  open: boolean;
  form: SpouseFormState;
  saving: boolean;
  onClose: () => void;
  onChange: (next: SpouseFormState) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export function AddChildDialog({ open, form, saving, onClose, onChange, onSubmit }: AddChildDialogProps) {
  useBodyScrollLock(open);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-3 sm:items-center">
      <div className="w-full max-w-lg rounded-3xl border border-[color:var(--border)] bg-white p-5 max-h-[calc(100vh-1.5rem)] overflow-y-auto sm:max-h-[85vh]">
        <h4 className="font-[family-name:var(--font-serif)] text-2xl">添加子女</h4>
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <label className="block text-sm text-[color:var(--muted)]">
            子女姓名
            <input
              required
              value={form.fullName}
              onChange={(event) => onChange({ ...form, fullName: event.target.value })}
              className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-[color:var(--muted)]">
              子女性别
              <select
                value={form.gender}
                onChange={(event) => onChange({ ...form, gender: event.target.value as ChildFormState["gender"] })}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
              >
                <option value="UNKNOWN">未知</option>
                <option value="MALE">男</option>
                <option value="FEMALE">女</option>
              </select>
            </label>

            <label className="block text-sm text-[color:var(--muted)]">
              关系类型
              <select
                value={form.relationType}
                onChange={(event) =>
                  onChange({
                    ...form,
                    relationType: event.target.value as ChildFormState["relationType"],
                  })
                }
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
              >
                <option value="FATHER_OF">父子关系</option>
                <option value="MOTHER_OF">母子关系</option>
              </select>
            </label>
          </div>

          <label className="block text-sm text-[color:var(--muted)]">
            出生日期（可选）
            <input
              type="text"
              placeholder="如 1992-01-10"
              value={form.birthYearMonth}
              onChange={(event) => onChange({ ...form, birthYearMonth: event.target.value })}
              className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
            />
          </label>

          <label className="block text-sm text-[color:var(--muted)]">
            兄弟姐妹排行（可选）
            <input
              type="number"
              min={1}
              max={99}
              value={form.birthOrder}
              onChange={(event) => onChange({ ...form, birthOrder: event.target.value })}
              placeholder="例如 1 表示老大"
              className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
            />
          </label>

          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-[color:var(--border)] px-4 py-2 text-sm">
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[color:var(--accent)] px-4 py-2 text-sm text-white disabled:opacity-60"
            >
              {saving ? "提交中..." : "新增子女"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddSpouseDialog({ open, form, saving, onClose, onChange, onSubmit }: AddSpouseDialogProps) {
  useBodyScrollLock(open);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-3 sm:items-center">
      <div className="w-full max-w-lg rounded-3xl border border-[color:var(--border)] bg-white p-5 max-h-[calc(100vh-1.5rem)] overflow-y-auto sm:max-h-[85vh]">
        <h4 className="font-[family-name:var(--font-serif)] text-2xl">添加配偶</h4>
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <label className="block text-sm text-[color:var(--muted)]">
            配偶姓名
            <input
              required
              value={form.fullName}
              onChange={(event) => onChange({ ...form, fullName: event.target.value })}
              className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-[color:var(--muted)]">
              配偶性别
              <select
                value={form.gender}
                onChange={(event) => onChange({ ...form, gender: event.target.value as SpouseFormState["gender"] })}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
              >
                <option value="UNKNOWN">未知</option>
                <option value="MALE">男</option>
                <option value="FEMALE">女</option>
              </select>
            </label>

            <label className="block text-sm text-[color:var(--muted)]">
              出生日期（可选）
              <input
                type="text"
                placeholder="如 1992-01-10"
                value={form.birthYearMonth}
                onChange={(event) => onChange({ ...form, birthYearMonth: event.target.value })}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-[color:var(--border)] px-4 py-2 text-sm">
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[color:var(--accent-strong)] px-4 py-2 text-sm text-white disabled:opacity-60"
            >
              {saving ? "提交中..." : "新增配偶"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
