import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MemberManagement } from "@/components/members/member-management";

export default async function MembersPage() {
  const session = await requireAdminSession();
  const rawMembers = await prisma.familyMember.findMany({
    include: {
      materialBindings: {
        orderBy: {
          createdAt: "desc",
        },
        select: {
          material: {
            select: {
              id: true,
              fileName: true,
              fileType: true,
              fileSize: true,
              createdAt: true,
            },
          },
        },
      },
    },
    orderBy: [{ paternalGeneration: "asc" }, { createdAt: "desc" }],
    take: 50,
  });

  const members = rawMembers.map((item) => {
    const maybeExtended = item as typeof item & {
      birthCalendar?: "SOLAR" | "LUNAR";
      deathYearMonth?: string | null;
      deathCalendar?: "SOLAR" | "LUNAR" | null;
      remark?: string | null;
    };

    return {
      ...item,
      birthCalendar: maybeExtended.birthCalendar ?? "SOLAR",
      deathYearMonth: maybeExtended.deathYearMonth ?? null,
      deathCalendar: maybeExtended.deathCalendar ?? null,
      remark: maybeExtended.remark ?? null,
      images: item.materialBindings
        .map((binding) => binding.material)
        .filter((material) => material.fileType.toLowerCase().startsWith("image/")),
    };
  });

  return <MemberManagement initialMembers={members} role={session.role} />;
}
