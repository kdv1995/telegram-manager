-- CreateEnum
CREATE TYPE "ModerationAction" AS ENUM ('BAN', 'RESTRICT', 'DELETE_MESSAGE');

-- CreateEnum
CREATE TYPE "ChatMemberStatus" AS ENUM ('MEMBER', 'ADMINISTRATOR', 'RESTRICTED', 'KICKED', 'LEFT');

-- AlterTable
ALTER TABLE "Bot" ADD COLUMN     "welcomeMessage" TEXT;

-- CreateTable
CREATE TABLE "ModerationRule" (
    "id" UUID NOT NULL,
    "botId" UUID NOT NULL,
    "keyword" TEXT NOT NULL,
    "action" "ModerationAction" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModerationRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BotChat" (
    "id" UUID NOT NULL,
    "botId" UUID NOT NULL,
    "chatId" TEXT NOT NULL,
    "title" TEXT,
    "type" TEXT NOT NULL,
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BotChat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BotChatMember" (
    "id" UUID NOT NULL,
    "botChatId" UUID NOT NULL,
    "telegramUserId" TEXT NOT NULL,
    "username" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    "status" "ChatMemberStatus" NOT NULL DEFAULT 'MEMBER',
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "joinedAt" TIMESTAMP(3),
    "leftAt" TIMESTAMP(3),

    CONSTRAINT "BotChatMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ModerationRule_botId_keyword_key" ON "ModerationRule"("botId", "keyword");

-- CreateIndex
CREATE UNIQUE INDEX "BotChat_botId_chatId_key" ON "BotChat"("botId", "chatId");

-- CreateIndex
CREATE UNIQUE INDEX "BotChatMember_botChatId_telegramUserId_key" ON "BotChatMember"("botChatId", "telegramUserId");

-- AddForeignKey
ALTER TABLE "ModerationRule" ADD CONSTRAINT "ModerationRule_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BotChat" ADD CONSTRAINT "BotChat_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BotChatMember" ADD CONSTRAINT "BotChatMember_botChatId_fkey" FOREIGN KEY ("botChatId") REFERENCES "BotChat"("id") ON DELETE CASCADE ON UPDATE CASCADE;
