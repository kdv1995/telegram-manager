import { ConflictException, NotFoundException } from '@nestjs/common';
import { BotStatus } from '@prisma/client';

import { BotsService } from './bots.service';
import { PollingService } from '../polling/polling.service';
import { PrismaService } from '../prisma/prisma.service';

const prismaMock = {
  bot: {
    create: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
} as unknown as PrismaService;

const pollingMock = {
  start: jest.fn(),
  stop: jest.fn(),
} as unknown as PollingService;

describe('BotsService', () => {
  let service: BotsService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new BotsService(prismaMock, pollingMock);
  });

  it('creates a bot and masks token in response', async () => {
    const created = {
      id: 'b1',
      userId: 'u1',
      name: 'Test Bot',
      token: '12345678abcd',
      status: BotStatus.STOPPED,
      username: null,
      lastError: null,
      welcomeMessage: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    (prismaMock.bot.create as jest.Mock).mockResolvedValue(created);

    const result = await service.create('u1', { name: 'Test Bot', token: created.token });

    expect(result.tokenMasked).toBe('1234...abcd');
    expect(prismaMock.bot.create).toHaveBeenCalled();
  });

  it('throws when updating token of a running bot', async () => {
    const existing = {
      id: 'b1',
      userId: 'u1',
      name: 'Bot',
      token: 'token',
      status: BotStatus.RUNNING,
    };
    (prismaMock.bot.findFirst as jest.Mock).mockResolvedValue(existing);

    await expect(
      service.update('b1', 'u1', { token: 'new-token' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('throws when bot not found on update', async () => {
    (prismaMock.bot.findFirst as jest.Mock).mockResolvedValue(null);
    await expect(service.update('missing', 'u1', { name: 'x' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('delegates start to polling service', async () => {
    const bot = { id: 'b1' };
    (pollingMock.start as jest.Mock).mockResolvedValue(bot);

    const result = await service.start('b1', 'u1');

    expect(pollingMock.start).toHaveBeenCalledWith('b1', 'u1');
    expect(result.id).toBe('b1');
  });
});
