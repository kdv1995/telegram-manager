import { Bot } from '@prisma/client';

import { BotResponse } from './bots.types';

export function maskToken(token: string): string {
  if (!token) {
    return '';
  }

  if (token.length <= 8) {
    return `${token[0] ?? ''}***${token[token.length - 1] ?? ''}`;
  }

  const prefix = token.slice(0, 4);
  const suffix = token.slice(-4);
  return `${prefix}...${suffix}`;
}

export function mapBotToResponse(bot: Bot): BotResponse {
  return {
    id: bot.id,
    name: bot.name,
    username: bot.username,
    status: bot.status,
    lastError: bot.lastError,
    welcomeMessage: bot.welcomeMessage ?? null,
    tokenMasked: maskToken(bot.token),
    createdAt: bot.createdAt,
    updatedAt: bot.updatedAt,
  };
}
