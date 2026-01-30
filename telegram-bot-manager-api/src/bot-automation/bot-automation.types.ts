import { ChatMemberStatus, ModerationAction } from '@prisma/client';

export type ModerationRuleResponse = {
  id: string;
  keyword: string;
  action: ModerationAction;
  createdAt: Date;
};

export type BotChatResponse = {
  chatId: string;
  title: string | null;
  type: string;
  lastActivityAt: Date;
  memberCount: number;
};

export type BotChatMemberResponse = {
  id: string;
  telegramUserId: string;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  status: ChatMemberStatus;
  lastSeenAt: Date;
  joinedAt: Date | null;
  leftAt: Date | null;
};
