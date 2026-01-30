import { BotStatus } from '@prisma/client';

export type BotResponse = {
  id: string;
  name: string;
  username: string | null;
  status: BotStatus;
  lastError: string | null;
  welcomeMessage: string | null;
  tokenMasked: string;
  createdAt: Date;
  updatedAt: Date;
};

export type OkResponse = {
  ok: true;
};
