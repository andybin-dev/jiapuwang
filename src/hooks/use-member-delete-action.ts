"use client";

import { useCallback } from "react";

type DeleteMemberResult =
  | {
      ok: true;
      message: string;
    }
  | {
      ok: false;
      status: number;
      message: string;
      canForceDelete?: boolean;
      relationCount?: number;
      bindingCount?: number;
    };

export function useMemberDeleteAction() {
  const deleteMember = useCallback(async (memberId: string, force = false): Promise<DeleteMemberResult> => {
    const response = await fetch(`/api/members/${memberId}${force ? "?force=true" : ""}`, {
      method: "DELETE",
      headers: force
        ? {
            "x-force-delete": "1",
          }
        : undefined,
    });

    const payload = (await response.json().catch(() => null)) as {
      message?: string;
      relationCount?: number;
      bindingCount?: number;
      canForceDelete?: boolean;
    } | null;

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: payload?.message ?? "删除失败，请稍后重试。",
        canForceDelete: payload?.canForceDelete,
        relationCount: payload?.relationCount,
        bindingCount: payload?.bindingCount,
      };
    }

    return {
      ok: true,
      message: payload?.message ?? "成员已删除。",
    };
  }, []);

  return {
    deleteMember,
  };
}
