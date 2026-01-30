import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BotStatus } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { mapBotToResponse } from './bots.mapper';
import { CreateBotDto } from './dto/create-bot.dto';
import { UpdateBotDto } from './dto/update-bot.dto';
import { BotResponse, OkResponse } from './bots.types';
import { PollingService } from '../polling/polling.service';

@Injectable()
export class BotsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pollingService: PollingService,
  ) {}

  async create(userId: string, dto: CreateBotDto): Promise<BotResponse> {
    const bot = await this.prisma.bot.create({
      data: {
        userId,
        name: dto.name,
        token: dto.token,
        status: BotStatus.STOPPED,
      },
    });

    return mapBotToResponse(bot);
  }

  async findAll(userId: string): Promise<BotResponse[]> {
    const bots = await this.prisma.bot.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return bots.map(mapBotToResponse);
  }

  async findOne(id: string, userId: string): Promise<BotResponse> {
    const bot = await this.prisma.bot.findFirst({ where: { id, userId } });
    if (!bot) {
      throw new NotFoundException('Bot not found');
    }

    return mapBotToResponse(bot);
  }

  async update(id: string, userId: string, dto: UpdateBotDto): Promise<BotResponse> {
    if (!dto.name && !dto.token) {
      throw new BadRequestException('Provide a new name or token to update.');
    }

    const existing = await this.prisma.bot.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new NotFoundException('Bot not found');
    }

    if (dto.token && existing.status === BotStatus.RUNNING) {
      throw new ConflictException('Stop the bot before changing its token.');
    }

    const bot = await this.prisma.bot.update({
      where: { id },
      data: {
        name: dto.name ?? existing.name,
        token: dto.token ?? existing.token,
      },
    });

    return mapBotToResponse(bot);
  }

  async remove(id: string, userId: string): Promise<OkResponse> {
    const existing = await this.prisma.bot.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new NotFoundException('Bot not found');
    }

    if (existing.status === BotStatus.RUNNING) {
      throw new ConflictException('Stop the bot before deleting it.');
    }

    await this.prisma.bot.delete({ where: { id } });
    return { ok: true };
  }

  async start(id: string, userId: string): Promise<BotResponse> {
    const bot = await this.pollingService.start(id, userId);
    return mapBotToResponse(bot);
  }

  async stop(id: string, userId: string): Promise<BotResponse> {
    const bot = await this.pollingService.stop(id, userId);
    return mapBotToResponse(bot);
  }
}
