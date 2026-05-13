"use client";

import Image from "next/image";
import { ChangeEvent, FormEvent, useEffect, useMemo, useState, useTransition } from "react";

type MemberImageItem = {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  createdAt: string | Date;
};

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
  images: MemberImageItem[];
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

function formatDateTime(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;

  if (Number.isNaN(date.getTime())) {
    return "未知时间";
  }

  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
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

function materialFileUrl(materialId: string) {
  return `/api/materials/${materialId}/file`;
}

const MAX_UPLOAD_SIZE_BYTES = 20 * 1024 * 1024;

export function MemberManagement({ initialMembers }: Props) {
  const [members, setMembers] = useState(initialMembers);
  const [keyword, setKeyword] = useState("");
  const [formState, setFormState] = useState<FormState>(emptyFormState);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailMemberId, setDetailMemberId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedImageFiles, setSelectedImageFiles] = useState<File[]>([]);
  const [activeImage, setActiveImage] = useState<{ memberName: string; image: MemberImageItem } | null>(null);
  const [isPending, startTransition] = useTransition();
  const editingMember = useMemo(() => {
    if (!editingId) {
      return null;
    }

    return members.find((member) => member.id === editingId) ?? null;
  }, [editingId, members]);

  const selectedImagePreviews = useMemo(() => {
    return selectedImageFiles.map((file) => ({
      name: file.name,
      size: file.size,
      lastModified: file.lastModified,
      url: URL.createObjectURL(file),
    }));
  }, [selectedImageFiles]);

  useEffect(() => {
    return () => {
      for (const preview of selectedImagePreviews) {
        URL.revokeObjectURL(preview.url);
      }
    };
  }, [selectedImagePreviews]);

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
    setSelectedImageFiles([]);

    const fileInput = document.getElementById("member-image-upload-input") as HTMLInputElement | null;
    if (fileInput) {
      fileInput.value = "";
    }
  }

  function fillForEdit(member: MemberItem) {
    setEditingId(member.id);
    setFormState(mapMemberToFormState(member));
    setDetailMemberId(null);
    setFeedback(`正在编辑：${member.fullName}`);
  }

  function onImageFilesChange(event: ChangeEvent<HTMLInputElement>) {
    const pickedFiles = Array.from(event.target.files ?? []);

    if (pickedFiles.length === 0) {
      return;
    }

    const validFiles: File[] = [];
    const oversizeNames: string[] = [];

    for (const file of pickedFiles) {
      if (file.size > MAX_UPLOAD_SIZE_BYTES) {
        oversizeNames.push(file.name);
        continue;
      }

      validFiles.push(file);
    }

    setSelectedImageFiles((prev) => {
      const merged = [...prev];

      for (const file of validFiles) {
        const exists = merged.some(
          (current) =>
            current.name === file.name &&
            current.size === file.size &&
            current.lastModified === file.lastModified
        );

        if (!exists) {
          merged.push(file);
        }
      }

      return merged;
    });

    if (oversizeNames.length > 0) {
      setFeedback(`以下图片超过 20MB，已跳过：${oversizeNames.join("、")}`);
    }

    event.target.value = "";
  }

  async function uploadAndBindMemberImages(memberId: string, files: File[]) {
    const uploadedImages: MemberImageItem[] = [];
    const failedNames: string[] = [];

    for (const file of files) {
      const uploadData = new FormData();
      uploadData.append("file", file);

      const uploadResponse = await fetch("/api/materials/upload", {
        method: "POST",
        body: uploadData,
      });

      const uploadPayload = (await uploadResponse.json().catch(() => null)) as
        | {
            item?: MemberImageItem;
            message?: string;
          }
        | null;

      if (!uploadResponse.ok || !uploadPayload?.item) {
        failedNames.push(file.name);
        continue;
      }

      const bindResponse = await fetch(`/api/materials/${uploadPayload.item.id}/bind-member`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          memberId,
          note: "成员信息图片",
        }),
      });

      if (!bindResponse.ok) {
        await fetch(`/api/materials/${uploadPayload.item.id}`, {
          method: "DELETE",
        }).catch(() => null);
        failedNames.push(file.name);
        continue;
      }

      uploadedImages.push(uploadPayload.item);
    }

    if (uploadedImages.length > 0) {
      setMembers((prev) =>
        prev.map((member) =>
          member.id === memberId
            ? {
                ...member,
                images: [...uploadedImages, ...member.images],
              }
            : member
        )
      );
    }

    return {
      uploadedCount: uploadedImages.length,
      failedNames,
    };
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

      const targetMemberId = editingId ?? data.item.id;

      if (editingId) {
        setMembers((prev) =>
          prev.map((member) =>
            member.id === editingId
              ? {
                  ...data.item!,
                  images: member.images,
                }
              : member
          )
        );
      } else {
        setMembers((prev) => [{ ...data.item!, images: [] }, ...prev]);
      }

      let nextFeedback = editingId ? "成员信息已更新。" : "成员已新增。";

      if (selectedImageFiles.length > 0) {
        const result = await uploadAndBindMemberImages(targetMemberId, selectedImageFiles);

        if (result.uploadedCount > 0) {
          nextFeedback += ` 已上传 ${result.uploadedCount} 张图片。`;
        }

        if (result.failedNames.length > 0) {
          nextFeedback += ` ${result.failedNames.length} 张上传失败：${result.failedNames.join("、")}`;
        }
      }

      setFeedback(nextFeedback);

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
        setActiveImage(null);
      }

      setFeedback("成员已删除。若存在关联关系或资料绑定，已一并清理。");
    });
  }

  function handleDeleteImage(image: MemberImageItem, memberId: string, memberName: string) {
    const confirmed = window.confirm(`确认解绑图片 ${image.fileName} 吗？\n原图片文件会保留。`);

    if (!confirmed) {
      return;
    }

    setFeedback(null);

    startTransition(async () => {
      const response = await fetch(`/api/materials/${image.id}/unbind-member`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ memberId }),
      });

      const payload = (await response.json().catch(() => null)) as { message?: string } | null;

      if (!response.ok) {
        setFeedback(payload?.message ?? "解绑图片失败，请稍后重试。");
        return;
      }

      setMembers((prev) =>
        prev.map((member) => ({
          ...member,
          images: member.images.filter((item) => item.id !== image.id),
        }))
      );

      if (activeImage?.image.id === image.id) {
        setActiveImage(null);
      }

      setFeedback(`已解绑 ${memberName} 的图片：${image.fileName}`);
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
                            onClick={() => setDetailMemberId(member.id)}
                            className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs text-[color:var(--foreground)]"
                          >
                            详情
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

              {selectedImageFiles.length > 0 ? (
                <>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <p className="text-xs text-[color:var(--muted)]">已选择 {selectedImageFiles.length} 张图片，将在保存成员后自动上传并绑定。</p>
                    <button
                      type="button"
                      onClick={() => setSelectedImageFiles([])}
                      className="rounded-lg border border-[color:var(--border)] px-2 py-1 text-[11px] text-[color:var(--muted)]"
                    >
                      清空待上传
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {selectedImagePreviews.map((preview) => (
                      <div
                        key={`${preview.name}-${preview.size}-${preview.lastModified}`}
                        className="overflow-hidden rounded-xl border border-[color:var(--border)] bg-white"
                      >
                        <div className="relative aspect-square w-full bg-[color:var(--surface)]">
                          <Image
                            src={preview.url}
                            alt={preview.name}
                            fill
                            unoptimized
                            className="object-cover"
                          />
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

              {editingMember ? (
                <div className="mt-3 rounded-xl border border-[color:var(--border)] bg-white p-3">
                  <p className="text-xs text-[color:var(--muted)]">当前成员已绑定 {editingMember.images.length} 张图片</p>
                  {editingMember.images.length === 0 ? (
                    <p className="mt-2 text-xs text-[color:var(--muted)]">暂无已绑定图片。</p>
                  ) : (
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {editingMember.images.map((image) => (
                        <div
                          key={image.id}
                          className="overflow-hidden rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)]"
                        >
                          <button
                            type="button"
                            onClick={() => setActiveImage({ memberName: editingMember.fullName, image })}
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
                            <button
                              type="button"
                              onClick={() => handleDeleteImage(image, editingMember.id, editingMember.fullName)}
                              className="rounded-md border border-red-200 px-2 py-0.5 text-[10px] text-red-600"
                            >
                              解绑
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>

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
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-3 sm:items-center">
          <div className="w-full max-w-2xl rounded-3xl border border-[color:var(--border)] bg-white p-5 sm:max-h-[88vh] sm:overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-xl font-[family-name:var(--font-serif)]">{detailMember.fullName}</h4>
                <p className="mt-1 text-sm text-[color:var(--muted)]">
                  {genderLabel(detailMember.gender)} · {aliveStatusLabel(detailMember.aliveStatus)} · {detailMember.paternalGeneration ?? "未定"} 代
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailMemberId(null);
                  setActiveImage(null);
                }}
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

            <div className="mt-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4">
              <p className="text-xs tracking-[0.2em] text-[color:var(--muted)]">图片资料</p>
              {detailMember.images.length === 0 ? (
                <p className="mt-2 text-sm text-[color:var(--muted)]">暂无图片资料。</p>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {detailMember.images.map((image) => (
                    <div
                      key={image.id}
                      className="overflow-hidden rounded-xl border border-[color:var(--border)] bg-white"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveImage({ memberName: detailMember.fullName, image })}
                        className="group block w-full text-left"
                      >
                        <div className="relative aspect-square w-full bg-[color:var(--surface)]">
                          <Image
                            src={materialFileUrl(image.id)}
                            alt={image.fileName}
                            fill
                            unoptimized
                            className="object-cover transition duration-200 group-hover:scale-105"
                          />
                        </div>
                      </button>
                      <div className="flex items-center justify-between gap-2 px-2 py-2">
                        <p className="truncate text-xs text-[color:var(--muted)]">{image.fileName}</p>
                        <button
                          type="button"
                          onClick={() => handleDeleteImage(image, detailMember.id, detailMember.fullName)}
                          className="rounded-md border border-red-200 px-2 py-0.5 text-[10px] text-red-600"
                        >
                          解绑
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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

      {activeImage ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-4xl rounded-3xl border border-[color:var(--border)] bg-white p-4 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-lg font-semibold text-[color:var(--foreground)]">{activeImage.image.fileName}</h4>
                <p className="mt-1 text-xs text-[color:var(--muted)]">
                  {activeImage.memberName} · {formatDateTime(activeImage.image.createdAt)} · {formatFileSize(activeImage.image.fileSize)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveImage(null)}
                className="rounded-xl border border-[color:var(--border)] px-3 py-1 text-xs"
              >
                关闭
              </button>
            </div>

            <div className="relative mt-4 h-[55vh] w-full overflow-hidden rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)]">
              <Image
                src={materialFileUrl(activeImage.image.id)}
                alt={activeImage.image.fileName}
                fill
                unoptimized
                className="object-contain"
              />
            </div>

            <div className="mt-4 flex justify-end">
              <a
                href={materialFileUrl(activeImage.image.id)}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs text-[color:var(--foreground)]"
              >
                新窗口查看原图
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
