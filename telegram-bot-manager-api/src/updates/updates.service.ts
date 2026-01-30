import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { BotUpdateResponse } from './updates.types';

@Injectable()
export class UpdatesService {
  constructor(private readonly prisma: PrismaService) {}

  async assertBotAccess(botId: string, userId: string): Promise<void> {
    const botExists = await this.prisma.bot.findFirst({
      where: { id: botId, userId },
      select: { id: true },
    });

    if (!botExists) {
      throw new NotFoundException('Bot not found');
    }
  }

  toResponse(update: {
    id: string;
    updateId: number;
    type: string;
    payload: unknown;
    receivedAt: Date;
  }): BotUpdateResponse {
    return {
      id: update.id,
      updateId: update.updateId,
      type: update.type,
      payload: update.payload,
      receivedAt: update.receivedAt,
    };
  }

  async list(botId: string, userId: string, limit: number): Promise<BotUpdateResponse[]> {
    await this.assertBotAccess(botId, userId);

    const updates = await this.prisma.botUpdate.findMany({
      where: { botId },
      orderBy: { receivedAt: 'desc' },
      take: limit,
    });

    return updates.map((update) => this.toResponse(update));
  }
}
