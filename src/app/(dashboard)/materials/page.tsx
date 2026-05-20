import { requireAdminSession } from "@/lib/auth";
import { MaterialManagement } from "@/components/materials/material-management";
import { prisma } from "@/lib/prisma";

export default async function MaterialsPage() {
  const session = await requireAdminSession();
  const [members, materials] = await Promise.all([
    prisma.familyMember.findMany({
      select: {
        id: true,
        fullName: true,
      },
      orderBy: [{ paternalGeneration: "asc" }, { fullName: "asc" }],
    }),
    prisma.materialAsset.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 40,
      select: {
        id: true,
        fileName: true,
        fileType: true,
        fileSize: true,
        storagePath: true,
        createdAt: true,
        uploadedBy: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
        bindings: {
          orderBy: [{ createdAt: "desc" }],
          select: {
            id: true,
            note: true,
            createdAt: true,
            member: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
        },
      },
    }),
  ]);

  return <MaterialManagement members={members} initialMaterials={materials} role={session.role} />;
}
