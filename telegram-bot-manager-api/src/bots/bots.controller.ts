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

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { BotsService } from './bots.service';
import { CreateBotDto } from './dto/create-bot.dto';
import { UpdateBotDto } from './dto/update-bot.dto';
import { BotResponse, OkResponse } from './bots.types';

@Controller('bots')
@UseGuards(JwtAuthGuard)
export class BotsController {
  constructor(private readonly botsService: BotsService) {}

  @Get()
  findAll(@CurrentUser() user: { userId: string }): Promise<BotResponse[]> {
    return this.botsService.findAll(user.userId);
  }

  @Post()
  create(
    @CurrentUser() user: { userId: string },
    @Body() dto: CreateBotDto,
  ): Promise<BotResponse> {
    return this.botsService.create(user.userId, dto);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: { userId: string },
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<BotResponse> {
    return this.botsService.findOne(id, user.userId);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: { userId: string },
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateBotDto,
  ): Promise<BotResponse> {
    return this.botsService.update(id, user.userId, dto);
  }

  @Post(':id/start')
  start(
    @CurrentUser() user: { userId: string },
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<BotResponse> {
    return this.botsService.start(id, user.userId);
  }

  @Post(':id/stop')
  stop(
    @CurrentUser() user: { userId: string },
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<BotResponse> {
    return this.botsService.stop(id, user.userId);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: { userId: string },
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<OkResponse> {
    return this.botsService.remove(id, user.userId);
  }
}
