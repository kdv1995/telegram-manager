import { Module } from '@nestjs/common';

import { PollingModule } from '../polling/polling.module';
import { TelegramWebhookController } from './telegram-webhook.controller';

@Module({
  imports: [PollingModule],
  controllers: [TelegramWebhookController],
})
export class WebhooksModule {}
