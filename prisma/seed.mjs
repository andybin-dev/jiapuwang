import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const username = process.env.SEED_ADMIN_USERNAME ?? "admin";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";
  const passwordHash = await bcrypt.hash(password, 10);

  const admin = await prisma.adminUser.upsert({
    where: { username },
    update: {
      passwordHash,
      displayName: "族谱管理员",
      role: "SUPER_ADMIN",
    },
    create: {
      username,
      passwordHash,
      displayName: "族谱管理员",
      role: "SUPER_ADMIN",
    },
  });

  const existingMembers = await prisma.familyMember.count();

  if (existingMembers === 0) {
    const founder = await prisma.familyMember.create({
      data: {
        fullName: "张承远",
        gender: "MALE",
        birthYearMonth: "1948-03",
        address: "广东省汕头市",
        aliveStatus: "ALIVE",
        paternalGeneration: 1,
      },
    });

    const spouse = await prisma.familyMember.create({
      data: {
        fullName: "林素珍",
        gender: "FEMALE",
        birthYearMonth: "1950-08",
        address: "广东省汕头市",
        aliveStatus: "ALIVE",
      },
    });

    const son = await prisma.familyMember.create({
      data: {
        fullName: "张文泽",
        gender: "MALE",
        birthYearMonth: "1978-06",
        address: "广东省深圳市",
        aliveStatus: "ALIVE",
        paternalGeneration: 2,
      },
    });

    await prisma.memberRelation.createMany({
      data: [
        {
          fromMemberId: founder.id,
          toMemberId: son.id,
          relationType: "FATHER_OF",
        },
        {
          fromMemberId: spouse.id,
          toMemberId: son.id,
          relationType: "MOTHER_OF",
        },
        {
          fromMemberId: founder.id,
          toMemberId: spouse.id,
          relationType: "SPOUSE_OF",
        },
      ],
    });
  }

  await prisma.operationLog.create({
    data: {
      operatorAdminId: admin.id,
      actionType: "LOGIN",
      targetType: "AUTH",
      payloadSnapshot: {
        event: "seed_initialized",
      },
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
