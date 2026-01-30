import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { AnnouncementsService } from './announcements.service';
import { BotAutomationService } from './bot-automation.service';
import { ChallengeService } from './challenge.service';
import { SpamService } from './spam.service';

@Module({
  imports: [PrismaModule],
  providers: [
    BotAutomationService,
    ChallengeService,
    SpamService,
    AnnouncementsService,
  ],
  exports: [
    BotAutomationService,
    ChallengeService,
    SpamService,
    AnnouncementsService,
  ],
})
export class BotAutomationModule {}
