"use client";

import Image from "next/image";
import { ReactNode } from "react";

import { useBodyScrollLock } from "@/hooks/use-body-scroll-lock";

export type MemberDetailImage = {
  id: string;
  fileName: string;
  fileSize: number;
  createdAt: string | Date;
};

export type MemberDetailSummary = {
  fatherName: string | null;
  motherName: string | null;
  spouseNames: string[];
  childrenCount: number;
};

export type MemberDetailData = {
  id: string;
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  aliveStatus: "ALIVE" | "DECEASED" | "UNKNOWN";
  paternalGeneration: number | null;
  birthOrder: number | null;
  birthYearMonth: string | null;
  birthCalendar: "SOLAR" | "LUNAR" | null;
  deathYearMonth: string | null;
  deathCalendar: "SOLAR" | "LUNAR" | null;
  address: string | null;
  remark: string | null;
  images: MemberDetailImage[];
  summary?: MemberDetailSummary;
};

type Props = {
  open: boolean;
  member: MemberDetailData | null;
  onClose: () => void;
  onImageClick?: (image: MemberDetailImage) => void;
  onImageAction?: (image: MemberDetailImage) => void;
  imageActionLabel?: string;
  actions?: ReactNode;
};

function genderLabel(value: MemberDetailData["gender"]) {
  if (value === "MALE") return "男";
  if (value === "FEMALE") return "女";
  return "未知";
}

function aliveStatusLabel(value: MemberDetailData["aliveStatus"]) {
  if (value === "ALIVE") return "在世";
  if (value === "DECEASED") return "已故";
  return "未知";
}

function calendarLabel(value: "SOLAR" | "LUNAR" | null) {
  if (value === "SOLAR") return "公历";
  if (value === "LUNAR") return "农历";
  return null;
}

function formatYearMonth(value: string | null, calendar: "SOLAR" | "LUNAR" | null) {
  if (!value) {
    return "未填写";
  }

  const calendarText = calendarLabel(calendar);
  return calendarText ? `${value}（${calendarText}）` : value;
}

function materialFileUrl(materialId: string) {
  return `/api/materials/${materialId}/file`;
}

export function MemberDetailModal({
  open,
  member,
  onClose,
  onImageClick,
  onImageAction,
  imageActionLabel = "解绑",
  actions,
}: Props) {
  useBodyScrollLock(open);

  if (!open || !member) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-3 sm:items-center">
      <div className="w-full max-w-2xl rounded-3xl border border-[color:var(--border)] bg-white p-5 max-h-[calc(100vh-1.5rem)] overflow-y-auto sm:max-h-[88vh]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h4 className="text-xl font-[family-name:var(--font-serif)]">{member.fullName}</h4>
            <p className="mt-1 text-sm text-[color:var(--muted)]">
              {genderLabel(member.gender)} · {aliveStatusLabel(member.aliveStatus)} · {member.paternalGeneration ?? "未定"} 代
              {member.birthOrder != null ? ` · 排行第${member.birthOrder}` : ""}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl border border-[color:var(--border)] px-3 py-1 text-xs">
            关闭
          </button>
        </div>

        <div className="mt-4 space-y-2 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4 text-sm text-[color:var(--muted)]">
          <p>出生：{formatYearMonth(member.birthYearMonth, member.birthCalendar)}</p>
          {member.aliveStatus !== "ALIVE" && member.deathYearMonth ? (
            <p>去世：{formatYearMonth(member.deathYearMonth, member.deathCalendar)}</p>
          ) : null}
          <p>地址：{member.address ?? "未填写"}</p>
          <p>排行：{member.birthOrder != null ? `第${member.birthOrder}` : "未填写"}</p>
          <p>备注：{member.remark ?? "无"}</p>
          {member.summary ? (
            <>
              <p>子女数量：{member.summary.childrenCount}</p>
              <p>父亲：{member.summary.fatherName ?? "未知"}</p>
              <p>母亲：{member.summary.motherName ?? "未知"}</p>
              <p>配偶：{member.summary.spouseNames.length > 0 ? member.summary.spouseNames.join("、") : "无记录"}</p>
            </>
          ) : null}
        </div>

        <div className="mt-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] p-4">
          <p className="text-xs tracking-[0.2em] text-[color:var(--muted)]">图片资料</p>
          {member.images.length === 0 ? (
            <p className="mt-2 text-sm text-[color:var(--muted)]">暂无图片资料。</p>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {member.images.map((image) => (
                <div key={image.id} className="overflow-hidden rounded-xl border border-[color:var(--border)] bg-white">
                  <button
                    type="button"
                    onClick={() => onImageClick?.(image)}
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
                    {onImageAction ? (
                      <button
                        type="button"
                        onClick={() => onImageAction(image)}
                        className="rounded-md border border-red-200 px-2 py-0.5 text-[10px] text-red-600"
                      >
                        {imageActionLabel}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {actions ? <div className="mt-4 flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}
