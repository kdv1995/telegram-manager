import { Module } from '@nestjs/common';

import { BotAutomationModule } from '../bot-automation/bot-automation.module';
import { PollingModule } from '../polling/polling.module';
import { AnnouncementsController } from './announcements.controller';
import { BotChatsController } from './bot-chats.controller';
import { BotsController } from './bots.controller';
import { BotsService } from './bots.service';
import { ChallengeController } from './challenge.controller';
import { BotModerationController } from './bot-moderation.controller';
import { SpamController } from './spam.controller';

@Module({
  imports: [PollingModule, BotAutomationModule],
  controllers: [
    BotsController,
    BotModerationController,
    BotChatsController,
    ChallengeController,
    SpamController,
    AnnouncementsController,
  ],
  providers: [BotsService],
  exports: [BotsService],
})
export class BotsModule {}
