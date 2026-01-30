import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  Bot,
  BotChat,
  ChatMemberStatus,
  ModerationAction,
  Prisma,
} from '@prisma/client';
import { Context, Telegram } from 'telegraf';
import type { Chat, Update as TelegramUpdate, User } from 'telegraf/types';

import { PrismaService } from '../prisma/prisma.service';
import {
  BotChatMemberResponse,
  BotChatResponse,
  ModerationRuleResponse,
} from './bot-automation.types';
import { ChallengeService } from './challenge.service';
import { ModerateMemberAction } from './moderation.types';
import { SpamService } from './spam.service';

@Injectable()
export class BotAutomationService {
  private readonly logger = new Logger(BotAutomationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly challenges: ChallengeService,
    private readonly spam: SpamService,
  ) {}

  private normalizeKeyword(keyword: string): string {
    return keyword.trim().toLowerCase();
  }

  private async getBotOrThrow(botId: string, userId?: string): Promise<Bot> {
    const bot = await this.prisma.bot.findFirst({
      where: { id: botId, ...(userId ? { userId } : {}) },
    });

    if (!bot) {
      throw new NotFoundException('Bot not found');
    }

    return bot;
  }

  private async upsertChat(botId: string, chat: Chat): Promise<BotChat> {
    const chatId = String(chat.id);
    const title =
      'title' in chat
        ? chat.title
        : 'username' in chat
          ? chat.username
          : 'first_name' in chat
            ? chat.first_name
            : null;

    return this.prisma.botChat.upsert({
      where: { botId_chatId: { botId, chatId } },
      create: {
        botId,
        chatId,
        title,
        type: chat.type,
      },
      update: {
        title,
        type: chat.type,
        lastActivityAt: new Date(),
      },
    });
  }

  private async upsertMember(
    botChatId: string,
    user: User,
    overrides?: Partial<{
      status: ChatMemberStatus;
      joinedAt: Date | null;
      leftAt: Date | null;
    }>,
  ): Promise<void> {
    const telegramUserId = String(user.id);
    const baseData = {
      username: user.username ?? null,
      firstName: user.first_name ?? null,
      lastName: user.last_name ?? null,
      lastSeenAt: new Date(),
      status: overrides?.status ?? ChatMemberStatus.MEMBER,
      joinedAt: overrides?.joinedAt ?? undefined,
      leftAt: overrides?.leftAt ?? undefined,
    };

    await this.prisma.botChatMember.upsert({
      where: { botChatId_telegramUserId: { botChatId, telegramUserId } },
      create: {
        botChatId,
        telegramUserId,
        ...baseData,
      },
      update: baseData,
    });
  }

