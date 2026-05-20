"use client";

import { ChangeEvent, FormEvent, useMemo, useState, useTransition } from "react";

type MemberOption = {
  id: string;
  fullName: string;
};

type MaterialBinding = {
  id: string;
  note: string | null;
  createdAt: string | Date;
  member: {
    id: string;
    fullName: string;
  };
};

type AdminRole = "SUPER_ADMIN" | "ADMIN" | "EDITOR" | "VIEWER";

type MaterialItem = {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  storagePath: string;
  createdAt: string | Date;
  uploadedBy: {
    id: string;
    username: string;
    displayName: string | null;
  };
  bindings: MaterialBinding[];
};

type Props = {
  members: MemberOption[];
  initialMaterials: MaterialItem[];
  role: AdminRole;
};

function formatFileSize(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MaterialManagement({ members, initialMaterials, role }: Props) {
  const [materials, setMaterials] = useState(initialMaterials);
  const [keyword, setKeyword] = useState("");
  const [uploadingFile, setUploadingFile] = useState<File | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [bindingMemberByMaterial, setBindingMemberByMaterial] = useState<Record<string, string>>({});
  const [bindingNoteByMaterial, setBindingNoteByMaterial] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  const canWriteMaterial = role === "SUPER_ADMIN" || role === "ADMIN" || role === "EDITOR";
  const canDeleteMaterial = role === "SUPER_ADMIN" || role === "ADMIN";

  const visibleMaterials = useMemo(() => {
    const trimmedKeyword = keyword.trim().toLowerCase();

    if (!trimmedKeyword) {
      return materials;
    }

    return materials.filter((material) => {
      return (
        material.fileName.toLowerCase().includes(trimmedKeyword) ||
        material.bindings.some((binding) => binding.member.fullName.toLowerCase().includes(trimmedKeyword))
      );
    });
  }, [keyword, materials]);

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    setUploadingFile(event.target.files?.[0] ?? null);
  }

  function uploadFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (!uploadingFile) {
      setFeedback("请先选择文件。");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("file", uploadingFile);

      const response = await fetch("/api/materials/upload", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as {
        item?: MaterialItem;
        message?: string;
      } | null;

      if (!response.ok || !payload?.item) {
        setFeedback(payload?.message ?? "上传失败，请重试。");
        return;
      }

      setMaterials((prev) => [payload.item!, ...prev]);
      setUploadingFile(null);
      setFeedback("资料上传成功。");

      const fileInput = document.getElementById("material-upload-input") as HTMLInputElement | null;
      if (fileInput) {
        fileInput.value = "";
      }
    });
  }

  function bindMember(material: MaterialItem) {
    setFeedback(null);

    const memberId = bindingMemberByMaterial[material.id];
    const note = bindingNoteByMaterial[material.id] ?? "";

    if (!memberId) {
      setFeedback("请先选择要绑定的成员。");
      return;
    }

    startTransition(async () => {
      const response = await fetch(`/api/materials/${material.id}/bind-member`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ memberId, note }),
      });

      const payload = (await response.json().catch(() => null)) as {
        item?: MaterialBinding;
        message?: string;
      } | null;

      if (!response.ok || !payload?.item) {
        setFeedback(payload?.message ?? "绑定失败。");
        return;
      }

      setMaterials((prev) =>
        prev.map((item) =>
          item.id === material.id
            ? {
                ...item,
                bindings: [payload.item!, ...item.bindings],
              }
            : item
        )
      );

      setBindingNoteByMaterial((prev) => ({
        ...prev,
        [material.id]: "",
      }));

      setFeedback("成员绑定成功。");
    });
  }

  function deleteMaterial(material: MaterialItem) {
    if (!window.confirm(`确认删除资料 ${material.fileName} 吗？`)) {
      return;
    }

    setFeedback(null);

    startTransition(async () => {
      const response = await fetch(`/api/materials/${material.id}`, {
        method: "DELETE",
      });

      const payload = (await response.json().catch(() => null)) as { message?: string } | null;

      if (!response.ok) {
        setFeedback(payload?.message ?? "资料删除失败。");
        return;
      }

      setMaterials((prev) => prev.filter((item) => item.id !== material.id));
      setFeedback("资料已删除。");
    });
  }

  return (
    <section className="rounded-[24px] border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-[0_18px_70px_rgba(92,47,18,0.05)] sm:rounded-[28px] sm:p-5 lg:rounded-[32px] lg:p-6">
      <div className="flex flex-col gap-3 border-b border-[color:var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">资料库管理</p>
          <h3 className="mobile-title mt-2 font-[family-name:var(--font-serif)] text-3xl">资料上传、成员绑定与检索</h3>
          <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
            当前支持图片和文档上传、绑定成员、关键词检索与资料删除，满足 M4 核心流程。
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-4">
          {canWriteMaterial ? (
            <form onSubmit={uploadFile} className="rounded-3xl border border-[color:var(--border)] bg-white p-5">
              <p className="text-xs tracking-[0.2em] text-[color:var(--muted)]">上传资料</p>
              <h4 className="mt-2 font-[family-name:var(--font-serif)] text-2xl">新增文件</h4>

              <input
                id="material-upload-input"
                type="file"
                onChange={onFileChange}
                className="mt-4 block w-full rounded-2xl border border-[color:var(--border)] px-3 py-3 text-sm"
              />

              <p className="mt-3 text-xs text-[color:var(--muted)]">
                支持：JPG、PNG、WEBP、PDF、TXT、DOC、DOCX，单文件不超过 20MB。
              </p>

              <button
                type="submit"
                disabled={isPending}
                className="mt-4 rounded-2xl bg-[color:var(--accent)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-70"
              >
                {isPending ? "上传中..." : "上传资料"}
              </button>
            </form>
          ) : null}

          <div className="rounded-3xl border border-[color:var(--border)] bg-white p-4">
            <label className="text-sm text-[color:var(--muted)]" htmlFor="material-search">
              搜索资料
            </label>
            <input
              id="material-search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="按文件名或成员名搜索"
              className="mt-2 w-full rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
            />
          </div>

          {feedback ? (
            <p className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-3 text-sm text-[color:var(--muted)]">
              {feedback}
            </p>
          ) : null}
        </div>

        <div className="space-y-4">
          {visibleMaterials.length === 0 ? (
            <div className="rounded-3xl border border-[color:var(--border)] bg-white p-8 text-sm text-[color:var(--muted)]">
              当前没有资料记录。
            </div>
          ) : (
            visibleMaterials.map((material) => (
              <article key={material.id} className="rounded-3xl border border-[color:var(--border)] bg-white p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h4 className="text-lg font-semibold text-[color:var(--foreground)]">{material.fileName}</h4>
                    <p className="mt-1 text-xs text-[color:var(--muted)]">
                      {material.fileType} · {formatFileSize(material.fileSize)} · 上传人：
                      {material.uploadedBy.displayName ?? material.uploadedBy.username}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`/api/materials/${material.id}/file`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-xs"
                    >
                      打开文件
                    </a>
                    {canDeleteMaterial ? (
                      <button
                        type="button"
                        onClick={() => deleteMaterial(material)}
                        className="rounded-xl border border-red-200 px-3 py-2 text-xs text-red-600"
                      >
                        删除
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4">
                  <p className="text-xs tracking-[0.2em] text-[color:var(--muted)]">已绑定成员</p>
                  {material.bindings.length === 0 ? (
                    <p className="mt-2 text-sm text-[color:var(--muted)]">暂无绑定。</p>
                  ) : (
                    <ul className="mt-2 space-y-2 text-sm">
                      {material.bindings.map((binding) => (
                        <li key={binding.id} className="rounded-xl border border-[color:var(--border)] bg-white px-3 py-2">
                          {binding.member.fullName}
                          {binding.note ? `（${binding.note}）` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {canWriteMaterial ? (
                  <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
                    <select
                      value={bindingMemberByMaterial[material.id] ?? ""}
                      onChange={(event) =>
                        setBindingMemberByMaterial((prev) => ({
                          ...prev,
                          [material.id]: event.target.value,
                        }))
                      }
                      className="rounded-2xl border border-[color:var(--border)] px-3 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                    >
                      <option value="">选择要绑定的成员</option>
                      {members.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.fullName}
                        </option>
                      ))}
                    </select>

                    <input
                      value={bindingNoteByMaterial[material.id] ?? ""}
                      onChange={(event) =>
                        setBindingNoteByMaterial((prev) => ({
                          ...prev,
                          [material.id]: event.target.value,
                        }))
                      }
                      placeholder="绑定备注（可选）"
                      className="rounded-2xl border border-[color:var(--border)] px-3 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
                    />

                    <button
                      type="button"
                      onClick={() => bindMember(material)}
                      className="rounded-2xl bg-[color:var(--accent)] px-4 py-3 text-sm font-semibold text-white"
                    >
                      绑定成员
                    </button>
                  </div>
                ) : null}
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
