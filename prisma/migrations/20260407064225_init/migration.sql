-- CreateTable
CREATE TABLE "AdminUser" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "displayName" TEXT,
    "role" TEXT NOT NULL DEFAULT 'ADMIN',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "FamilyMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fullName" TEXT NOT NULL,
    "gender" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "birthYearMonth" TEXT,
    "birthCalendar" TEXT NOT NULL DEFAULT 'SOLAR',
    "deathYearMonth" TEXT,
    "deathCalendar" TEXT,
    "remark" TEXT,
    "address" TEXT,
    "aliveStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "paternalGeneration" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "MemberRelation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fromMemberId" TEXT NOT NULL,
    "toMemberId" TEXT NOT NULL,
    "relationType" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MemberRelation_fromMemberId_fkey" FOREIGN KEY ("fromMemberId") REFERENCES "FamilyMember" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MemberRelation_toMemberId_fkey" FOREIGN KEY ("toMemberId") REFERENCES "FamilyMember" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MaterialAsset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fileName" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MaterialAsset_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "AdminUser" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MaterialBinding" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "materialId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MaterialBinding_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "MaterialAsset" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MaterialBinding_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "FamilyMember" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OperationLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "operatorAdminId" TEXT NOT NULL,
    "actionType" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "payloadSnapshot" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OperationLog_operatorAdminId_fkey" FOREIGN KEY ("operatorAdminId") REFERENCES "AdminUser" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "AdminUser_username_key" ON "AdminUser"("username");

-- CreateIndex
CREATE INDEX "FamilyMember_fullName_idx" ON "FamilyMember"("fullName");

-- CreateIndex
CREATE INDEX "FamilyMember_birthYearMonth_idx" ON "FamilyMember"("birthYearMonth");

-- CreateIndex
CREATE INDEX "FamilyMember_address_idx" ON "FamilyMember"("address");

-- CreateIndex
CREATE INDEX "MemberRelation_fromMemberId_idx" ON "MemberRelation"("fromMemberId");

-- CreateIndex
CREATE INDEX "MemberRelation_toMemberId_idx" ON "MemberRelation"("toMemberId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberRelation_fromMemberId_toMemberId_relationType_key" ON "MemberRelation"("fromMemberId", "toMemberId", "relationType");

-- CreateIndex
CREATE INDEX "MaterialBinding_memberId_idx" ON "MaterialBinding"("memberId");

-- CreateIndex
CREATE INDEX "MaterialBinding_materialId_idx" ON "MaterialBinding"("materialId");

-- CreateIndex
CREATE INDEX "OperationLog_operatorAdminId_idx" ON "OperationLog"("operatorAdminId");

-- CreateIndex
CREATE INDEX "OperationLog_targetType_targetId_idx" ON "OperationLog"("targetType", "targetId");
