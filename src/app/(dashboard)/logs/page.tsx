import { LogManagement } from "@/components/logs/log-management";
import { prisma } from "@/lib/prisma";

export default async function LogsPage() {
  const logs = await prisma.operationLog.findMany({
    orderBy: [{ createdAt: "desc" }],
    take: 200,
    select: {
      id: true,
      actionType: true,
      targetType: true,
      targetId: true,
      payloadSnapshot: true,
      createdAt: true,
      operator: {
        select: {
          id: true,
          username: true,
          displayName: true,
        },
      },
    },
  });

  return <LogManagement initialLogs={logs} />;
}