  async handleIncomingUpdate(botId: string, ctx: Context): Promise<void> {
    if (ctx.callbackQuery) {
      const handled = await this.challenges.handleCallback(botId, ctx);
      if (handled) return;
    }

    const chat = ctx.chat;
    if (!chat) return;

    try {
      const bot = await this.getBotOrThrow(botId);
      const chatRecord = await this.upsertChat(botId, chat as Chat);

      if (ctx.from) {
        await this.upsertMember(chatRecord.id, ctx.from);
      }

      const newMembers = await this.captureMembershipChanges(chatRecord.id, ctx);
      if (newMembers.length > 0) {
        for (const member of newMembers) {
          await this.challenges.issueChallenge(botId, chatRecord.chatId, member, ctx);
        }
      }

      await this.spam.handleMessage(botId, chatRecord.chatId, ctx);

      if ('text' in (ctx.message ?? {}) && typeof (ctx.message as any).text === 'string') {
        await this.challenges.handleKeywordReply(
          botId,
          chatRecord.chatId,
          String(ctx.from?.id ?? ''),
          (ctx.message as any).text,
        );
      }

      await this.applyRules(bot, chatRecord, ctx);
      await this.maybeSendWelcome(bot, ctx);
    } catch (error) {
      this.logger.error(
        `Failed to handle update for bot ${botId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async captureMembershipChanges(
    botChatId: string,
    ctx: Context,
  ): Promise<User[]> {
    const newMembers: User[] = [];
    const message = ctx.message;
    if (message && 'new_chat_members' in message && message.new_chat_members) {
      for (const member of message.new_chat_members) {
        if (member.is_bot) continue;
        await this.upsertMember(botChatId, member, {
          status: ChatMemberStatus.MEMBER,
          joinedAt: new Date(),
        });
        newMembers.push(member);
      }
    }

    if (message && 'left_chat_member' in message && message.left_chat_member) {
      await this.upsertMember(botChatId, message.left_chat_member, {
        status: ChatMemberStatus.LEFT,
        leftAt: new Date(),
      });
    }

    const chatMemberUpdate: { new_chat_member?: { status: string; user: User } } | undefined = (
      ctx.update as any
    )?.chat_member;
    if (chatMemberUpdate?.new_chat_member) {
      const status = this.mapChatMemberStatus(chatMemberUpdate.new_chat_member.status);
      await this.upsertMember(botChatId, chatMemberUpdate.new_chat_member.user, {
        status,
        leftAt:
          status === ChatMemberStatus.LEFT || status === ChatMemberStatus.KICKED
            ? new Date()
            : null,
      });
      if (!chatMemberUpdate.new_chat_member.user.is_bot) {
        newMembers.push(chatMemberUpdate.new_chat_member.user);
      }
    }

    return newMembers;
  }

  private mapChatMemberStatus(status: string): ChatMemberStatus {
    switch (status) {
      case 'creator':
      case 'administrator':
        return ChatMemberStatus.ADMINISTRATOR;
      case 'restricted':
        return ChatMemberStatus.RESTRICTED;
      case 'kicked':
        return ChatMemberStatus.KICKED;
      case 'left':
        return ChatMemberStatus.LEFT;
      default:
        return ChatMemberStatus.MEMBER;
    }
  }

  private async applyRules(bot: Bot, chatRecord: BotChat, ctx: Context): Promise<void> {
    const messageText =
      ('text' in (ctx.message ?? {}) && (ctx.message as any).text) ||
      ('caption' in (ctx.message ?? {}) && (ctx.message as any).caption);
    if (!messageText) return;

    if (ctx.chat?.type === 'private') return;

    const normalized = messageText.toLowerCase();
    const messageId =
      ('message_id' in (ctx.message ?? {}) && (ctx.message as any).message_id) ||
      undefined;
    const rules = await this.prisma.moderationRule.findMany({
      where: { botId: bot.id },
      orderBy: { createdAt: 'desc' },
    });
    const match = rules.find((rule) => normalized.includes(rule.keyword));
    if (!match) return;

    const offender = ctx.from;
    const chatId = ctx.chat?.id;
    if (!offender || offender.is_bot || !chatId) return;

    try {
      await this.performRuleAction(
        match.action,
        ctx.telegram,
        String(chatId),
        offender,
        messageId,
      );

      if (match.action === ModerationAction.BAN) {
        await this.upsertMember(chatRecord.id, offender, {
          status: ChatMemberStatus.KICKED,
          leftAt: new Date(),
        });
      }

      if (match.action === ModerationAction.RESTRICT) {
        await this.upsertMember(chatRecord.id, offender, {
          status: ChatMemberStatus.RESTRICTED,
        });
      }
    } catch (error) {
      this.logger.warn(
        `Failed to apply rule ${match.id} for bot ${bot.id}`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private async performRuleAction(
    action: ModerationAction,
    telegram: Telegram,
    chatId: string | number,
    offender: User,
    messageId?: number,
  ): Promise<void> {
    const userId = offender.id;
    if (action === ModerationAction.DELETE_MESSAGE) {
      if (messageId) {
        await telegram.deleteMessage(chatId, messageId);
      }
      return;
    }

    if (action === ModerationAction.BAN) {
      await telegram.banChatMember(chatId, userId, undefined, { revoke_messages: true });
      if (messageId) {
        await telegram.deleteMessage(chatId, messageId).catch(() => undefined);
      }
      return;
    }

    if (action === ModerationAction.RESTRICT) {
      await telegram.restrictChatMember(chatId, userId, {
        permissions: {
          can_send_messages: false,
          can_send_audios: false,
          can_send_documents: false,
          can_send_photos: false,
          can_send_videos: false,
          can_send_video_notes: false,
          can_send_voice_notes: false,
          can_send_polls: false,
          can_send_other_messages: false,
          can_add_web_page_previews: false,
        },
        use_independent_chat_permissions: true,
      });
      if (messageId) {
        await telegram.deleteMessage(chatId, messageId).catch(() => undefined);
      }
    }
  }

  private async maybeSendWelcome(bot: Bot, ctx: Context): Promise<void> {
    if (!bot.welcomeMessage) return;

    const chat = ctx.chat;
    if (!chat || chat.type === 'private') return;

    const newMembersFromMessage = (ctx.message as any)?.new_chat_members as User[] | undefined;
    const newMemberFromUpdate =
      (ctx.update as any)?.chat_member?.new_chat_member?.user as User | undefined;

    const candidates = [
      ...(Array.isArray(newMembersFromMessage) ? newMembersFromMessage : []),
      ...(newMemberFromUpdate ? [newMemberFromUpdate] : []),
    ];

    const uniqueMembers = candidates.filter(
      (m, idx, arr) => !m.is_bot && arr.findIndex((x) => x.id === m.id) === idx,
    );
    if (uniqueMembers.length === 0) return;

    for (const member of uniqueMembers) {
      try {
        const name =
          member.first_name ??
          member.username ??
          ([member.first_name, member.last_name].filter(Boolean).join(' ') || 'there');
        const text = bot.welcomeMessage.replace('{name}', name);
        await ctx.telegram.sendMessage(chat.id, text);
      } catch (error) {
        this.logger.warn(
          `Failed to send welcome message in chat ${chat.id} for member ${member.id}`,
          error instanceof Error ? error.message : String(error),
        );
      }
    }
  }

  async listRules(botId: string, userId: string): Promise<ModerationRuleResponse[]> {
    await this.getBotOrThrow(botId, userId);
    const rules = await this.prisma.moderationRule.findMany({
      where: { botId },
      orderBy: { createdAt: 'desc' },
    });

    return rules.map((rule) => ({
      id: rule.id,
      keyword: rule.keyword,
      action: rule.action,
      createdAt: rule.createdAt,
    }));
  }

  async createRule(
    botId: string,
    userId: string,
    keyword: string,
    action: ModerationAction,
  ): Promise<ModerationRuleResponse> {
    await this.getBotOrThrow(botId, userId);
    const normalized = this.normalizeKeyword(keyword);

    try {
      const rule = await this.prisma.moderationRule.create({
        data: { botId, keyword: normalized, action },
      });

      return {
        id: rule.id,
        keyword: rule.keyword,
        action: rule.action,
        createdAt: rule.createdAt,
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A rule with this keyword already exists for this bot.');
      }
      throw error;
    }
  }

  async updateRule(
    botId: string,
    ruleId: string,
    userId: string,
    updates: Partial<{ keyword: string; action: ModerationAction }>,
  ): Promise<ModerationRuleResponse> {
    await this.getBotOrThrow(botId, userId);

    const rule = await this.prisma.moderationRule.findFirst({
      where: { id: ruleId, botId },
    });
    if (!rule) {
      throw new NotFoundException('Rule not found');
    }

    try {
      const updated = await this.prisma.moderationRule.update({
        where: { id: ruleId },
        data: {
          keyword:
            typeof updates.keyword === 'string'
              ? this.normalizeKeyword(updates.keyword)
              : rule.keyword,
          action: updates.action ?? rule.action,
        },
      });

      return {
        id: updated.id,
        keyword: updated.keyword,
        action: updated.action,
        createdAt: updated.createdAt,
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A rule with this keyword already exists for this bot.');
      }
      throw error;
    }
  }

  async deleteRule(botId: string, ruleId: string, userId: string): Promise<void> {
    await this.getBotOrThrow(botId, userId);
    const rule = await this.prisma.moderationRule.findFirst({
      where: { id: ruleId, botId },
    });
    if (!rule) {
      throw new NotFoundException('Rule not found');
    }

    await this.prisma.moderationRule.delete({ where: { id: ruleId } });
  }

  async updateWelcomeMessage(
    botId: string,
    userId: string,
    welcomeMessage: string | null,
  ): Promise<void> {
    await this.getBotOrThrow(botId, userId);
    await this.prisma.bot.update({
      where: { id: botId },
      data: { welcomeMessage },
    });
  }

  async listChats(botId: string, userId: string): Promise<BotChatResponse[]> {
    await this.getBotOrThrow(botId, userId);
    const chats = await this.prisma.botChat.findMany({
      where: { botId },
      orderBy: { lastActivityAt: 'desc' },
      include: { _count: { select: { members: true } } },
    });

    return chats.map((chat) => ({
      chatId: chat.chatId,
      title: chat.title,
      type: chat.type,
      lastActivityAt: chat.lastActivityAt,
      memberCount: chat._count.members,
    }));
  }

  async listMembers(
    botId: string,
    chatId: string,
    userId: string,
  ): Promise<BotChatMemberResponse[]> {
    await this.getBotOrThrow(botId, userId);
    const chat = await this.prisma.botChat.findFirst({
      where: { botId, chatId },
      select: { id: true },
    });

    if (!chat) {
      throw new NotFoundException('Chat not found for this bot');
    }

    const members = await this.prisma.botChatMember.findMany({
      where: { botChatId: chat.id },
      orderBy: { lastSeenAt: 'desc' },
    });

    return members.map((member) => ({
      id: member.id,
      telegramUserId: member.telegramUserId,
      username: member.username,
      firstName: member.firstName,
      lastName: member.lastName,
      status: member.status,
      lastSeenAt: member.lastSeenAt,
      joinedAt: member.joinedAt,
      leftAt: member.leftAt,
    }));
  }

  async moderateMember(
    botId: string,
    chatId: string,
    memberId: string,
    action: ModerateMemberAction,
    userId: string,
  ): Promise<void> {
    const bot = await this.getBotOrThrow(botId, userId);
    const chat = await this.prisma.botChat.findFirst({
      where: { botId, chatId },
      select: { id: true },
    });

    if (!chat) {
      throw new NotFoundException('Chat not found for this bot');
    }

    const telegram = new Telegram(bot.token);
    const chatIdentifier = chatId;

    if (action === ModerateMemberAction.BAN) {
      await telegram.banChatMember(chatIdentifier, Number(memberId), undefined, {
        revoke_messages: true,
      });
      await this.prisma.botChatMember.upsert({
        where: { botChatId_telegramUserId: { botChatId: chat.id, telegramUserId: memberId } },
        create: {
          botChatId: chat.id,
          telegramUserId: memberId,
          status: ChatMemberStatus.KICKED,
          lastSeenAt: new Date(),
          leftAt: new Date(),
        },
        update: { status: ChatMemberStatus.KICKED, leftAt: new Date(), lastSeenAt: new Date() },
      });
      return;
    }

    if (action === ModerateMemberAction.UNBAN) {
      await telegram.unbanChatMember(chatIdentifier, Number(memberId));
      await this.prisma.botChatMember.upsert({
        where: { botChatId_telegramUserId: { botChatId: chat.id, telegramUserId: memberId } },
        create: {
          botChatId: chat.id,
          telegramUserId: memberId,
          status: ChatMemberStatus.LEFT,
          lastSeenAt: new Date(),
          leftAt: new Date(),
        },
        update: { status: ChatMemberStatus.LEFT, lastSeenAt: new Date() },
      });
      return;
    }

    if (action === ModerateMemberAction.MUTE) {
      await telegram.restrictChatMember(chatIdentifier, Number(memberId), {
        permissions: {
          can_send_messages: false,
          can_send_audios: false,
          can_send_documents: false,
          can_send_photos: false,
          can_send_videos: false,
          can_send_video_notes: false,
          can_send_voice_notes: false,
          can_send_polls: false,
          can_send_other_messages: false,
          can_add_web_page_previews: false,
        },
        use_independent_chat_permissions: true,
      });
      await this.prisma.botChatMember.upsert({
        where: { botChatId_telegramUserId: { botChatId: chat.id, telegramUserId: memberId } },
        create: {
          botChatId: chat.id,
          telegramUserId: memberId,
          status: ChatMemberStatus.RESTRICTED,
          lastSeenAt: new Date(),
        },
        update: { status: ChatMemberStatus.RESTRICTED, lastSeenAt: new Date() },
      });
      return;
    }

    if (action === ModerateMemberAction.UNMUTE) {
      await telegram.restrictChatMember(chatIdentifier, Number(memberId), {
        permissions: {
          can_send_messages: true,
          can_send_audios: true,
          can_send_documents: true,
          can_send_photos: true,
          can_send_videos: true,
          can_send_video_notes: true,
          can_send_voice_notes: true,
          can_send_polls: true,
          can_send_other_messages: true,
          can_add_web_page_previews: true,
        },
        use_independent_chat_permissions: true,
      });
      await this.prisma.botChatMember.upsert({
        where: { botChatId_telegramUserId: { botChatId: chat.id, telegramUserId: memberId } },
        create: {
          botChatId: chat.id,
          telegramUserId: memberId,
          status: ChatMemberStatus.MEMBER,
          lastSeenAt: new Date(),
        },
        update: { status: ChatMemberStatus.MEMBER, lastSeenAt: new Date() },
      });
    }
  }
}
