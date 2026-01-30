export type BotStatus = 'STOPPED' | 'RUNNING' | 'ERROR';

export type Bot = {
  id: string;
  name: string;
  username: string | null;
  status: BotStatus;
  lastError: string | null;
  welcomeMessage: string | null;
  tokenMasked: string;
  createdAt: string;
  updatedAt: string;
};

export type BotUpdate = {
  id: string;
  updateId: number;
  type: string;
  payload: unknown;
  receivedAt: string;
};

export type OkResponse = { ok: true };

export type ModerationAction = 'BAN' | 'RESTRICT' | 'DELETE_MESSAGE';

export type ModerationRule = {
  id: string;
  keyword: string;
  action: ModerationAction;
  createdAt: string;
};

export type BotChat = {
  chatId: string;
  title: string | null;
  type: string;
  lastActivityAt: string;
  memberCount: number;
};

export type ChatMemberStatus = 'MEMBER' | 'ADMINISTRATOR' | 'RESTRICTED' | 'KICKED' | 'LEFT';

export type BotChatMember = {
  id: string;
  telegramUserId: string;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  status: ChatMemberStatus;
  lastSeenAt: string;
  joinedAt: string | null;
  leftAt: string | null;
};

export type ModerateMemberAction = 'ban' | 'unban' | 'mute' | 'unmute';

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type AuthResponse = {
  token: string;
  user: AuthUser;
};

export type ChallengeType = 'BUTTON' | 'KEYWORD';
export type ChallengeStatus = 'PENDING' | 'PASSED' | 'FAILED';

export type ChallengeConfig = {
  botId: string;
  type: ChallengeType;
  keyword: string | null;
  timeoutSeconds: number;
  kickOnFail: boolean;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ChallengeAttempt = {
  id: string;
  botId: string;
  chatId: string;
  telegramUserId: string;
  status: ChallengeStatus;
  issuedAt: string;
  resolvedAt: string | null;
};

export type SpamConfig = {
  botId: string;
  maxMessagesPerMinute: number;
  maxLinksPerMinute: number;
  maxForwardsPerMinute: number;
  createdAt: string;
  updatedAt: string;
};

export type InfractionAction = 'WARN' | 'MUTE' | 'BAN';
export type SpamEventType = 'MESSAGE' | 'LINK' | 'FORWARD';

export type Infraction = {
  id: string;
  botId: string;
  chatId: string | null;
  telegramUserId: string;
  type: SpamEventType;
  action: InfractionAction;
  messageId: string | null;
  notes: string | null;
  createdAt: string;
};

export type AnnouncementStatus = 'SCHEDULED' | 'SENT' | 'FAILED';

export type Announcement = {
  id: string;
  botId: string;
  chatId: string;
  text: string;
  buttonLabel: string | null;
  buttonUrl: string | null;
  scheduleAt: string;
  repeatIntervalSeconds: number | null;
  pinDurationSeconds: number | null;
  status: AnnouncementStatus;
  lastRunAt: string | null;
  createdAt: string;
};
