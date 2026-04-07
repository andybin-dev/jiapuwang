import { ActionType, Prisma, TargetType } from "@prisma/client";

import { prisma } from "@/lib/prisma";

type LogActionInput = {
  operatorAdminId: string;
  actionType: ActionType;
  targetType: TargetType;
  targetId?: string;
  payloadSnapshot?: Prisma.InputJsonValue;
};

export async function logAdminAction(input: LogActionInput) {
  try {
    await prisma.operationLog.create({
      data: {
        operatorAdminId: input.operatorAdminId,
        actionType: input.actionType,
        targetType: input.targetType,
        targetId: input.targetId,
        payloadSnapshot: input.payloadSnapshot,
      },
    });
  } catch (error) {
    console.error("Failed to write operation log", error);
  }
}
