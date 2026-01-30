import { Injectable, NotFoundException } from '@nestjs/common';
import { AnnouncementStatus, Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

type CreateAnnouncementInput = {
  chatId: string;
  text: string;
  buttonLabel?: string | null;
  buttonUrl?: string | null;
  scheduleAt: Date;
  repeatIntervalSeconds?: number | null;
  pinDurationSeconds?: number | null;
};

@Injectable()
export class AnnouncementsService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureBotAccess(botId: string, userId: string) {
    const exists = await this.prisma.bot.findFirst({ where: { id: botId, userId } });
    if (!exists) {
      throw new NotFoundException('Bot not found');
    }
  }

  async list(botId: string, userId: string) {
    await this.ensureBotAccess(botId, userId);
    return this.prisma.announcement.findMany({
      where: { botId },
      orderBy: { scheduleAt: 'asc' },
    });
  }

  async create(botId: string, userId: string, input: CreateAnnouncementInput) {
    await this.ensureBotAccess(botId, userId);
    return this.prisma.announcement.create({
      data: {
        botId,
        chatId: input.chatId,
        text: input.text,
        buttonLabel: input.buttonLabel ?? null,
        buttonUrl: input.buttonUrl ?? null,
        scheduleAt: input.scheduleAt,
        repeatIntervalSeconds: input.repeatIntervalSeconds ?? null,
        pinDurationSeconds: input.pinDurationSeconds ?? null,
      },
    });
  }

  async update(
    botId: string,
    announcementId: string,
    userId: string,
    input: Partial<CreateAnnouncementInput>,
  ) {
    await this.ensureBotAccess(botId, userId);
    return this.prisma.announcement.update({
      where: { id: announcementId },
      data: {
        chatId: input.chatId,
        text: input.text,
        buttonLabel: input.buttonLabel,
        buttonUrl: input.buttonUrl,
        scheduleAt: input.scheduleAt,
        repeatIntervalSeconds: input.repeatIntervalSeconds,
        pinDurationSeconds: input.pinDurationSeconds,
      },
    });
  }

  async delete(botId: string, announcementId: string, userId: string) {
    await this.ensureBotAccess(botId, userId);
    await this.prisma.announcement.delete({ where: { id: announcementId } });
    return { ok: true };
  }

  async markResult(
    announcementId: string,
    status: AnnouncementStatus,
    lastRunAt: Date,
  ) {
    return this.prisma.announcement.update({
      where: { id: announcementId },
      data: { status, lastRunAt },
    });
  }

  async getDueForBots(botIds: string[], now: Date) {
    if (botIds.length === 0) return [];
    return this.prisma.announcement.findMany({
      where: {
        botId: { in: botIds },
        OR: [
          {
            status: AnnouncementStatus.SCHEDULED,
            scheduleAt: { lte: now },
          },
          {
            repeatIntervalSeconds: { not: null },
            lastRunAt: { not: null },
            status: AnnouncementStatus.SENT,
            scheduleAt: { lte: now },
            // checked later
          },
        ],
      },
    });
  }

  shouldRun(ann: {
    scheduleAt: Date;
    repeatIntervalSeconds: number | null;
    lastRunAt: Date | null;
    status: AnnouncementStatus;
  }, now: Date): boolean {
    if (ann.repeatIntervalSeconds) {
      if (!ann.lastRunAt) return now >= ann.scheduleAt;
      return (
        now.getTime() >=
        ann.lastRunAt.getTime() + ann.repeatIntervalSeconds * 1000
      );
    }
    return ann.status === AnnouncementStatus.SCHEDULED && now >= ann.scheduleAt;
  }
}
