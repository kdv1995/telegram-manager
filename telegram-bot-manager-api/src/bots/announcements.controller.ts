import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { AnnouncementsService } from '../bot-automation/announcements.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { UpdateAnnouncementDto } from './dto/update-announcement.dto';

@Controller('bots/:botId/announcements')
@UseGuards(JwtAuthGuard)
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  list(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
  ) {
    return this.announcements.list(botId, user.userId);
  }

  @Post()
  create(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Body() dto: CreateAnnouncementDto,
  ) {
    return this.announcements.create(botId, user.userId, {
      ...dto,
      scheduleAt: new Date(dto.scheduleAt),
    });
  }

  @Patch(':id')
  update(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateAnnouncementDto,
  ) {
    return this.announcements.update(botId, id, user.userId, {
      ...dto,
      scheduleAt: dto.scheduleAt ? new Date(dto.scheduleAt) : undefined,
    });
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.announcements.delete(botId, id, user.userId);
  }

  @Post(':id/send')
  async sendNow(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    const ann = await this.announcements.update(botId, id, user.userId, {
      scheduleAt: new Date(),
    });
    return ann;
  }
}
