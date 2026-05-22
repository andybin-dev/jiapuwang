"use client";

import { useCallback } from "react";

type CreateMemberPayload = {
  fullName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  birthYearMonth: string;
  birthCalendar: "SOLAR" | "LUNAR";
  aliveStatus: "ALIVE" | "DECEASED" | "UNKNOWN";
  paternalGeneration?: number | null;
  birthOrder?: string;
};

type CreatedMember = {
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

type CreateRelationPayload = {
  fromMemberId: string;
  toMemberId: string;
  relationType: "FATHER_OF" | "MOTHER_OF" | "SPOUSE_OF";
};

type RelationResult =
  | {
      ok: true;
      item: CreatedMember;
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

export function useMemberRelationActions() {
  const createMember = useCallback(async (payload: CreateMemberPayload) => {
    const response = await fetch("/api/members", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => null)) as
      | {
          item?: CreatedMember;
          message?: string;
          errors?: {
            fieldErrors?: Record<string, string[] | undefined>;
          };
        }
      | null;

    if (!response.ok || !body?.item) {
      return {
        ok: false as const,
        message: firstFieldError(body?.errors?.fieldErrors) ?? body?.message ?? "新增成员失败",
      };
    }

    return {
      ok: true as const,
      item: body.item,
    };
  }, []);

  const createRelation = useCallback(async (payload: CreateRelationPayload) => {
    const response = await fetch("/api/relations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => null)) as { message?: string } | null;

    if (!response.ok) {
      return {
        ok: false as const,
        message: body?.message ?? "关系创建失败",
      };
    }

    return {
      ok: true as const,
    };
  }, []);

  const createRelatedMember = useCallback(
    async (args: {
      fromMemberId: string;
      relationType: "FATHER_OF" | "MOTHER_OF" | "SPOUSE_OF";
      memberPayload: CreateMemberPayload;
      createMemberFailedMessage?: string;
      createRelationFailedMessage?: string;
    }): Promise<RelationResult> => {
      const createdMember = await createMember(args.memberPayload);

      if (!createdMember.ok) {
        return {
          ok: false,
          message: createdMember.message || args.createMemberFailedMessage || "新增成员失败",
        };
      }

      const createdRelation = await createRelation({
        fromMemberId: args.fromMemberId,
        toMemberId: createdMember.item.id,
        relationType: args.relationType,
      });

      if (!createdRelation.ok) {
        return {
          ok: false,
          message: createdRelation.message || args.createRelationFailedMessage || "关系创建失败",
        };
      }

      return {
        ok: true,
        item: createdMember.item,
      };
    },
    [createMember, createRelation]
  );

  return {
    createRelatedMember,
  };
}
