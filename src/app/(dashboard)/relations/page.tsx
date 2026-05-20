import { requireAdminSession } from "@/lib/auth";
import { RelationManagement } from "@/components/relations/relation-management";
import { relationDetailSelect } from "@/lib/relations";
import { prisma } from "@/lib/prisma";

export default async function RelationsPage() {
  const session = await requireAdminSession();
  const [members, relations] = await Promise.all([
    prisma.familyMember.findMany({
      orderBy: [{ paternalGeneration: "asc" }, { fullName: "asc" }],
      select: {
        id: true,
        fullName: true,
        gender: true,
        paternalGeneration: true,
      },
    }),
    prisma.memberRelation.findMany({
      orderBy: [{ createdAt: "desc" }],
      select: relationDetailSelect,
    }),
  ]);

  return <RelationManagement members={members} initialRelations={relations} role={session.role} />;
}
