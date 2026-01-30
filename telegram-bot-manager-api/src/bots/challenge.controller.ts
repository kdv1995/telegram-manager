import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
  Body,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';

import { ChallengeService } from '../bot-automation/challenge.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UpdateChallengeConfigDto } from './dto/update-challenge-config.dto';

@Controller('bots/:botId/challenge')
@UseGuards(JwtAuthGuard)
export class ChallengeController {
  constructor(private readonly challenges: ChallengeService) {}

  @Get()
  getConfig(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
  ) {
    return this.challenges.getConfig(botId, user.userId);
  }

  @Patch()
  updateConfig(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Body() dto: UpdateChallengeConfigDto,
  ) {
    return this.challenges.updateConfig(botId, user.userId, dto);
  }

  @Get('attempts')
  listAttempts(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.challenges.listAttempts(botId, user.userId, limit);
  }
}
