import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';

import { BotAutomationService } from '../bot-automation/bot-automation.service';
import { BotChatMemberResponse, BotChatResponse } from '../bot-automation/bot-automation.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ModerateMemberDto } from './dto/moderate-member.dto';

@Controller('bots/:botId/chats')
@UseGuards(JwtAuthGuard)
export class BotChatsController {
  constructor(private readonly automation: BotAutomationService) {}

  @Get()
  listChats(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
  ): Promise<BotChatResponse[]> {
    return this.automation.listChats(botId, user.userId);
  }

  @Get(':chatId/members')
  listMembers(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Param('chatId') chatId: string,
  ): Promise<BotChatMemberResponse[]> {
    return this.automation.listMembers(botId, chatId, user.userId);
  }

  @Post(':chatId/members/:memberId/moderate')
  async moderateMember(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Param('chatId') chatId: string,
    @Param('memberId') memberId: string,
    @Body() dto: ModerateMemberDto,
  ): Promise<{ ok: true }> {
    await this.automation.moderateMember(botId, chatId, memberId, dto.action, user.userId);
    return { ok: true };
  }
}
