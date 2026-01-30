import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ChatMemberStatus, InfractionAction, Prisma, SpamEventType } from '@prisma/client';
import { Context } from 'telegraf';

import { PrismaService } from '../prisma/prisma.service';

type Counter = { timestamps: number[] };
type UserCounters = {
  messages: Counter;
  links: Counter;
  forwards: Counter;
};

@Injectable()
export class SpamService {
  private readonly logger = new Logger(SpamService.name);
  private counters = new Map<string, Map<string, UserCounters>>(); // botId -> userId -> counters

  constructor(private readonly prisma: PrismaService) {}

  private nowMs() {
    return Date.now();
  }

  private ensureMap(botId: string, userId: string): UserCounters {
    let botMap = this.counters.get(botId);
    if (!botMap) {
      botMap = new Map();
      this.counters.set(botId, botMap);
    }
    let counters = botMap.get(userId);
    if (!counters) {
      counters = {
        messages: { timestamps: [] },
        links: { timestamps: [] },
        forwards: { timestamps: [] },
      };
      botMap.set(userId, counters);
    }
    return counters;
  }

  private prune(counter: Counter): number {
    const cutoff = this.nowMs() - 60_000;
    counter.timestamps = counter.timestamps.filter((t) => t >= cutoff);
    return counter.timestamps.length;
  }

  private record(counter: Counter) {
    counter.timestamps.push(this.nowMs());
    return this.prune(counter);
  }

  private async ensureBotAccess(botId: string, userId: string): Promise<void> {
    const exists = await this.prisma.bot.findFirst({ where: { id: botId, userId } });
    if (!exists) {
      throw new NotFoundException('Bot not found');
    }
  }

  async getConfig(botId: string, userId: string) {
    await this.ensureBotAccess(botId, userId);
    const cfg = await this.prisma.spamConfig.findUnique({ where: { botId } });
    return (
      cfg ?? {
        botId,
        maxMessagesPerMinute: 20,
        maxLinksPerMinute: 5,
        maxForwardsPerMinute: 5,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    );
  }

  async updateConfig(
    botId: string,
    userId: string,
    data: Partial<{
      maxMessagesPerMinute: number;
      maxLinksPerMinute: number;
      maxForwardsPerMinute: number;
    }>,
  ) {
    await this.ensureBotAccess(botId, userId);
    const create: Prisma.SpamConfigCreateInput = {
      bot: { connect: { id: botId } },
      maxMessagesPerMinute: data.maxMessagesPerMinute ?? 20,
      maxLinksPerMinute: data.maxLinksPerMinute ?? 5,
      maxForwardsPerMinute: data.maxForwardsPerMinute ?? 5,
    };
    const updated = await this.prisma.spamConfig.upsert({
      where: { botId },
      create,
      update: {
        maxMessagesPerMinute: create.maxMessagesPerMinute,
        maxLinksPerMinute: create.maxLinksPerMinute,
        maxForwardsPerMinute: create.maxForwardsPerMinute,
      },
    });
    return updated;
  }

  async listInfractions(botId: string, userId: string, limit = 50) {
    await this.ensureBotAccess(botId, userId);
    return this.prisma.infraction.findMany({
      where: { botId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 200),
    });
  }

  async handleMessage(botId: string, chatId: string, ctx: Context): Promise<void> {
    const message = ctx.message as any;
    if (!message || ctx.chat?.type === 'private') return;
    const from = ctx.from;
    if (!from || from.is_bot) return;

    const userId = String(from.id);
    const counters = this.ensureMap(botId, userId);
    const config =
      (await this.prisma.spamConfig.findUnique({ where: { botId } })) ??
      ({
        maxMessagesPerMinute: 20,
        maxLinksPerMinute: 5,
        maxForwardsPerMinute: 5,
      } as const);

    const isForward = Boolean(message.forward_from || message.forward_from_chat);
    const linkRegex = /(https?:\/\/|t\.me\/|www\.)/i;
    const hasLink =
      typeof message.text === 'string' && linkRegex.test(message.text) ? true : false;

    const msgCount = this.record(counters.messages);
    const linkCount = hasLink ? this.record(counters.links) : this.prune(counters.links);
    const fwdCount = isForward ? this.record(counters.forwards) : this.prune(counters.forwards);

    if (msgCount > config.maxMessagesPerMinute) {
      await this.flag(botId, chatId, userId, ctx, SpamEventType.MESSAGE, message);
      return;
    }
    if (hasLink && linkCount > config.maxLinksPerMinute) {
      await this.flag(botId, chatId, userId, ctx, SpamEventType.LINK, message);
      return;
    }
    if (isForward && fwdCount > config.maxForwardsPerMinute) {
      await this.flag(botId, chatId, userId, ctx, SpamEventType.FORWARD, message);
    }
  }

  private async flag(
    botId: string,
    chatId: string,
    userId: string,
    ctx: Context,
    type: SpamEventType,
    message: any,
  ) {
    const recentInfractions = await this.prisma.infraction.count({
      where: {
        botId,
        telegramUserId: userId,
        createdAt: { gte: new Date(Date.now() - 6 * 60 * 60 * 1000) },
      },
    });

    let action: InfractionAction = InfractionAction.WARN;
    if (recentInfractions >= 2) {
      action = InfractionAction.BAN;
    } else if (recentInfractions >= 1) {
      action = InfractionAction.MUTE;
    }

    await this.applyAction(action, chatId, userId, ctx, message);

    await this.prisma.infraction.create({
      data: {
        botId,
        chatId,
        telegramUserId: userId,
        type,
        action,
        messageId: message?.message_id ? String(message.message_id) : null,
      },
    });
  }

  private async applyAction(
    action: InfractionAction,
    chatId: string,
    userId: string,
    ctx: Context,
    message: any,
  ) {
    const reason =
      action === InfractionAction.WARN
        ? 'Please slow down—messages are throttled.'
        : action === InfractionAction.MUTE
          ? 'Muted for spam. You can send messages again soon.'
          : 'Banned for repeated spam.';

    if (message?.message_id) {
      await ctx.telegram
        .deleteMessage(chatId, message.message_id)
        .catch(() => undefined);
    }

    if (action === InfractionAction.WARN) {
      await ctx.telegram
        .sendMessage(chatId, reason, {
          reply_parameters: message?.message_id
            ? { message_id: message.message_id }
            : undefined,
        })
        .catch(() => undefined);
      return;
    }

    if (action === InfractionAction.MUTE) {
      const until = Math.floor(Date.now() / 1000) + 10 * 60;
      await ctx.telegram
        .restrictChatMember(chatId, Number(userId), {
          permissions: {
            can_send_messages: false,
            can_send_audios: false,
            can_send_documents: false,
            can_send_photos: false,
            can_send_videos: false,
            can_send_video_notes: false,
            can_send_voice_notes: false,
            can_send_polls: false,
            can_send_other_messages: false,
            can_add_web_page_previews: false,
          },
          until_date: until,
          use_independent_chat_permissions: true,
        })
        .catch((err) => this.logger.warn(`mute failed ${err}`));
      await ctx.telegram
        .sendMessage(chatId, reason)
        .catch(() => undefined);
      return;
    }

    if (action === InfractionAction.BAN) {
      await ctx.telegram.banChatMember(chatId, Number(userId)).catch(() => undefined);
      await ctx.telegram.sendMessage(chatId, reason).catch(() => undefined);
    }
  }
}
