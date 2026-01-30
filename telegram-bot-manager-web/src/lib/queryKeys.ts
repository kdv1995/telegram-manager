export const queryKeys = {
  bots: ['bots'] as const,
  bot: (id: string) => ['bot', id] as const,
  updates: (id: string, limit?: number) => ['updates', id, limit ?? 'default'] as const,
  rules: (id: string) => ['rules', id] as const,
  chats: (id: string) => ['chats', id] as const,
  chatMembers: (botId: string, chatId: string) => ['chat-members', botId, chatId] as const,
  challengeConfig: (id: string) => ['challenge-config', id] as const,
  challengeAttempts: (id: string) => ['challenge-attempts', id] as const,
  spamConfig: (id: string) => ['spam-config', id] as const,
  infractions: (id: string) => ['infractions', id] as const,
  announcements: (id: string) => ['announcements', id] as const,
};
