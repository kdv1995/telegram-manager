import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AnnouncementStatus, Bot, BotStatus, Prisma } from '@prisma/client';
import { Telegraf } from 'telegraf';
import type { Update as TgUpdate } from 'telegraf/types';

import { AnnouncementsService } from '../bot-automation/announcements.service';
import { BotAutomationService } from '../bot-automation/bot-automation.service';
import { Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { UpdatesStreamService } from '../updates/updates-stream.service';

type StartOptions = {
  force?: boolean;
};

export type TelegramUpdate = TgUpdate;

type ActiveBot = {
  runner: Telegraf;
  mode: 'polling' | 'webhook';
  webhookPath?: string;
};

@Injectable()
export class PollingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PollingService.name);
  private readonly activeBots = new Map<string, ActiveBot>();
  private announcementInterval?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<Env, true>,
    private readonly updatesStream: UpdatesStreamService,
    private readonly botAutomation: BotAutomationService,
    private readonly announcements: AnnouncementsService,
  ) {}

  private useWebhook(): boolean {
    return this.configService.get('NODE_ENV', { infer: true }) === 'production';
  }

  private buildWebhookPath(botId: string): string {
    return `/webhooks/telegram/${botId}`;
  }

  private getWebhookUrl(botId: string): string {
    const baseUrl = this.configService.get('WEBHOOK_BASE_URL', { infer: true });
    if (!baseUrl) {
      throw new BadRequestException(
        'WEBHOOK_BASE_URL is not configured for webhook mode',
      );
    }

    const normalized = baseUrl.endsWith('/')
      ? baseUrl.slice(0, -1)
      : baseUrl;
    return `${normalized}${this.buildWebhookPath(botId)}`;
  }

  private getWebhookSecret(): string | undefined {
    return this.configService.get('WEBHOOK_SECRET_TOKEN', { infer: true });
  }

  async onModuleInit(): Promise<void> {
    const autoStart = this.configService.get('AUTO_START_BOTS', { infer: true });
    if (!autoStart) {
      this.startAnnouncementsLoop();
      return;
    }

    const botsToStart = await this.prisma.bot.findMany({
      where: { status: BotStatus.RUNNING },
    });

    for (const bot of botsToStart) {
      try {
        await this.start(bot.id, bot.userId, { force: true });
      } catch (error) {
        this.logger.error(
          `Failed to auto-start bot ${bot.id}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    this.startAnnouncementsLoop();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.announcementInterval) {
      clearInterval(this.announcementInterval);
    }
    for (const botId of Array.from(this.activeBots.keys())) {
      await this.cleanupActiveBot(botId, 'shutdown');
    }
  }

  async start(botId: string, userId: string, options?: StartOptions): Promise<Bot> {
    const botRecord = await this.prisma.bot.findFirst({
      where: { id: botId, userId },
    });
    if (!botRecord) {
      throw new NotFoundException('Bot not found');
    }

    if (this.activeBots.has(botId)) {
      throw new ConflictException('Bot is already running');
    }

    if (!options?.force && botRecord.status === BotStatus.RUNNING) {
      throw new ConflictException('Bot is already running');
    }

    const mode: ActiveBot['mode'] = this.useWebhook() ? 'webhook' : 'polling';
    const instance = new Telegraf(botRecord.token);
    instance.catch((err) =>
      this.logger.error(
        `Polling error for bot ${botId}`,
        err instanceof Error ? err.stack : String(err),
      ),
    );

    instance.use(async (ctx, next) => {
      await this.persistUpdate(botId, ctx.update);
      await this.botAutomation.handleIncomingUpdate(botId, ctx);
      return next();
    });

    let username = botRecord.username ?? null;

    try {
      const me = await instance.telegram.getMe();
      username = me.username ?? username;

      if (mode === 'webhook') {
        const webhookUrl = this.getWebhookUrl(botId);
        const webhookSecret = this.getWebhookSecret();

        await instance.telegram.setWebhook(webhookUrl, {
          drop_pending_updates: true,
          secret_token: webhookSecret,
        });

        this.activeBots.set(botId, {
          runner: instance,
          mode,
          webhookPath: this.buildWebhookPath(botId),
        });
      } else {
        await instance.telegram
          .deleteWebhook({ drop_pending_updates: true })
          .catch(() => undefined);
        await instance.launch();

        this.activeBots.set(botId, { runner: instance, mode });
      }

      return await this.prisma.bot.update({
        where: { id: botId },
        data: { status: BotStatus.RUNNING, lastError: null, username },
      });
    } catch (error) {
      if (mode === 'webhook') {
        await instance.telegram
          .deleteWebhook({ drop_pending_updates: true })
          .catch(() => undefined);
      }

      await this.safeStop(instance);
      this.activeBots.delete(botId);

      const lastError = this.formatError(error);
      await this.prisma.bot.update({
        where: { id: botId },
        data: { status: BotStatus.ERROR, lastError },
      });

      const reason =
        mode === 'webhook'
          ? 'Unable to start webhook for this bot.'
          : 'Unable to start polling for this bot.';
      throw new BadRequestException(reason);
    }
  }

  async stop(botId: string, userId: string): Promise<Bot> {
    const botRecord = await this.prisma.bot.findFirst({
      where: { id: botId, userId },
    });
    if (!botRecord) {
      throw new NotFoundException('Bot not found');
    }

    const active = this.activeBots.get(botId);
    if (!active && botRecord.status === BotStatus.STOPPED) {
      throw new ConflictException('Bot is already stopped');
    }

    await this.cleanupActiveBot(botId, 'manual stop');

    return this.prisma.bot.update({
      where: { id: botId },
      data: { status: BotStatus.STOPPED },
    });
  }

  async handleWebhookUpdate(
    botId: string,
    providedSecret: string | undefined,
    update: TelegramUpdate,
  ): Promise<void> {
    const active = this.activeBots.get(botId);
    if (!active || active.mode !== 'webhook') {
      throw new NotFoundException('Bot is not running in webhook mode');
    }

    const expectedSecret = this.getWebhookSecret();
    if (expectedSecret && expectedSecret !== providedSecret) {
      throw new ForbiddenException('Invalid webhook secret token');
    }

    await active.runner.handleUpdate(update);
  }

  private async cleanupActiveBot(botId: string, reason?: string): Promise<void> {
    const active = this.activeBots.get(botId);
    if (!active) return;

    if (active.mode === 'webhook') {
      try {
        await active.runner.telegram.deleteWebhook({
          drop_pending_updates: true,
        });
      } catch (error) {
        this.logger.error(
          `Error deleting webhook for bot ${botId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    await this.safeStop(active.runner, reason);
    this.activeBots.delete(botId);
  }

  private async persistUpdate(
    botId: string,
    update: TelegramUpdate,
  ): Promise<void> {
    if (typeof update?.update_id !== 'number') {
      return;
    }

    try {
      const saved = await this.prisma.botUpdate.create({
        data: {
          botId,
          updateId: update.update_id,
          type: this.resolveUpdateType(update),
          payload: update as unknown as Prisma.InputJsonValue,
        },
      });
      this.updatesStream.emit(botId, {
        id: saved.id,
        updateId: saved.updateId,
        type: saved.type,
        payload: saved.payload,
        receivedAt: saved.receivedAt,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return;
      }

      this.logger.error(
        `Failed to store update for bot ${botId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private resolveUpdateType(update: TelegramUpdate): string {
    if ('message' in update) return 'message';
    if ('callback_query' in update) return 'callback_query';
    if ('edited_message' in update) return 'edited_message';
    if ('channel_post' in update) return 'channel_post';
    if ('edited_channel_post' in update) return 'edited_channel_post';
    if ('inline_query' in update) return 'inline_query';
    if ('my_chat_member' in update) return 'my_chat_member';
    if ('chat_member' in update) return 'chat_member';
    return 'unknown';
  }

  private async safeStop(bot: Telegraf, reason?: string): Promise<void> {
    try {
      await bot.stop(reason);
    } catch (error) {
      this.logger.error(
        'Error stopping bot instance',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private formatError(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    if (typeof error === 'string') {
      return error;
    }

    return 'Unknown error';
  }

  private startAnnouncementsLoop(): void {
    if (this.announcementInterval) return;
    this.logger.log('Starting announcements scheduler (15s interval)');
    this.announcementInterval = setInterval(() => {
      void this.dispatchAnnouncements();
    }, 15_000);
  }

  private async dispatchAnnouncements(): Promise<void> {
    const botIds = Array.from(this.activeBots.keys());
    if (botIds.length === 0) {
      this.logger.debug('Announcements tick: no active bots, skipping');
      return;
    }
    const now = new Date();
    const due = await this.announcements.getDueForBots(botIds, now);
    this.logger.debug(
      `Announcements tick: activeBots=${botIds.length} dueAnnouncements=${due.length}`,
    );
    for (const ann of due) {
      this.logger.debug(
        `Announcement due: id=${ann.id} bot=${ann.botId} status=${ann.status} scheduleAt=${ann.scheduleAt.toISOString()} lastRunAt=${ann.lastRunAt?.toISOString() ?? 'null'} repeat=${ann.repeatIntervalSeconds ?? 'null'}`,
      );
    }

    for (const ann of due) {
      if (!this.announcements.shouldRun(ann, now)) {
        this.logger.debug(`Announcement ${ann.id} not eligible to run now, skipping`);
        continue;
      }

      const active = this.activeBots.get(ann.botId);
      if (!active) {
        this.logger.debug(
          `Announcement ${ann.id} bot ${ann.botId} not active, skipping`,
        );
        continue;
      }

      try {
        const res = await active.runner.telegram.sendMessage(ann.chatId, ann.text, {
          reply_markup:
            ann.buttonLabel && ann.buttonUrl
              ? {
                  inline_keyboard: [[{ text: ann.buttonLabel, url: ann.buttonUrl }]],
                }
              : undefined,
        });

        if (ann.pinDurationSeconds) {
          await active.runner.telegram.pinChatMessage(ann.chatId, res.message_id).catch(() => undefined);
          setTimeout(() => {
            void active.runner.telegram.unpinChatMessage(ann.chatId, res.message_id).catch(() => undefined);
          }, ann.pinDurationSeconds * 1000);
        }

        await this.announcements.markResult(
          ann.id,
          AnnouncementStatus.SENT,
          new Date(),
        );
        this.logger.log(
          `Announcement sent: id=${ann.id} bot=${ann.botId} chat=${ann.chatId} messageId=${res.message_id}`,
        );
      } catch (error) {
        await this.announcements.markResult(ann.id, AnnouncementStatus.FAILED, new Date());
        this.logger.warn(
          `Failed to send announcement ${ann.id} for bot ${ann.botId}`,
          error instanceof Error ? error.message : String(error),
        );
      }
    }
  }
}
