-- CreateEnum
CREATE TYPE "ChallengeType" AS ENUM ('BUTTON', 'KEYWORD');

-- CreateEnum
CREATE TYPE "ChallengeStatus" AS ENUM ('PENDING', 'PASSED', 'FAILED');

-- CreateEnum
CREATE TYPE "SpamEventType" AS ENUM ('MESSAGE', 'LINK', 'FORWARD');

-- CreateEnum
CREATE TYPE "InfractionAction" AS ENUM ('WARN', 'MUTE', 'BAN');

-- CreateEnum
CREATE TYPE "AnnouncementStatus" AS ENUM ('SCHEDULED', 'SENT', 'FAILED');

-- CreateTable
CREATE TABLE "ChallengeConfig" (
    "botId" UUID NOT NULL,
    "type" "ChallengeType" NOT NULL DEFAULT 'BUTTON',
    "keyword" TEXT,
    "timeoutSeconds" INTEGER NOT NULL DEFAULT 60,
    "kickOnFail" BOOLEAN NOT NULL DEFAULT true,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChallengeConfig_pkey" PRIMARY KEY ("botId")
);

-- CreateTable
CREATE TABLE "ChallengeAttempt" (
    "id" UUID NOT NULL,
    "botId" UUID NOT NULL,
    "chatId" TEXT NOT NULL,
    "telegramUserId" TEXT NOT NULL,
    "status" "ChallengeStatus" NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "messageId" TEXT,

    CONSTRAINT "ChallengeAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SpamConfig" (
    "botId" UUID NOT NULL,
    "maxMessagesPerMinute" INTEGER NOT NULL DEFAULT 20,
    "maxLinksPerMinute" INTEGER NOT NULL DEFAULT 5,
    "maxForwardsPerMinute" INTEGER NOT NULL DEFAULT 5,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SpamConfig_pkey" PRIMARY KEY ("botId")
);

-- CreateTable
CREATE TABLE "Infraction" (
    "id" UUID NOT NULL,
    "botId" UUID NOT NULL,
    "chatId" TEXT,
    "telegramUserId" TEXT NOT NULL,
    "type" "SpamEventType" NOT NULL,
    "action" "InfractionAction" NOT NULL,
    "messageId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Infraction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Announcement" (
    "id" UUID NOT NULL,
    "botId" UUID NOT NULL,
    "chatId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "buttonLabel" TEXT,
    "buttonUrl" TEXT,
    "scheduleAt" TIMESTAMP(3) NOT NULL,
    "repeatIntervalSeconds" INTEGER,
    "pinDurationSeconds" INTEGER,
    "status" "AnnouncementStatus" NOT NULL DEFAULT 'SCHEDULED',
    "lastRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChallengeAttempt_botId_telegramUserId_idx" ON "ChallengeAttempt"("botId", "telegramUserId");

-- CreateIndex
CREATE INDEX "Infraction_botId_telegramUserId_idx" ON "Infraction"("botId", "telegramUserId");

-- CreateIndex
CREATE INDEX "Announcement_botId_scheduleAt_idx" ON "Announcement"("botId", "scheduleAt");

-- AddForeignKey
ALTER TABLE "ChallengeConfig" ADD CONSTRAINT "ChallengeConfig_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChallengeAttempt" ADD CONSTRAINT "ChallengeAttempt_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpamConfig" ADD CONSTRAINT "SpamConfig_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Infraction" ADD CONSTRAINT "Infraction_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
