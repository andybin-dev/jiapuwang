"use client";

import Image from "next/image";
import { ChangeEvent, FormEvent } from "react";

import { useBodyScrollLock } from "@/hooks/use-body-scroll-lock";

export type MemberFormState = {
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  birthYearMonth: string;
  birthCalendar: "SOLAR" | "LUNAR";
  deathYearMonth: string;
  deathCalendar: "" | "SOLAR" | "LUNAR";
  remark: string;
  address: string;
  aliveStatus: "ALIVE" | "DECEASED" | "UNKNOWN";
  paternalGeneration: string;
  birthOrder: string;
};

export type ExistingImageItem = {
  id: string;
  fileName: string;
  fileSize: number;
  createdAt: string | Date;
};

export type SelectedImagePreview = {
  name: string;
  size: number;
  lastModified: number;
  url: string;
};

type Props = {
  open: boolean;
  editing: boolean;
  formState: MemberFormState;
  isPending: boolean;
  selectedImageFilesCount: number;
  selectedImagePreviews: SelectedImagePreview[];
  existingImages?: ExistingImageItem[];
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  onFormStateChange: (next: MemberFormState) => void;
  onImageFilesChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onClearSelectedImages: () => void;
  onExistingImageClick?: (image: ExistingImageItem) => void;
  onExistingImageAction?: (image: ExistingImageItem) => void;
};

