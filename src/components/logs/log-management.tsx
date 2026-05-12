"use client";

import { useEffect, useMemo, useState } from "react";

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
  initialLogs?: LogItem[];
  initialTotal?: number;
  initialPageSize?: number;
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

export function LogManagement({
  initialLogs = [],
  initialTotal = 0,
  initialPageSize = 20,
}: Props) {
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [actionType, setActionType] = useState<"ALL" | LogItem["actionType"]>("ALL");
  const [targetType, setTargetType] = useState<"ALL" | LogItem["targetType"]>("ALL");
  const [logs, setLogs] = useState<LogItem[]>(initialLogs);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const totalPages = useMemo(() => {
    return Math.max(Math.ceil(total / pageSize), 1);
  }, [pageSize, total]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadLogs() {
      setLoading(true);
      setErrorMessage("");

      try {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("pageSize", String(pageSize));

        if (keyword) {
          params.set("q", keyword);
        }
        if (actionType !== "ALL") {
          params.set("actionType", actionType);
        }
        if (targetType !== "ALL") {
          params.set("targetType", targetType);
        }

        const response = await fetch(`/api/logs?${params.toString()}`, {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload?.message ?? "加载日志失败");
        }

        setLogs(payload.items ?? []);
        setTotal(payload.total ?? 0);
      } catch (error) {
        if ((error as Error).name === "AbortError") {
          return;
        }
        setErrorMessage(error instanceof Error ? error.message : "加载日志失败");
        setLogs([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    }

    loadLogs();

    return () => {
      controller.abort();
    };
  }, [actionType, keyword, page, pageSize, targetType]);

  function handleApplySearch() {
    setPage(1);
    setKeyword(keywordInput.trim());
  }

  function handleResetFilters() {
    setKeywordInput("");
    setKeyword("");
    setActionType("ALL");
    setTargetType("ALL");
    setPage(1);
  }

  return (
    <section className="rounded-[24px] border border-[color:var(--border)] bg-[color:var(--surface)] p-4 shadow-[0_18px_70px_rgba(92,47,18,0.05)] sm:rounded-[28px] sm:p-5 lg:rounded-[32px] lg:p-6">
      <div className="flex flex-col gap-3 border-b border-[color:var(--border)] pb-6">
        <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">操作日志</p>
        <h3 className="mobile-title font-[family-name:var(--font-serif)] text-3xl">管理员关键操作记录</h3>
        <p className="max-w-3xl text-sm leading-7 text-[color:var(--muted)]">
          当前页面支持按操作类型、目标类型和关键词筛选日志，便于追踪数据变更来源。
        </p>
      </div>

      <div className="mt-6 grid gap-4 rounded-3xl border border-[color:var(--border)] bg-white p-4 lg:grid-cols-[1fr_180px_180px]">
        <input
          value={keywordInput}
          onChange={(event) => setKeywordInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              handleApplySearch();
            }
          }}
          placeholder="按操作人、目标ID或快照搜索"
          className="rounded-2xl border border-[color:var(--border)] px-4 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
        />

        <select
          value={actionType}
          onChange={(event) => {
            setActionType(event.target.value as "ALL" | LogItem["actionType"]);
            setPage(1);
          }}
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
          onChange={(event) => {
            setTargetType(event.target.value as "ALL" | LogItem["targetType"]);
            setPage(1);
          }}
          className="rounded-2xl border border-[color:var(--border)] px-3 py-3 text-sm outline-none focus:border-[color:var(--accent)]"
        >
          <option value="ALL">全部目标</option>
          <option value="MEMBER">成员</option>
          <option value="RELATION">关系</option>
          <option value="MATERIAL">资料</option>
          <option value="AUTH">认证</option>
        </select>

        <div className="lg:col-span-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleApplySearch}
            className="rounded-full bg-[color:var(--accent)] px-5 py-2 text-sm text-white transition hover:brightness-105"
          >
            搜索
          </button>
          <button
            type="button"
            onClick={handleResetFilters}
            className="rounded-full border border-[color:var(--border)] px-5 py-2 text-sm text-[color:var(--muted)] transition hover:border-[color:var(--accent)] hover:text-[color:var(--accent)]"
          >
            重置筛选
          </button>
          <span className="text-sm text-[color:var(--muted)]">共 {total} 条</span>
          <span className="text-sm text-[color:var(--muted)]">当前第 {page} / {totalPages} 页</span>
          <label className="flex items-center gap-2 text-sm text-[color:var(--muted)] sm:ml-auto">
            每页
            <select
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
              className="rounded-xl border border-[color:var(--border)] px-2 py-1 outline-none focus:border-[color:var(--accent)]"
            >
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </label>
        </div>
      </div>

      <div className="mt-4 space-y-3 md:hidden">
        {loading ? (
          <div className="rounded-2xl border border-[color:var(--border)] bg-white px-4 py-8 text-center text-sm text-[color:var(--muted)]">
            日志加载中...
          </div>
        ) : errorMessage ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-8 text-center text-sm text-red-500">
            {errorMessage}
          </div>
        ) : logs.length === 0 ? (
          <div className="rounded-2xl border border-[color:var(--border)] bg-white px-4 py-8 text-center text-sm text-[color:var(--muted)]">
            当前没有匹配日志。
          </div>
        ) : (
          logs.map((item) => (
            <article key={item.id} className="rounded-2xl border border-[color:var(--border)] bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{actionLabel(item.actionType)} · {targetLabel(item.targetType)}</p>
                <span className="text-xs text-[color:var(--muted)]">{formatDate(item.createdAt)}</span>
              </div>
              <p className="mt-2 text-sm text-[color:var(--muted)]">操作人：{item.operator.displayName ?? item.operator.username}</p>
              <p className="mt-1 text-sm text-[color:var(--muted)]">目标ID：{item.targetId ?? "-"}</p>
              <p className="mt-1 text-xs text-[color:var(--muted)]">快照：{summarizePayload(item.payloadSnapshot)}</p>
            </article>
          ))
        )}
      </div>

      <div className="table-scroll mt-4 hidden rounded-[28px] border border-[color:var(--border)] bg-white md:block">
        <table className="divide-y divide-[color:var(--border)] text-left text-sm">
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
            {loading ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-[color:var(--muted)]">
                  日志加载中...
                </td>
              </tr>
            ) : errorMessage ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-red-500">
                  {errorMessage}
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-[color:var(--muted)]">
                  当前没有匹配日志。
                </td>
              </tr>
            ) : (
              logs.map((item) => (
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

      <div className="mt-4 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => setPage((current) => Math.max(current - 1, 1))}
          disabled={page <= 1 || loading}
          className="rounded-full border border-[color:var(--border)] px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          上一页
        </button>
        <button
          type="button"
          onClick={() => setPage((current) => Math.min(current + 1, totalPages))}
          disabled={page >= totalPages || loading}
          className="rounded-full border border-[color:var(--border)] px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          下一页
        </button>
      </div>
    </section>
  );
}
