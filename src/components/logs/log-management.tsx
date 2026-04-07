"use client";

import { useMemo, useState } from "react";

type LogItem = {
  id: string;
  actionType: "CREATE" | "UPDATE" | "DELETE" | "LOGIN";
  targetType: "MEMBER" | "RELATION" | "MATERIAL" | "AUTH";
  targetId: string | null;
  payloadSnapshot: unknown;
  createdAt: string | Date;
  operator: {
    id: string;
    username: string;
    displayName: string | null;
  };
};

type Props = {
  initialLogs: LogItem[];
};

function actionLabel(value: LogItem["actionType"]) {
  if (value === "CREATE") return "新增";
  if (value === "UPDATE") return "更新";
  if (value === "DELETE") return "删除";
  return "登录";
}

function targetLabel(value: LogItem["targetType"]) {
  if (value === "MEMBER") return "成员";
  if (value === "RELATION") return "关系";
  if (value === "MATERIAL") return "资料";
  return "认证";
}

function formatDate(value: string | Date) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return date.toLocaleString("zh-CN", { hour12: false });
}

function summarizePayload(payload: unknown) {
  if (!payload) {
    return "无";
  }

  const text = JSON.stringify(payload);

  if (!text) {
    return "无";
  }

  if (text.length <= 80) {
    return text;
  }

  return `${text.slice(0, 80)}...`;
}

export function LogManagement({ initialLogs }: Props) {
  const [keyword, setKeyword] = useState("");
  const [actionType, setActionType] = useState<"ALL" | LogItem["actionType"]>("ALL");
  const [targetType, setTargetType] = useState<"ALL" | LogItem["targetType"]>("ALL");

  const visibleLogs = useMemo(() => {
    return initialLogs.filter((item) => {
      if (actionType !== "ALL" && item.actionType !== actionType) {
        return false;
      }

      if (targetType !== "ALL" && item.targetType !== targetType) {
        return false;
      }

      const keywordValue = keyword.trim().toLowerCase();

      if (!keywordValue) {
        return true;
      }

      const operatorName = item.operator.displayName ?? item.operator.username;
      const snapshot = summarizePayload(item.payloadSnapshot);

      return (
        operatorName.toLowerCase().includes(keywordValue) ||
        (item.targetId ?? "").toLowerCase().includes(keywordValue) ||
        snapshot.toLowerCase().includes(keywordValue)
      );
    });
  }, [actionType, initialLogs, keyword, targetType]);

  return (
    <section className="rounded-[32px] border border-[color:var(--border)] bg-[color:var(--surface)] p-6 shadow-[0_18px_70px_rgba(92,47,18,0.05)]">
      <div className="flex flex-col gap-3 border-b border-[color:var(--border)] pb-6">
        <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">操作日志</p>
        <h3 className="font-[family-name:var(--font-serif)] text-3xl">管理员关键操作记录</h3>
        <p className="max-w-3xl text-sm leading-7 text-[color:var(--muted)]">
          当前页面支持按操作类型、目标类型和关键词筛选日志，便于追踪数据变更来源。
        </p>
      </div>

      <div className="mt-6 grid gap-4 rounded-3xl border border-[color:var(--border)] bg-white p-4 lg:grid-cols-[1fr_180px_180px]">
        <input
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="按操作人、目标ID或快照搜索"
          className="rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
        />

        <select
          value={actionType}
          onChange={(event) => setActionType(event.target.value as "ALL" | LogItem["actionType"])}
          className="rounded-2xl border border-[color:var(--border)] px-3 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
        >
          <option value="ALL">全部操作</option>
          <option value="CREATE">新增</option>
          <option value="UPDATE">更新</option>
          <option value="DELETE">删除</option>
          <option value="LOGIN">登录</option>
        </select>

        <select
          value={targetType}
          onChange={(event) => setTargetType(event.target.value as "ALL" | LogItem["targetType"])}
          className="rounded-2xl border border-[color:var(--border)] px-3 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
        >
          <option value="ALL">全部目标</option>
          <option value="MEMBER">成员</option>
          <option value="RELATION">关系</option>
          <option value="MATERIAL">资料</option>
          <option value="AUTH">认证</option>
        </select>
      </div>

      <div className="mt-4 overflow-hidden rounded-[28px] border border-[color:var(--border)] bg-white">
        <table className="min-w-full divide-y divide-[color:var(--border)] text-left text-sm">
          <thead className="bg-[color:var(--surface)] text-[color:var(--muted)]">
            <tr>
              <th className="px-4 py-3 font-medium">时间</th>
              <th className="px-4 py-3 font-medium">操作人</th>
              <th className="px-4 py-3 font-medium">动作</th>
              <th className="px-4 py-3 font-medium">目标</th>
              <th className="px-4 py-3 font-medium">目标ID</th>
              <th className="px-4 py-3 font-medium">快照</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[color:var(--border)]">
            {visibleLogs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-[color:var(--muted)]">
                  当前没有匹配日志。
                </td>
              </tr>
            ) : (
              visibleLogs.map((item) => (
                <tr key={item.id} className="transition hover:bg-[color:var(--surface)]/60">
                  <td className="px-4 py-3">{formatDate(item.createdAt)}</td>
                  <td className="px-4 py-3">{item.operator.displayName ?? item.operator.username}</td>
                  <td className="px-4 py-3">{actionLabel(item.actionType)}</td>
                  <td className="px-4 py-3">{targetLabel(item.targetType)}</td>
                  <td className="px-4 py-3">{item.targetId ?? "-"}</td>
                  <td className="px-4 py-3 text-[color:var(--muted)]">{summarizePayload(item.payloadSnapshot)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
