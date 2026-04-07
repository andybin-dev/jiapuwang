import { prisma } from "@/lib/prisma";
import { MemberManagement } from "@/components/members/member-management";

export default async function MembersPage() {
  const members = await prisma.familyMember.findMany({
    orderBy: [{ paternalGeneration: "asc" }, { createdAt: "desc" }],
    take: 50,
  });

  return <MemberManagement initialMembers={members} />;
}
