import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  DefaultValuePipe,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';

import { SpamService } from '../bot-automation/spam.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UpdateSpamConfigDto } from './dto/update-spam-config.dto';

@Controller('bots/:botId/spam-config')
@UseGuards(JwtAuthGuard)
export class SpamController {
  constructor(private readonly spam: SpamService) {}

  @Get()
  getConfig(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
  ) {
    return this.spam.getConfig(botId, user.userId);
  }

  @Patch()
  updateConfig(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Body() dto: UpdateSpamConfigDto,
  ) {
    return this.spam.updateConfig(botId, user.userId, dto);
  }

  @Get('/infractions')
  listInfractions(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number,
  ) {
    return this.spam.listInfractions(botId, user.userId, limit);
  }
}
