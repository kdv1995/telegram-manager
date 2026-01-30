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

import { BotAutomationService } from '../bot-automation/bot-automation.service';
import { ModerationRuleResponse } from '../bot-automation/bot-automation.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateRuleDto } from './dto/create-rule.dto';
import { UpdateRuleDto } from './dto/update-rule.dto';
import { UpdateWelcomeMessageDto } from './dto/update-welcome-message.dto';

@Controller('bots/:botId')
@UseGuards(JwtAuthGuard)
export class BotModerationController {
  constructor(private readonly automation: BotAutomationService) {}

  @Get('rules')
  list(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
  ): Promise<ModerationRuleResponse[]> {
    return this.automation.listRules(botId, user.userId);
  }

  @Post('rules')
  create(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Body() dto: CreateRuleDto,
  ): Promise<ModerationRuleResponse> {
    return this.automation.createRule(botId, user.userId, dto.keyword, dto.action);
  }

  @Patch('rules/:ruleId')
  update(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Param('ruleId', new ParseUUIDPipe({ version: '4' })) ruleId: string,
    @Body() dto: UpdateRuleDto,
  ): Promise<ModerationRuleResponse> {
    return this.automation.updateRule(botId, ruleId, user.userId, {
      keyword: dto.keyword,
      action: dto.action,
    });
  }

  @Delete('rules/:ruleId')
  async remove(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Param('ruleId', new ParseUUIDPipe({ version: '4' })) ruleId: string,
  ): Promise<{ ok: true }> {
    await this.automation.deleteRule(botId, ruleId, user.userId);
    return { ok: true };
  }

  @Patch('welcome-message')
  async updateWelcomeMessage(
    @CurrentUser() user: { userId: string },
    @Param('botId', new ParseUUIDPipe({ version: '4' })) botId: string,
    @Body() dto: UpdateWelcomeMessageDto,
  ): Promise<{ ok: true; welcomeMessage: string | null }> {
    const welcomeMessage = dto.welcomeMessage ?? null;
    await this.automation.updateWelcomeMessage(botId, user.userId, welcomeMessage);
    return { ok: true, welcomeMessage };
  }
}
