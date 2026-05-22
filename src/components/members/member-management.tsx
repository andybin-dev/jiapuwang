"use client";

import Image from "next/image";
import { FormEvent, useMemo, useState, useTransition } from "react";
import { AddChildDialog, AddSpouseDialog, ChildFormState, SpouseFormState } from "@/components/members/relation-dialogs";
import { MemberDetailImage, MemberDetailModal } from "@/components/members/member-detail-modal";
import { MemberFormModal } from "@/components/members/member-form-modal";
import { useMemberDeleteAction } from "@/hooks/use-member-delete-action";
import { useMemberImageWorkflow } from "@/hooks/use-member-image-workflow";
import { useMemberRelationActions } from "@/hooks/use-member-relation-actions";
import { useMemberUpsertAction } from "@/hooks/use-member-upsert-action";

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
  birthOrder: number | null;
  images: MemberImageItem[];
};

type AdminRole = "SUPER_ADMIN" | "ADMIN" | "EDITOR" | "VIEWER";

type Props = {
  initialMembers: MemberItem[];
  role: AdminRole;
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
  birthOrder: string;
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
  birthOrder: "",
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
    birthOrder: member.birthOrder == null ? "" : String(member.birthOrder),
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

export function MemberManagement({ initialMembers, role }: Props) {
  const [members, setMembers] = useState(initialMembers);
  const [keyword, setKeyword] = useState("");
  const [formState, setFormState] = useState<FormState>(emptyFormState);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailMemberId, setDetailMemberId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState<{ memberName: string; image: MemberDetailImage } | null>(null);
  const [addChildOpen, setAddChildOpen] = useState(false);
  const [childForm, setChildForm] = useState<ChildFormState>({
    fullName: "",
    gender: "UNKNOWN",
    birthYearMonth: "",
    birthOrder: "",
    relationType: "FATHER_OF",
  });
  const [savingChild, setSavingChild] = useState(false);
  const [addSpouseOpen, setAddSpouseOpen] = useState(false);
  const [spouseForm, setSpouseForm] = useState<SpouseFormState>({
    fullName: "",
    gender: "UNKNOWN",
    birthYearMonth: "",
  });
  const [savingSpouse, setSavingSpouse] = useState(false);
  const [isPending, startTransition] = useTransition();
  const {
    selectedImageFiles,
    selectedImagePreviews,
    clearSelectedImages,
    handleImageFilesChange,
    uploadAndBindMemberImages,
    unbindMemberImage,
  } = useMemberImageWorkflow();
  const { deleteMember } = useMemberDeleteAction();
  const { createRelatedMember } = useMemberRelationActions();
  const { upsertMember } = useMemberUpsertAction();
  const canWriteMember = role === "SUPER_ADMIN" || role === "ADMIN" || role === "EDITOR";
  const canDeleteMember = role === "SUPER_ADMIN" || role === "ADMIN";
  const editingMember = useMemo(() => {
    if (!editingId) {
      return null;
    }

    return members.find((member) => member.id === editingId) ?? null;
  }, [editingId, members]);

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
    clearSelectedImages();
    setFormModalOpen(false);

    const fileInput = document.getElementById("member-image-upload-input") as HTMLInputElement | null;
    if (fileInput) {
      fileInput.value = "";
    }
  }

  function fillForEdit(member: MemberItem) {
    setEditingId(member.id);
    setFormState(mapMemberToFormState(member));
    setDetailMemberId(null);
    setFormModalOpen(true);
    setFeedback(`正在编辑：${member.fullName}`);
  }

  function openCreateMemberDialog() {
    setEditingId(null);
    setFormState(emptyFormState);
    clearSelectedImages();
    setFormModalOpen(true);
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
        birthOrder: formState.birthOrder,
      };

      const result = await upsertMember({
        memberId: editingId ?? undefined,
        payload,
        failedMessage: "提交失败，请检查输入后重试。",
      });

      if (!result.ok) {
        setFeedback(result.message);
        return;
      }

      const targetMemberId = editingId ?? result.item.id;

      if (editingId) {
        setMembers((prev) =>
          prev.map((member) =>
            member.id === editingId
              ? {
                  ...result.item,
                  images: member.images,
                }
              : member
          )
        );
      } else {
        setMembers((prev) => [{ ...result.item, images: [] }, ...prev]);
      }

      let nextFeedback = editingId ? "成员信息已更新。" : "成员已新增。";

      if (selectedImageFiles.length > 0) {
        const result = await uploadAndBindMemberImages(targetMemberId);

        if (result.uploadedItems.length > 0) {
          setMembers((prev) =>
            prev.map((member) =>
              member.id === targetMemberId
                ? {
                    ...member,
                    images: [...result.uploadedItems, ...member.images],
                  }
                : member
            )
          );
        }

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
      let result = await deleteMember(member.id);

      if (!result.ok && result.status === 409 && result.canForceDelete) {
        const relationCount = result.relationCount ?? 0;
        const bindingCount = result.bindingCount ?? 0;
        const forceConfirmed = window.confirm(
          `${result.message ?? "该成员存在关联数据。"}\n\n` +
            `关联关系：${relationCount} 条\n关联资料：${bindingCount} 条\n\n` +
            "是否执行强制删除？\n强制删除会清理该成员的所有关系和资料绑定记录。"
        );

        if (!forceConfirmed) {
          setFeedback("已取消强制删除。请先清理关联关系或资料后再删除。");
          return;
        }

        result = await deleteMember(member.id, true);
      }

      if (!result.ok) {
        setFeedback(result.message ?? "删除失败，请稍后重试。");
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

  function handleDeleteImage(image: MemberDetailImage, memberId: string, memberName: string) {
    const confirmed = window.confirm(`确认解绑图片 ${image.fileName} 吗？\n原图片文件会保留。`);

    if (!confirmed) {
      return;
    }

    setFeedback(null);

    startTransition(async () => {
      const result = await unbindMemberImage(memberId, image.id);

      if (!result.ok) {
        setFeedback(result.message ?? "解绑图片失败，请稍后重试。");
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

  function openAddChildDialog(member: MemberItem) {
    const defaultRelation = member.gender === "FEMALE" ? "MOTHER_OF" : "FATHER_OF";
    setChildForm({
      fullName: "",
      gender: "UNKNOWN",
      birthYearMonth: "",
      birthOrder: "",
      relationType: defaultRelation,
    });
    setAddChildOpen(true);
  }

  function openAddSpouseDialog(member: MemberItem) {
    const oppositeGender = member.gender === "MALE" ? "FEMALE" : member.gender === "FEMALE" ? "MALE" : "UNKNOWN";
    setSpouseForm({
      fullName: "",
      gender: oppositeGender,
      birthYearMonth: "",
    });
    setAddSpouseOpen(true);
  }

  async function handleSubmitAddChild(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!detailMember) {
      return;
    }

    setSavingChild(true);
    setFeedback(null);

    const result = await createRelatedMember({
      fromMemberId: detailMember.id,
      relationType: childForm.relationType,
      memberPayload: {
        fullName: childForm.fullName,
        gender: childForm.gender,
        birthYearMonth: childForm.birthYearMonth,
        birthOrder: childForm.birthOrder,
        birthCalendar: "SOLAR",
        aliveStatus: "UNKNOWN",
        paternalGeneration:
          childForm.relationType === "FATHER_OF" && detailMember.paternalGeneration != null
            ? detailMember.paternalGeneration + 1
            : null,
      },
      createMemberFailedMessage: "新增子女失败",
      createRelationFailedMessage: "子女关系创建失败",
    });

    if (!result.ok) {
      setFeedback(result.message);
      setSavingChild(false);
      return;
    }

    setMembers((prev) => [{ ...result.item, images: [] }, ...prev]);
    setAddChildOpen(false);
    setSavingChild(false);
    setFeedback(`子女 ${result.item.fullName} 已添加`);
  }

  async function handleSubmitAddSpouse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!detailMember) {
      return;
    }

    setSavingSpouse(true);
    setFeedback(null);

    const result = await createRelatedMember({
      fromMemberId: detailMember.id,
      relationType: "SPOUSE_OF",
      memberPayload: {
        fullName: spouseForm.fullName,
        gender: spouseForm.gender,
        birthYearMonth: spouseForm.birthYearMonth,
        birthCalendar: "SOLAR",
        aliveStatus: "UNKNOWN",
      },
      createMemberFailedMessage: "新增配偶失败",
      createRelationFailedMessage: "配偶关系创建失败",
    });

    if (!result.ok) {
      setFeedback(result.message);
      setSavingSpouse(false);
      return;
    }

    setMembers((prev) => [{ ...result.item, images: [] }, ...prev]);
    setAddSpouseOpen(false);
    setSavingSpouse(false);
    setFeedback(`配偶 ${result.item.fullName} 已添加`);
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

        {canWriteMember ? (
          <button
            type="button"
            onClick={openCreateMemberDialog}
            className="rounded-2xl bg-[color:var(--accent)] px-4 py-3 text-sm font-semibold text-white"
          >
            新增成员
          </button>
        ) : null}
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
                        {member.birthOrder != null ? ` · 排行第${member.birthOrder}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1 text-sm text-[color:var(--muted)]">
                    <p>出生：{formatYearMonthWithCalendar(member.birthYearMonth, member.birthCalendar)}</p>
                    {member.aliveStatus !== "ALIVE" && member.deathYearMonth ? (
                      <p>去世：{formatYearMonthWithCalendar(member.deathYearMonth, member.deathCalendar)}</p>
                    ) : null}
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
                    {canWriteMember ? (
                      <button
                        type="button"
                        onClick={() => fillForEdit(member)}
                        className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs text-[color:var(--foreground)]"
                      >
                        编辑
                      </button>
                    ) : null}
                    {canDeleteMember ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(member)}
                        className="rounded-xl border border-red-200 px-3 py-2 text-xs text-red-600"
                      >
                        删除
                      </button>
                    ) : null}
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
                  <th className="px-4 py-3 font-medium">排行</th>
                  <th className="px-4 py-3 font-medium">状态</th>
                  <th className="px-4 py-3 font-medium">备注</th>
                  <th className="px-4 py-3 font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--border)]">
                {visibleMembers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-10 text-center text-[color:var(--muted)]">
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
                        {member.aliveStatus !== "ALIVE" && member.deathYearMonth
                          ? formatYearMonthWithCalendar(member.deathYearMonth, member.deathCalendar)
                          : "-"}
                      </td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">{member.paternalGeneration ?? "未填写"}</td>
                      <td className="px-4 py-3 text-[color:var(--muted)]">{member.birthOrder != null ? `第${member.birthOrder}` : "未填写"}</td>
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
                          {canWriteMember ? (
                            <button
                              type="button"
                              onClick={() => fillForEdit(member)}
                              className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs text-[color:var(--foreground)]"
                            >
                              编辑
                            </button>
                          ) : null}
                          {canDeleteMember ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(member)}
                              className="rounded-xl border border-red-200 px-3 py-2 text-xs text-red-600"
                            >
                              删除
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {feedback ? (
          <p className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-3 text-sm text-[color:var(--muted)]">
            {feedback}
          </p>
        ) : null}
      </div>

      <MemberFormModal
        open={formModalOpen}
        editing={Boolean(editingId)}
        formState={formState}
        isPending={isPending}
        selectedImageFilesCount={selectedImageFiles.length}
        selectedImagePreviews={selectedImagePreviews}
        existingImages={
          editingMember
            ? editingMember.images.map((image) => ({
                id: image.id,
                fileName: image.fileName,
                fileSize: image.fileSize,
                createdAt: image.createdAt,
              }))
            : undefined
        }
        onSubmit={handleSubmit}
        onClose={resetForm}
        onFormStateChange={setFormState}
        onImageFilesChange={(event) => {
          const { oversizeNames } = handleImageFilesChange(event);
          if (oversizeNames.length > 0) {
            setFeedback(`以下图片超过 20MB，已跳过：${oversizeNames.join("、")}`);
          }
        }}
        onClearSelectedImages={clearSelectedImages}
        onExistingImageClick={(image) => {
          if (!editingMember) {
            return;
          }
          setActiveImage({
            memberName: editingMember.fullName,
            image,
          });
        }}
        onExistingImageAction={(image) => {
          if (!editingMember) {
            return;
          }
          handleDeleteImage(image, editingMember.id, editingMember.fullName);
        }}
      />

      <MemberDetailModal
        open={Boolean(detailMember)}
        member={detailMember}
        onClose={() => {
          setDetailMemberId(null);
          setActiveImage(null);
        }}
        onImageClick={(image) => {
          if (!detailMember) {
            return;
          }
          setActiveImage({ memberName: detailMember.fullName, image });
        }}
        onImageAction={(image) => {
          if (!detailMember) {
            return;
          }
          handleDeleteImage(image, detailMember.id, detailMember.fullName);
        }}
        imageActionLabel="解绑"
        actions={
          detailMember ? (
            <>
              {canWriteMember ? (
                <button
                  type="button"
                  onClick={() => fillForEdit(detailMember)}
                  className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs text-[color:var(--foreground)]"
                >
                  编辑成员
                </button>
              ) : null}
              {canWriteMember ? (
                <button
                  type="button"
                  onClick={() => openAddChildDialog(detailMember)}
                  className="rounded-xl bg-[color:var(--accent)] px-3 py-2 text-xs text-white"
                >
                  添加子女
                </button>
              ) : null}
              {canWriteMember ? (
                <button
                  type="button"
                  onClick={() => openAddSpouseDialog(detailMember)}
                  className="rounded-xl bg-[color:var(--accent-strong)] px-3 py-2 text-xs text-white"
                >
                  添加配偶
                </button>
              ) : null}
              {canDeleteMember ? (
                <button
                  type="button"
                  onClick={() => handleDelete(detailMember)}
                  className="rounded-xl border border-red-200 px-3 py-2 text-xs text-red-600"
                >
                  删除成员
                </button>
              ) : null}
            </>
          ) : null
        }
      />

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

      <AddChildDialog
        open={addChildOpen}
        form={childForm}
        saving={savingChild}
        onClose={() => setAddChildOpen(false)}
        onChange={setChildForm}
        onSubmit={handleSubmitAddChild}
      />

      <AddSpouseDialog
        open={addSpouseOpen}
        form={spouseForm}
        saving={savingSpouse}
        onClose={() => setAddSpouseOpen(false)}
        onChange={setSpouseForm}
        onSubmit={handleSubmitAddSpouse}
      />
    </section>
  );
}