function materialFileUrl(materialId: string) {
  return `/api/materials/${materialId}/file`;
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MemberFormModal({
  open,
  editing,
  formState,
  isPending,
  selectedImageFilesCount,
  selectedImagePreviews,
  existingImages,
  onSubmit,
  onClose,
  onFormStateChange,
  onImageFilesChange,
  onClearSelectedImages,
  onExistingImageClick,
  onExistingImageAction,
}: Props) {
  useBodyScrollLock(open);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-3 sm:items-center">
      <div className="w-full max-w-2xl rounded-3xl border border-[color:var(--border)] bg-white p-5 max-h-[calc(100vh-1.5rem)] overflow-y-auto sm:max-h-[88vh]">
        <p className="text-xs tracking-[0.2em] text-[color:var(--muted)]">{editing ? "编辑成员" : "新增成员"}</p>
        <h4 className="mt-2 font-[family-name:var(--font-serif)] text-2xl">{editing ? "更新成员资料" : "录入新成员"}</h4>

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <label className="block text-sm text-[color:var(--muted)]">
            姓名
            <input
              required
              value={formState.fullName}
              onChange={(event) => onFormStateChange({ ...formState, fullName: event.target.value })}
              className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-[color:var(--muted)]">
              性别
              <select
                value={formState.gender}
                onChange={(event) => onFormStateChange({ ...formState, gender: event.target.value as MemberFormState["gender"] })}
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
                  onFormStateChange({
                    ...formState,
                    aliveStatus: event.target.value as MemberFormState["aliveStatus"],
                  })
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
              出生时间（YYYY-MM-DD）
              <input
                type="text"
                placeholder="如 1992-01-10"
                value={formState.birthYearMonth}
                onChange={(event) => onFormStateChange({ ...formState, birthYearMonth: event.target.value })}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              />
            </label>

            <label className="block text-sm text-[color:var(--muted)]">
              出生历法
              <select
                value={formState.birthCalendar}
                onChange={(event) => onFormStateChange({ ...formState, birthCalendar: event.target.value as MemberFormState["birthCalendar"] })}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-3 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              >
                <option value="SOLAR">公历</option>
                <option value="LUNAR">农历</option>
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-[color:var(--muted)]">
              去世时间（YYYY-MM-DD）
              <input
                type="text"
                placeholder="如 2020-05-20"
                value={formState.deathYearMonth}
                onChange={(event) => onFormStateChange({ ...formState, deathYearMonth: event.target.value })}
                className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
              />
            </label>

            <label className="block text-sm text-[color:var(--muted)]">
              去世历法
              <select
                value={formState.deathCalendar}
                onChange={(event) => onFormStateChange({ ...formState, deathCalendar: event.target.value as MemberFormState["deathCalendar"] })}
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
              onChange={(event) => onFormStateChange({ ...formState, address: event.target.value })}
              className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
            />
          </label>

          <label className="block text-sm text-[color:var(--muted)]">
            备注
            <textarea
              value={formState.remark}
              onChange={(event) => onFormStateChange({ ...formState, remark: event.target.value })}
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
              onChange={(event) => onFormStateChange({ ...formState, paternalGeneration: event.target.value })}
              placeholder="例如 3"
              className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
            />
          </label>

          <label className="block text-sm text-[color:var(--muted)]">
            兄弟姐妹排行
            <input
              type="number"
              min={1}
              max={99}
              value={formState.birthOrder}
              onChange={(event) => onFormStateChange({ ...formState, birthOrder: event.target.value })}
              placeholder="例如 1 表示老大"
              className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
            />
          </label>

          <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4">
            <p className="text-sm text-[color:var(--muted)]">成员图片（支持多张）</p>
            <input
              id="member-image-upload-input"
              type="file"
              accept="image/*"
              multiple
              onChange={onImageFilesChange}
              className="mt-2 block w-full rounded-2xl border border-[color:var(--border)] bg-white px-3 py-3 text-sm"
            />

            {selectedImageFilesCount > 0 ? (
              <>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-xs text-[color:var(--muted)]">已选择 {selectedImageFilesCount} 张图片，将在保存成员后自动上传并绑定。</p>
                  <button
                    type="button"
                    onClick={onClearSelectedImages}
                    className="rounded-lg border border-[color:var(--border)] px-2 py-1 text-[11px] text-[color:var(--muted)]"
                  >
                    清空待上传
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {selectedImagePreviews.map((preview) => (
                    <div key={`${preview.name}-${preview.size}-${preview.lastModified}`} className="overflow-hidden rounded-xl border border-[color:var(--border)] bg-white">
                      <div className="relative aspect-square w-full bg-[color:var(--surface)]">
                        <Image src={preview.url} alt={preview.name} fill unoptimized className="object-cover" />
                      </div>
                      <div className="px-2 py-2">
                        <p className="truncate text-xs text-[color:var(--foreground)]">{preview.name}</p>
                        <p className="mt-1 text-[11px] text-[color:var(--muted)]">{formatFileSize(preview.size)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs text-[color:var(--muted)]">支持 JPG、PNG、WEBP 等常见图片格式。</p>
            )}

            {existingImages ? (
              <div className="mt-3 rounded-xl border border-[color:var(--border)] bg-white p-3">
                <p className="text-xs text-[color:var(--muted)]">当前成员已绑定 {existingImages.length} 张图片</p>
                {existingImages.length === 0 ? (
                  <p className="mt-2 text-xs text-[color:var(--muted)]">暂无已绑定图片。</p>
                ) : (
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {existingImages.map((image) => (
                      <div key={image.id} className="overflow-hidden rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)]">
                        <button
                          type="button"
                          onClick={() => onExistingImageClick?.(image)}
                          className="group block w-full text-left"
                        >
                          <div className="relative aspect-square w-full">
                            <Image
                              src={materialFileUrl(image.id)}
                              alt={image.fileName}
                              fill
                              unoptimized
                              className="object-cover transition duration-200 group-hover:scale-105"
                            />
                          </div>
                        </button>
                        <div className="flex items-center justify-between gap-2 px-2 py-1">
                          <p className="truncate text-[11px] text-[color:var(--muted)]">{image.fileName}</p>
                          {onExistingImageAction ? (
                            <button
                              type="button"
                              onClick={() => onExistingImageAction(image)}
                              className="rounded-md border border-red-200 px-2 py-0.5 text-[10px] text-red-600"
                            >
                              解绑
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-[color:var(--border)] px-4 py-2 text-sm">
              取消
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-xl bg-[color:var(--accent)] px-4 py-2 text-sm text-white disabled:opacity-60"
            >
              {isPending ? "提交中..." : editing ? "保存更新" : "新增成员"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
