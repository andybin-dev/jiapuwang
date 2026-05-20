import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminManagement } from "@/components/admins/admin-management";

export default async function AdminsPage() {
  const session = await requireAdminSession();

  if (session.role !== "SUPER_ADMIN") {
    return (
      <div className="rounded-[24px] border border-[color:var(--border)] bg-[color:var(--surface)] p-8 text-center shadow-[0_18px_70px_rgba(92,47,18,0.05)] sm:rounded-[28px] lg:rounded-[32px]">
        <p className="text-sm text-[color:var(--muted)]">无权访问此页面，仅超级管理员可管理权限。</p>
      </div>
    );
  }

  const rawAdmins = await prisma.adminUser.findMany({
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: [{ createdAt: "asc" }],
  });

  const admins = rawAdmins.map((a) => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  }));

  return <AdminManagement initialAdmins={admins} currentAdminId={session.adminId} />;
}
