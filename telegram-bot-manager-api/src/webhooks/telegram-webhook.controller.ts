import { Body, Controller, Headers, Param, ParseUUIDPipe, Post } from '@nestjs/common';

import { PollingService } from '../polling/polling.service';
import type { TelegramUpdate } from '../polling/polling.service';

@Controller('webhooks/telegram')
export class TelegramWebhookController {
  constructor(private readonly pollingService: PollingService) {}

  @Post(':botId')
  async handle(
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Headers('x-telegram-bot-api-secret-token')
    secretToken: string | string[] | undefined,
    @Body() update: TelegramUpdate,
  ): Promise<{ ok: true }> {
    const token = Array.isArray(secretToken) ? secretToken[0] : secretToken;
    await this.pollingService.handleWebhookUpdate(botId, token, update);
    return { ok: true };
  }
}
