import axios from 'axios';

import { clearAuth, getToken } from './auth';
import { env } from './env';
import type {
  AuthResponse,
  Bot,
  BotChat,
  BotChatMember,
  BotUpdate,
  ModerateMemberAction,
  ModerationAction,
  ModerationRule,
  OkResponse,
  ChallengeConfig,
  ChallengeAttempt,
  SpamConfig,
  Infraction,
  Announcement,
} from './types';

const api = axios.create({
  baseURL: env.apiUrl,
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      clearAuth();
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

export type CreateBotInput = {
  name: string;
  token: string;
};

export type UpdateBotInput = Partial<CreateBotInput>;

export async function getBots(): Promise<Bot[]> {
  const res = await api.get<Bot[]>('/bots');
  return res.data;
}

export async function getBot(id: string): Promise<Bot> {
  const res = await api.get<Bot>(`/bots/${id}`);
  return res.data;
}

export async function createBot(input: CreateBotInput): Promise<Bot> {
  const res = await api.post<Bot>('/bots', input);
  return res.data;
}

export async function updateBot(id: string, input: UpdateBotInput): Promise<Bot> {
  const res = await api.patch<Bot>(`/bots/${id}`, input);
  return res.data;
}

export async function deleteBot(id: string): Promise<OkResponse> {
  const res = await api.delete<OkResponse>(`/bots/${id}`);
  return res.data;
}

export async function startBot(id: string): Promise<Bot> {
  const res = await api.post<Bot>(`/bots/${id}/start`);
  return res.data;
}

export async function stopBot(id: string): Promise<Bot> {
  const res = await api.post<Bot>(`/bots/${id}/stop`);
  return res.data;
}

export async function updateWelcomeMessage(
  botId: string,
  welcomeMessage: string | null,
): Promise<{ ok: true; welcomeMessage: string | null }> {
  const res = await api.patch<{ ok: true; welcomeMessage: string | null }>(
    `/bots/${botId}/welcome-message`,
    { welcomeMessage },
  );
  return res.data;
}

export async function getRules(botId: string): Promise<ModerationRule[]> {
  const res = await api.get<ModerationRule[]>(`/bots/${botId}/rules`);
  return res.data;
}

export async function createRule(
  botId: string,
  input: { keyword: string; action: ModerationAction },
): Promise<ModerationRule> {
  const res = await api.post<ModerationRule>(`/bots/${botId}/rules`, input);
  return res.data;
}

export async function updateRule(
  botId: string,
  ruleId: string,
  input: Partial<{ keyword: string; action: ModerationAction }>,
): Promise<ModerationRule> {
  const res = await api.patch<ModerationRule>(`/bots/${botId}/rules/${ruleId}`, input);
  return res.data;
}

export async function deleteRule(botId: string, ruleId: string): Promise<OkResponse> {
  const res = await api.delete<OkResponse>(`/bots/${botId}/rules/${ruleId}`);
  return res.data;
}

export async function getChats(botId: string): Promise<BotChat[]> {
  const res = await api.get<BotChat[]>(`/bots/${botId}/chats`);
  return res.data;
}

export async function getChatMembers(botId: string, chatId: string): Promise<BotChatMember[]> {
  const res = await api.get<BotChatMember[]>(`/bots/${botId}/chats/${chatId}/members`);
  return res.data;
}

export async function moderateMember(
  botId: string,
  chatId: string,
  memberId: string,
  action: ModerateMemberAction,
): Promise<OkResponse> {
  const res = await api.post<OkResponse>(
    `/bots/${botId}/chats/${chatId}/members/${memberId}/moderate`,
    { action },
  );
  return res.data;
}

export async function getBotUpdates(
  botId: string,
  limit = 50,
): Promise<BotUpdate[]> {
  const res = await api.get<BotUpdate[]>(`/bots/${botId}/updates`, {
    params: { limit },
  });
  return res.data;
}

export function subscribeToUpdates(botId: string, token: string): EventSource {
  const url = new URL(`${env.apiUrl}/bots/${botId}/updates/stream`);
  url.searchParams.set('token', token);
  return new EventSource(url.toString());
}

// Challenge
export async function getChallengeConfig(botId: string): Promise<ChallengeConfig> {
  const res = await api.get<ChallengeConfig>(`/bots/${botId}/challenge`);
  return res.data;
}

export async function updateChallengeConfig(
  botId: string,
  input: Partial<{
    type: 'BUTTON' | 'KEYWORD';
    keyword: string | null;
    timeoutSeconds: number;
    kickOnFail: boolean;
    enabled: boolean;
  }>,
): Promise<ChallengeConfig> {
  const res = await api.patch<ChallengeConfig>(`/bots/${botId}/challenge`, input);
  return res.data;
}

export async function getChallengeAttempts(botId: string): Promise<ChallengeAttempt[]> {
  const res = await api.get<ChallengeAttempt[]>(`/bots/${botId}/challenge/attempts`);
  return res.data;
}

// Spam
export async function getSpamConfig(botId: string): Promise<SpamConfig> {
  const res = await api.get<SpamConfig>(`/bots/${botId}/spam-config`);
  return res.data;
}

export async function updateSpamConfig(
  botId: string,
  input: Partial<{
    maxMessagesPerMinute: number;
    maxLinksPerMinute: number;
    maxForwardsPerMinute: number;
  }>,
): Promise<SpamConfig> {
  const res = await api.patch<SpamConfig>(`/bots/${botId}/spam-config`, input);
  return res.data;
}

export async function getInfractions(botId: string): Promise<Infraction[]> {
  const res = await api.get<Infraction[]>(`/bots/${botId}/spam-config/infractions`);
  return res.data;
}

// Announcements
export async function getAnnouncements(botId: string): Promise<Announcement[]> {
  const res = await api.get<Announcement[]>(`/bots/${botId}/announcements`);
  return res.data;
}

export async function createAnnouncement(
  botId: string,
  input: Omit<Announcement, 'id' | 'status' | 'lastRunAt' | 'createdAt' | 'botId'>,
): Promise<Announcement> {
  const res = await api.post<Announcement>(`/bots/${botId}/announcements`, input);
  return res.data;
}

export async function updateAnnouncement(
  botId: string,
  id: string,
  input: Partial<
    Omit<Announcement, 'id' | 'status' | 'lastRunAt' | 'createdAt' | 'botId'>
  >,
): Promise<Announcement> {
  const res = await api.patch<Announcement>(`/bots/${botId}/announcements/${id}`, input);
  return res.data;
}

export async function deleteAnnouncement(botId: string, id: string): Promise<OkResponse> {
  const res = await api.delete<OkResponse>(`/bots/${botId}/announcements/${id}`);
  return res.data;
}

export async function sendAnnouncementNow(botId: string, id: string): Promise<Announcement> {
  const res = await api.post<Announcement>(`/bots/${botId}/announcements/${id}/send`);
  return res.data;
}

export async function register(input: {
  email: string;
  password: string;
  name: string;
}): Promise<AuthResponse> {
  const res = await api.post<AuthResponse>('/auth/register', input);
  return res.data;
}

export async function login(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await api.post<AuthResponse>('/auth/login', input);
  return res.data;
}
