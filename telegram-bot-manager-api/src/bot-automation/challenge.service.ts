import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ChallengeStatus, ChallengeType, Prisma } from '@prisma/client';
import { Context } from 'telegraf';
import type { User } from 'telegraf/types';

import { PrismaService } from '../prisma/prisma.service';

type ChallengeTimerKey = `${string}:${string}:${string}`; // botId:chatId:userId

@Injectable()
export class ChallengeService {
  private readonly logger = new Logger(ChallengeService.name);
  private timers = new Map<ChallengeTimerKey, NodeJS.Timeout>();

  constructor(private readonly prisma: PrismaService) {}

  private key(botId: string, chatId: string, userId: string): ChallengeTimerKey {
    return `${botId}:${chatId}:${userId}`;
  }

  private async ensureBotAccess(botId: string, userId: string): Promise<void> {
    const exists = await this.prisma.bot.findFirst({ where: { id: botId, userId } });
    if (!exists) {
      throw new NotFoundException('Bot not found');
    }
  }

  async getConfig(botId: string, userId: string) {
    await this.ensureBotAccess(botId, userId);
    const config = await this.prisma.challengeConfig.findUnique({ where: { botId } });
    return (
      config ?? {
        botId,
        type: ChallengeType.BUTTON,
        keyword: null,
        timeoutSeconds: 60,
        kickOnFail: true,
        enabled: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    );
  }

  async updateConfig(
    botId: string,
    userId: string,
    data: Partial<{
      type: ChallengeType;
      keyword: string | null;
      timeoutSeconds: number;
      kickOnFail: boolean;
      enabled: boolean;
    }>,
  ) {
    await this.ensureBotAccess(botId, userId);
    const payload: Prisma.ChallengeConfigUpsertArgs['create'] = {
      botId,
      type: data.type ?? ChallengeType.BUTTON,
      keyword: data.keyword ?? null,
      timeoutSeconds: data.timeoutSeconds ?? 60,
      kickOnFail: data.kickOnFail ?? true,
      enabled: data.enabled ?? false,
    };

    const updated = await this.prisma.challengeConfig.upsert({
      where: { botId },
      create: payload,
      update: {
        type: payload.type,
        keyword: payload.keyword,
        timeoutSeconds: payload.timeoutSeconds,
        kickOnFail: payload.kickOnFail,
        enabled: payload.enabled,
      },
    });

    return updated;
  }

  async listAttempts(botId: string, userId: string, limit = 20) {
    await this.ensureBotAccess(botId, userId);
    return this.prisma.challengeAttempt.findMany({
      where: { botId },
      orderBy: { issuedAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 50),
    });
  }

  async issueChallenge(
    botId: string,
    chatId: string,
    member: User,
    ctx: Context,
  ): Promise<void> {
    const config = await this.prisma.challengeConfig.findUnique({ where: { botId } });
    if (!config || !config.enabled) return;
    if (member.is_bot) return;
    if (ctx.chat?.type === 'private') return;

    const telegramUserId = String(member.id);
    const attempt = await this.prisma.challengeAttempt.create({
      data: {
        botId,
        chatId,
        telegramUserId,
        status: ChallengeStatus.PENDING,
      },
    });

    const text =
      config.type === ChallengeType.KEYWORD && config.keyword
        ? `Please reply with the keyword "${config.keyword}" within ${config.timeoutSeconds}s to join.`
        : `Welcome! Tap the button below within ${config.timeoutSeconds}s to confirm you're human.`;

    const msg = await ctx.telegram.sendMessage(chatId, text, {
      reply_markup:
        config.type === ChallengeType.BUTTON
          ? {
              inline_keyboard: [
                [
                  {
                    text: 'I am human',
                    callback_data: `challenge:${attempt.id}`,
                  },
                ],
              ],
            }
          : undefined,
    });

    await this.prisma.challengeAttempt.update({
      where: { id: attempt.id },
      data: { messageId: String(msg.message_id) },
    });

    const timer = setTimeout(() => {
      void this.failAttempt(botId, chatId, telegramUserId, config.kickOnFail, ctx);
    }, config.timeoutSeconds * 1000);

    this.timers.set(this.key(botId, chatId, telegramUserId), timer);
  }

  async handleCallback(botId: string, ctx: Context): Promise<boolean> {
    if (!ctx.callbackQuery || !('data' in ctx.callbackQuery)) return false;
    const data = ctx.callbackQuery.data;
    if (!data.startsWith('challenge:')) return false;
    const attemptId = data.split(':')[1];
    const attempt = await this.prisma.challengeAttempt.findUnique({ where: { id: attemptId } });
    if (!attempt || attempt.botId !== botId) return false;

    const userId = String(ctx.from?.id);
    if (userId !== attempt.telegramUserId) {
      await ctx.answerCbQuery('This verification is not for you.', { show_alert: true });
      return true;
    }

    await this.resolveAttempt(attempt, ChallengeStatus.PASSED);
    await ctx.answerCbQuery('Verified!');
    if (attempt.messageId) {
      await ctx.telegram
        .editMessageReplyMarkup(attempt.chatId, Number(attempt.messageId), undefined, undefined)
        .catch(() => undefined);
    }
    return true;
  }

  async handleKeywordReply(botId: string, chatId: string, userId: string, text: string) {
    const config = await this.prisma.challengeConfig.findUnique({ where: { botId } });
    if (!config || !config.enabled || config.type !== ChallengeType.KEYWORD || !config.keyword) {
      return;
    }

    const attempt = await this.prisma.challengeAttempt.findFirst({
      where: { botId, chatId, telegramUserId: userId, status: ChallengeStatus.PENDING },
      orderBy: { issuedAt: 'desc' },
    });
    if (!attempt) return;

    if (text.trim().toLowerCase() === config.keyword.trim().toLowerCase()) {
      await this.resolveAttempt(attempt, ChallengeStatus.PASSED);
    }
  }

  private async resolveAttempt(
    attempt: { id: string; botId: string; chatId: string; telegramUserId: string },
    status: ChallengeStatus,
  ) {
    const key = this.key(attempt.botId, attempt.chatId, attempt.telegramUserId);
    const timer = this.timers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(key);
    }

    await this.prisma.challengeAttempt.update({
      where: { id: attempt.id },
      data: { status, resolvedAt: new Date() },
    });
  }

  private async failAttempt(
    botId: string,
    chatId: string,
    userId: string,
    kickOnFail: boolean,
    ctx: Context,
  ) {
    const attempt = await this.prisma.challengeAttempt.findFirst({
      where: { botId, chatId, telegramUserId: userId, status: ChallengeStatus.PENDING },
      orderBy: { issuedAt: 'desc' },
    });
    if (!attempt) return;

    await this.resolveAttempt(attempt, ChallengeStatus.FAILED);

    if (kickOnFail) {
      await ctx.telegram
        .banChatMember(chatId, Number(userId))
        .catch((err) => this.logger.warn(`Failed to kick user ${userId}: ${err}`));
      await ctx.telegram
        .unbanChatMember(chatId, Number(userId))
        .catch(() => undefined); // temporary kick
    }
  }
}
