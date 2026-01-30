import { ConflictException, NotFoundException } from '@nestjs/common';
import { BotStatus } from '@prisma/client';

import { PollingService } from './polling.service';
import { PrismaService } from '../prisma/prisma.service';
import { UpdatesStreamService } from '../updates/updates-stream.service';
import { BotAutomationService } from '../bot-automation/bot-automation.service';
import { ConfigService } from '@nestjs/config';

// Mock Telegraf to avoid real network calls
const stopMock = jest.fn();
const launchMock = jest.fn();
const deleteWebhookMock = jest.fn();
const getMeMock = jest.fn().mockResolvedValue({ username: 'testbot' });
jest.mock('telegraf', () => {
  return {
    Telegraf: jest.fn().mockImplementation(() => ({
      stop: stopMock,
      launch: launchMock,
      catch: jest.fn(),
      use: jest.fn(),
      telegram: {
        deleteWebhook: deleteWebhookMock,
        getMe: getMeMock,
        setWebhook: jest.fn(),
      },
    })),
  };
});

const prismaMock = {
  bot: {
    findFirst: jest.fn(),
    update: jest.fn(),
    findMany: jest.fn(),
  },
  botUpdate: { create: jest.fn() },
} as unknown as PrismaService;

const configMock = {
  get: jest.fn((key: string) => {
    if (key === 'NODE_ENV') return 'development';
    if (key === 'AUTO_START_BOTS') return false;
    return undefined;
  }),
} as unknown as ConfigService;

const updatesStreamMock = { emit: jest.fn() } as unknown as UpdatesStreamService;
const automationMock = { handleIncomingUpdate: jest.fn() } as unknown as BotAutomationService;

describe('PollingService', () => {
  let service: PollingService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new PollingService(prismaMock, configMock, updatesStreamMock, automationMock);
  });

  it('starts a bot in polling mode', async () => {
    const botRecord = {
      id: 'b1',
      userId: 'u1',
      token: 'token',
      username: null,
      status: BotStatus.STOPPED,
    };
    (prismaMock.bot.findFirst as jest.Mock).mockResolvedValue(botRecord);
    (prismaMock.bot.update as jest.Mock).mockResolvedValue({
      ...botRecord,
      status: BotStatus.RUNNING,
      username: 'testbot',
    });

    const result = await service.start('b1', 'u1');

    expect(prismaMock.bot.update).toHaveBeenCalledWith({
      where: { id: 'b1' },
      data: { status: BotStatus.RUNNING, lastError: null, username: 'testbot' },
    });
    expect(result.status).toBe(BotStatus.RUNNING);
  });

  it('prevents starting a bot that is already active', async () => {
    const botRecord = {
      id: 'b1',
      userId: 'u1',
      token: 'token',
      username: null,
      status: BotStatus.STOPPED,
    };
    (prismaMock.bot.findFirst as jest.Mock).mockResolvedValue(botRecord);
    (prismaMock.bot.update as jest.Mock).mockResolvedValue({
      ...botRecord,
      status: BotStatus.RUNNING,
    });

    await service.start('b1', 'u1');

    await expect(service.start('b1', 'u1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('throws when stopping an unknown bot', async () => {
    (prismaMock.bot.findFirst as jest.Mock).mockResolvedValue(null);
    await expect(service.stop('missing', 'u1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws when stopping a bot already stopped', async () => {
    const botRecord = {
      id: 'b1',
      userId: 'u1',
      status: BotStatus.STOPPED,
    };
    (prismaMock.bot.findFirst as jest.Mock).mockResolvedValue(botRecord);

    await expect(service.stop('b1', 'u1')).rejects.toBeInstanceOf(ConflictException);
  });
});
