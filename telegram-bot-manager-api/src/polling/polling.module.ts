import { Module } from '@nestjs/common';

import { BotAutomationModule } from '../bot-automation/bot-automation.module';
import { UpdatesStreamModule } from '../updates/updates-stream.module';
import { PollingService } from './polling.service';

@Module({
  imports: [UpdatesStreamModule, BotAutomationModule],
  providers: [PollingService],
  exports: [PollingService],
})
export class PollingModule {}
