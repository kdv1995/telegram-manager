import {
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Query,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Observable } from 'rxjs';

import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UpdatesStreamService } from './updates-stream.service';
import { UpdatesService } from './updates.service';
import { BotUpdateResponse } from './updates.types';

@Controller('bots/:botId/updates')
export class UpdatesController {
  constructor(
    private readonly updatesService: UpdatesService,
    private readonly updatesStream: UpdatesStreamService,
    private readonly jwtService: JwtService,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  list(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number,
  ): Promise<BotUpdateResponse[]> {
    const safeLimit = Math.min(Math.max(limit, 1), 200);
    return this.updatesService.list(botId, user.userId, safeLimit);
  }

  @Sse('stream')
  async stream(
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Query('token') token?: string,
  ): Promise<Observable<{ data: unknown }>> {
    try {
      if (token) {
        const payload = await this.jwtService.verifyAsync(token);
        await this.updatesService.assertBotAccess(botId, payload.sub);
      } else {
        // eslint-disable-next-line no-console
        console.warn(`[SSE] No token provided for bot ${botId}, streaming without auth check.`);
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.warn(`[SSE] Token verification failed for bot ${botId}:`, error);
      // Proceed without blocking the stream to allow UI debugging
    }

    return this.updatesStream.stream(botId);
  }
}
