"use client";

import { useCallback } from "react";

export type MemberUpsertPayload = {
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  birthYearMonth: string;
  birthCalendar: "SOLAR" | "LUNAR";
  deathYearMonth: string;
  deathCalendar: "SOLAR" | "LUNAR" | null | "";
  remark: string;
  address: string;
  aliveStatus: "ALIVE" | "DECEASED" | "UNKNOWN";
  paternalGeneration: string;
  birthOrder: string;
};

export type UpsertedMember = {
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
};

type UpsertMemberResult =
  | {
      ok: true;
      item: UpsertedMember;
    }
  | {
      ok: false;
      message: string;
    };

function firstFieldError(fieldErrors?: Record<string, string[] | undefined>) {
  if (!fieldErrors) {
    return null;
  }

  return Object.values(fieldErrors).find((items) => Array.isArray(items) && items.length > 0)?.[0] ?? null;
}

export function useMemberUpsertAction() {
  const upsertMember = useCallback(
    async (args: {
      memberId?: string;
      payload: MemberUpsertPayload;
      failedMessage?: string;
    }): Promise<UpsertMemberResult> => {
      const endpoint = args.memberId ? `/api/members/${args.memberId}` : "/api/members";
      const method = args.memberId ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...args.payload,
          deathCalendar: args.payload.deathCalendar || null,
        }),
      });

      const body = (await response.json().catch(() => null)) as
        | {
            item?: UpsertedMember;
            message?: string;
            errors?: {
              fieldErrors?: Record<string, string[] | undefined>;
              formErrors?: string[];
            };
          }
        | null;

      if (!response.ok || !body?.item) {
        return {
          ok: false,
          message:
            firstFieldError(body?.errors?.fieldErrors) ??
            body?.errors?.formErrors?.[0] ??
            body?.message ??
            args.failedMessage ??
            "成员保存失败",
        };
      }

      return {
        ok: true,
        item: body.item,
      };
    },
    []
  );

  return {
    upsertMember,
  };
}
