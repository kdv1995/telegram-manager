import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  createAnnouncement,
  getAnnouncements,
  getChallengeAttempts,
  getChallengeConfig,
  createRule,
  deleteBot,
  deleteRule,
  deleteAnnouncement,
  getBot,
  getBotUpdates,
  getChatMembers,
  getChats,
  getInfractions,
  getRules,
  moderateMember,
  sendAnnouncementNow,
  updateAnnouncement,
  startBot,
  getSpamConfig,
  stopBot,
  updateChallengeConfig,
  updateBot,
  updateRule,
  updateWelcomeMessage,
  updateSpamConfig,
  type UpdateBotInput,
} from '../lib/api';
import { queryKeys } from '../lib/queryKeys';
import { formatDateTime } from '../lib/utils';
import { BotStatusBadge } from '../components/BotStatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UpdateBotForm } from '../components/UpdateBotForm';
import { UpdatesList } from '../components/UpdatesList';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { useAuth } from '../components/AuthProvider';
import { subscribeToUpdates } from '../lib/api';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import type {
  BotChat,
  BotChatMember,
  BotUpdate,
  Announcement,
  ChallengeAttempt,
  ChallengeConfig,
  Infraction,
  ModerateMemberAction,
  ModerationAction,
  ModerationRule,
  SpamConfig,
} from '../lib/types';

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-') + 'T' + [pad(date.getHours()), pad(date.getMinutes())].join(':');
}

export function BotDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [welcomeText, setWelcomeText] = useState('');
  const [newRuleKeyword, setNewRuleKeyword] = useState('');
  const [newRuleAction, setNewRuleAction] = useState<ModerationAction>('BAN');
  const [editingRule, setEditingRule] = useState<ModerationRule | null>(null);
  const [editKeyword, setEditKeyword] = useState('');
  const [editAction, setEditAction] = useState<ModerationAction>('BAN');
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [updatesLimit, setUpdatesLimit] = useState(3);
  const [challengeType, setChallengeType] = useState<'BUTTON' | 'KEYWORD'>('BUTTON');
  const [challengeKeyword, setChallengeKeyword] = useState('');
  const [challengeTimeout, setChallengeTimeout] = useState(60);
  const [challengeKick, setChallengeKick] = useState(true);
  const [challengeEnabled, setChallengeEnabled] = useState(false);
  const [spamMessages, setSpamMessages] = useState(20);
  const [spamLinks, setSpamLinks] = useState(5);
  const [spamForwards, setSpamForwards] = useState(5);
  const [announceChatId, setAnnounceChatId] = useState('');
  const [announceText, setAnnounceText] = useState('');
  const [announceButtonLabel, setAnnounceButtonLabel] = useState('');
  const [announceButtonUrl, setAnnounceButtonUrl] = useState('');
  const [announceScheduleAt, setAnnounceScheduleAt] = useState(() =>
    toLocalInputValue(new Date(Date.now() + 5 * 60 * 1000)),
  );
  const [announceRepeat, setAnnounceRepeat] = useState<number | ''>('');
  const [announcePin, setAnnouncePin] = useState<number | ''>('');
  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'challenge', label: 'Join challenge' },
    { id: 'spam', label: 'Anti-spam' },
    { id: 'announcements', label: 'Announcements' },
    { id: 'chats', label: 'Chats & members' },
  ] as const;
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]['id']>('overview');

  const botQuery = useQuery({
    queryKey: id ? queryKeys.bot(id) : ['bot', 'missing'],
    queryFn: () => getBot(id!),
    enabled: Boolean(id),
    retry: false,
  });

  const challengeConfigQuery = useQuery({
    queryKey: id ? queryKeys.challengeConfig(id) : ['challenge-config', 'missing'],
    queryFn: () => getChallengeConfig(id!),
    enabled: Boolean(id),
  });

  const challengeAttemptsQuery = useQuery({
    queryKey: id ? queryKeys.challengeAttempts(id) : ['challenge-attempts', 'missing'],
    queryFn: () => getChallengeAttempts(id!),
    enabled: Boolean(id),
  });

  const updatesQuery = useQuery({
    queryKey: id ? queryKeys.updates(id, updatesLimit) : ['updates', 'missing'],
    queryFn: () => getBotUpdates(id!, updatesLimit),
    enabled: Boolean(id),
    refetchInterval: false,
  });

  const rulesQuery = useQuery({
    queryKey: id ? queryKeys.rules(id) : ['rules', 'missing'],
    queryFn: () => getRules(id!),
    enabled: Boolean(id),
  });

  const spamConfigQuery = useQuery({
    queryKey: id ? queryKeys.spamConfig(id) : ['spam-config', 'missing'],
    queryFn: () => getSpamConfig(id!),
    enabled: Boolean(id),
  });

  const infractionsQuery = useQuery({
    queryKey: id ? queryKeys.infractions(id) : ['infractions', 'missing'],
    queryFn: () => getInfractions(id!),
    enabled: Boolean(id),
  });

  const announcementsQuery = useQuery({
    queryKey: id ? queryKeys.announcements(id) : ['announcements', 'missing'],
    queryFn: () => getAnnouncements(id!),
    enabled: Boolean(id),
  });

  const chatsQuery = useQuery({
    queryKey: id ? queryKeys.chats(id) : ['chats', 'missing'],
    queryFn: () => getChats(id!),
    enabled: Boolean(id),
  });

  const membersQuery = useQuery({
    queryKey:
      id && selectedChat ? queryKeys.chatMembers(id, selectedChat) : ['chat-members', 'missing'],
    queryFn: () => getChatMembers(id!, selectedChat!),
    enabled: Boolean(id && selectedChat),
  });

  const startMutation = useMutation({
    mutationFn: (botId: string) => startBot(botId),
    onSuccess: () => {
      toast.success('Bot started');
      qc.invalidateQueries({ queryKey: queryKeys.bot(id!) });
      qc.invalidateQueries({ queryKey: queryKeys.bots });
    },
    onError: (error: any) =>
      toast.error(error?.response?.data?.message ?? 'Unable to start bot'),
  });

  const stopMutation = useMutation({
    mutationFn: (botId: string) => stopBot(botId),
    onSuccess: () => {
      toast.success('Bot stopped');
      qc.invalidateQueries({ queryKey: queryKeys.bot(id!) });
      qc.invalidateQueries({ queryKey: queryKeys.bots });
    },
    onError: (error: any) =>
      toast.error(error?.response?.data?.message ?? 'Unable to stop bot'),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateBotInput) => updateBot(id!, payload),
    onSuccess: () => {
      toast.success('Bot updated');
      qc.invalidateQueries({ queryKey: queryKeys.bot(id!) });
      qc.invalidateQueries({ queryKey: queryKeys.bots });
    },
    onError: (error: any) =>
      toast.error(error?.response?.data?.message ?? 'Unable to update bot'),
  });

  const challengeMutation = useMutation({
    mutationFn: () =>
      updateChallengeConfig(id!, {
        type: challengeType,
        keyword: challengeKeyword.trim() || null,
        timeoutSeconds: challengeTimeout,
        kickOnFail: challengeKick,
        enabled: challengeEnabled,
      }),
    onSuccess: () => {
      toast.success('Challenge settings saved');
      qc.invalidateQueries({ queryKey: queryKeys.challengeConfig(id!) });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to save challenge settings');
    },
  });

  const spamMutation = useMutation({
    mutationFn: () =>
      updateSpamConfig(id!, {
        maxMessagesPerMinute: spamMessages,
        maxLinksPerMinute: spamLinks,
        maxForwardsPerMinute: spamForwards,
      }),
    onSuccess: () => {
      toast.success('Spam thresholds saved');
      qc.invalidateQueries({ queryKey: queryKeys.spamConfig(id!) });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to save spam settings');
    },
  });

  const createAnnouncementMutation = useMutation({
    mutationFn: () =>
      createAnnouncement(id!, {
        chatId: announceChatId.trim(),
        text: announceText.trim(),
        buttonLabel: announceButtonLabel.trim() || null,
        buttonUrl: announceButtonUrl.trim() || null,
        scheduleAt: new Date(announceScheduleAt).toISOString(),
        repeatIntervalSeconds: announceRepeat === '' ? undefined : Number(announceRepeat),
        pinDurationSeconds: announcePin === '' ? undefined : Number(announcePin),
      } as any),
    onSuccess: () => {
      toast.success('Announcement scheduled');
      qc.invalidateQueries({ queryKey: queryKeys.announcements(id!) });
      setAnnounceText('');
      setAnnounceButtonLabel('');
      setAnnounceButtonUrl('');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to schedule announcement');
    },
  });

  const sendAnnouncementMutation = useMutation({
    mutationFn: (announcementId: string) => sendAnnouncementNow(id!, announcementId),
    onSuccess: () => {
      toast.success('Announcement queued to send');
      qc.invalidateQueries({ queryKey: queryKeys.announcements(id!) });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to send announcement');
    },
  });

  const deleteAnnouncementMutation = useMutation({
    mutationFn: (announcementId: string) => deleteAnnouncement(id!, announcementId),
    onSuccess: () => {
      toast.success('Announcement deleted');
      qc.invalidateQueries({ queryKey: queryKeys.announcements(id!) });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to delete announcement');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteBot(id!),
    onSuccess: () => {
      toast.success('Bot deleted');
      qc.invalidateQueries({ queryKey: queryKeys.bots });
      navigate('/bots');
    },
    onError: (error: any) =>
      toast.error(error?.response?.data?.message ?? 'Unable to delete bot'),
  });

  const welcomeMutation = useMutation({
    mutationFn: (value: string) => updateWelcomeMessage(id!, value.trim().length ? value : null),
    onSuccess: (res) => {
      toast.success('Welcome message saved');
      setWelcomeText(res.welcomeMessage ?? '');
      qc.invalidateQueries({ queryKey: queryKeys.bot(id!) });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to save welcome message');
    },
  });

  const createRuleMutation = useMutation({
    mutationFn: () =>
      createRule(id!, { keyword: newRuleKeyword.trim(), action: newRuleAction }),
    onSuccess: () => {
      toast.success('Rule added');
      setNewRuleKeyword('');
      qc.invalidateQueries({ queryKey: queryKeys.rules(id!) });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to add rule');
    },
  });

  const updateRuleMutation = useMutation({
    mutationFn: (rule: { id: string; keyword: string; action: ModerationAction }) =>
      updateRule(id!, rule.id, { keyword: rule.keyword.trim(), action: rule.action }),
    onSuccess: () => {
      toast.success('Rule updated');
      setEditingRule(null);
      qc.invalidateQueries({ queryKey: queryKeys.rules(id!) });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to update rule');
    },
  });

  const deleteRuleMutation = useMutation({
    mutationFn: (ruleId: string) => deleteRule(id!, ruleId),
    onSuccess: () => {
      toast.success('Rule deleted');
      qc.invalidateQueries({ queryKey: queryKeys.rules(id!) });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to delete rule');
    },
  });

  const moderateMutation = useMutation({
    mutationFn: (payload: {
      chatId: string;
      memberId: string;
      action: ModerateMemberAction;
    }) => moderateMember(id!, payload.chatId, payload.memberId, payload.action),
    onSuccess: () => {
      toast.success('Action applied');
      if (selectedChat) {
        qc.invalidateQueries({ queryKey: queryKeys.chatMembers(id!, selectedChat) });
      }
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to moderate member');
    },
  });

  const bot = botQuery.data;
  useEffect(() => {
    if (!id || !token) return;

    const es = subscribeToUpdates(id, token);
    es.onmessage = (event) => {
      // Optional: log raw payload for debugging
      // eslint-disable-next-line no-console
      console.debug('[SSE] raw event', event.data);

      let parsed: BotUpdate | null = null;
      try {
        parsed = JSON.parse(event.data) as BotUpdate;
      } catch {
        parsed = null;
      }

      const description =
        parsed?.receivedAt
          ? formatDateTime(parsed.receivedAt)
          : `at ${new Date().toLocaleTimeString()}`;

      toast.success(`New update${parsed?.type ? `: ${parsed.type}` : ''}`, {
        description,
      });

      if (parsed) {
        const key = queryKeys.updates(id, updatesLimit);
        qc.setQueryData<BotUpdate[]>(key, (prev) => {
          const existing = prev ?? [];
          const exists = existing.find((u) => u.id === parsed?.id);
          if (exists || !parsed) return existing;
          return [parsed, ...existing].slice(0, updatesLimit);
        });
      } else {
        qc.invalidateQueries({ queryKey: queryKeys.updates(id, updatesLimit) });
      }
    };
    es.onerror = () => {
      es.close();
    };

    return () => es.close();
  }, [id, token, qc, updatesLimit]);

  useEffect(() => {
    if (bot) {
      setWelcomeText(bot.welcomeMessage ?? '');
    }
  }, [bot]);

  useEffect(() => {
    if (chatsQuery.data && chatsQuery.data.length > 0 && !selectedChat) {
      setSelectedChat(chatsQuery.data[0].chatId);
    }
  }, [chatsQuery.data, selectedChat]);

  useEffect(() => {
    const cfg = challengeConfigQuery.data;
    if (cfg) {
      setChallengeType(cfg.type);
      setChallengeKeyword(cfg.keyword ?? '');
      setChallengeTimeout(cfg.timeoutSeconds);
      setChallengeKick(cfg.kickOnFail);
      setChallengeEnabled(cfg.enabled);
    }
  }, [challengeConfigQuery.data]);

  useEffect(() => {
    const cfg = spamConfigQuery.data;
    if (cfg) {
      setSpamMessages(cfg.maxMessagesPerMinute);
      setSpamLinks(cfg.maxLinksPerMinute);
      setSpamForwards(cfg.maxForwardsPerMinute);
    }
  }, [spamConfigQuery.data]);

  const handleUpdate = async (values: UpdateBotInput) => {
    if (!id) return;
    const payload: UpdateBotInput = {};
    if (values.name && values.name !== bot?.name) payload.name = values.name;
    if (values.token) payload.token = values.token;

    if (Object.keys(payload).length === 0) {
      toast.info('No changes to save.');
      return;
    }

    await updateMutation.mutateAsync(payload);
  };

  const actionLoading = startMutation.isPending || stopMutation.isPending;

  const lastUpdated = useMemo(() => {
    if (!bot) return '';
    return formatDateTime(bot.updatedAt);
  }, [bot]);

  const canLoadMore = (updatesQuery.data?.length ?? 0) >= updatesLimit;

  if (botQuery.isError) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">Bot not found.</p>
        <Button asChild variant="outline">
          <Link to="/bots">Back to list</Link>
        </Button>
      </div>
    );
  }

  if (!bot) {
    return <p className="text-sm text-muted-foreground">Loading bot…</p>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="sticky top-0 z-10 bg-background/95 pb-2 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 py-2">
          <div className="space-y-1">
            <div className="text-sm uppercase tracking-[0.2em] text-muted-foreground">Details</div>
            <h1 className="text-3xl font-semibold">{bot.name}</h1>
            <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
              {bot.username && <span>@{bot.username}</span>}
              <span>Updated {lastUpdated}</span>
              <span className="font-mono text-xs">Token: {bot.tokenMasked}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <BotStatusBadge status={bot.status} />
            <Button
              variant={bot.status === 'RUNNING' ? 'secondary' : 'default'}
              onClick={() =>
                bot.status === 'RUNNING' ? stopMutation.mutate(bot.id) : startMutation.mutate(bot.id)
              }
              disabled={actionLoading}
            >
              {actionLoading ? 'Working…' : bot.status === 'RUNNING' ? 'Stop' : 'Start'}
            </Button>
            <Button variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
            <Button variant="outline" asChild>
              <Link to="/bots">Back</Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-2">
          {tabs.map((tab) => (
            <Button
              key={tab.id}
              variant={activeTab === tab.id ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6 pb-10 pr-1">
        {bot.lastError && (
          <div className="rounded-xl border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive">
            Last error: {bot.lastError}
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5">
              <Card>
                <CardHeader>
                  <CardTitle>Edit bot</CardTitle>
                </CardHeader>
                <CardContent>
                  <UpdateBotForm bot={bot} loading={updateMutation.isPending} onSubmit={handleUpdate} />
                </CardContent>
              </Card>

              <UpdatesList
                updates={updatesQuery.data ?? []}
                loading={updatesQuery.isLoading}
                onLoadMore={
                  canLoadMore ? () => setUpdatesLimit((prev) => Math.min(prev + 3, 200)) : undefined
                }
                hasMore={canLoadMore}
              />
            </div>

            <div className="grid grid-cols-1 gap-5">
              <Card>
                <CardHeader>
                  <CardTitle>Keyword rules</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <form
                    className="grid gap-3 md:grid-cols-[2fr_1fr_auto]"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newRuleKeyword.trim()) return;
                      createRuleMutation.mutate();
                    }}
                  >
                    <Input
                      value={newRuleKeyword}
                      onChange={(e) => setNewRuleKeyword(e.target.value)}
                      placeholder="Keyword to watch (case-insensitive)"
                      required
                    />
                    <select
                      className="h-10 rounded-lg border border-input bg-card px-3 text-sm shadow-sm"
                      value={newRuleAction}
                      onChange={(e) => setNewRuleAction(e.target.value as ModerationAction)}
                    >
                      <option value="BAN">Ban + delete</option>
                      <option value="RESTRICT">Restrict + delete</option>
                      <option value="DELETE_MESSAGE">Delete message only</option>
                    </select>
                    <Button type="submit" disabled={createRuleMutation.isPending || !newRuleKeyword.trim()}>
                      {createRuleMutation.isPending ? 'Adding…' : 'Add rule'}
                    </Button>
                  </form>

                  {rulesQuery.isLoading ? (
                    <p className="text-sm text-muted-foreground">Loading rules…</p>
                  ) : (rulesQuery.data ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No rules yet. Add keywords to moderate.</p>
                  ) : (
                    <div className="space-y-3">
                      {(rulesQuery.data ?? []).map((rule) => {
                        const isEditing = editingRule?.id === rule.id;
                        return (
                          <div
                            key={rule.id}
                            className="flex flex-col gap-2 rounded-lg border border-border p-3 md:flex-row md:items-center md:justify-between"
                          >
                            <div className="space-y-1">
                              {isEditing ? (
                                <div className="flex flex-wrap gap-2">
                                  <Input
                                    value={editKeyword}
                                    onChange={(e) => setEditKeyword(e.target.value)}
                                    className="md:w-64"
                                  />
                                  <select
                                    className="h-10 rounded-lg border border-input bg-card px-3 text-sm shadow-sm"
                                    value={editAction}
                                    onChange={(e) => setEditAction(e.target.value as ModerationAction)}
                                  >
                                    <option value="BAN">Ban + delete</option>
                                    <option value="RESTRICT">Restrict + delete</option>
                                    <option value="DELETE_MESSAGE">Delete only</option>
                                  </select>
                                </div>
                              ) : (
                                <>
                                  <div className="font-semibold">"{rule.keyword}"</div>
                                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                                    {rule.action.replace('_', ' ')} • Added {formatDateTime(rule.createdAt)}
                                  </div>
                                </>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {isEditing ? (
                                <>
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      if (!editKeyword.trim()) {
                                        toast.error('Keyword cannot be empty');
                                        return;
                                      }
                                      updateRuleMutation.mutate({
                                        id: rule.id,
                                        keyword: editKeyword,
                                        action: editAction,
                                      });
                                    }}
                                    disabled={updateRuleMutation.isPending}
                                  >
                                    {updateRuleMutation.isPending ? 'Saving…' : 'Save'}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditingRule(null)}
                                    disabled={updateRuleMutation.isPending}
                                  >
                                    Cancel
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setEditingRule(rule);
                                      setEditKeyword(rule.keyword);
                                      setEditAction(rule.action);
                                    }}
                                  >
                                    Edit
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-destructive hover:text-destructive"
                                    onClick={() => deleteRuleMutation.mutate(rule.id)}
                                    disabled={deleteRuleMutation.isPending}
                                  >
                                    Delete
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

      {activeTab === 'challenge' && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Join challenge</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  id="challenge-enabled"
                  type="checkbox"
                  checked={challengeEnabled}
                  onChange={(e) => setChallengeEnabled(e.target.checked)}
                />
                <label htmlFor="challenge-enabled" className="text-sm text-muted-foreground">
                  Require new members to verify before chatting
                </label>
              </div>
              <div className="grid gap-2">
                <label className="text-sm font-medium">Challenge type</label>
                <select
                  className="h-10 rounded-lg border border-input bg-card px-3 text-sm shadow-sm"
                  value={challengeType}
                  onChange={(e) => setChallengeType(e.target.value as 'BUTTON' | 'KEYWORD')}
                >
                  <option value="BUTTON">Button tap</option>
                  <option value="KEYWORD">Keyword reply</option>
                </select>
              </div>
              {challengeType === 'KEYWORD' && (
                <div className="grid gap-2">
                  <label className="text-sm font-medium">Keyword</label>
                  <Input
                    value={challengeKeyword}
                    onChange={(e) => setChallengeKeyword(e.target.value)}
                    placeholder="e.g. human"
                  />
                </div>
              )}
              <div className="grid gap-2">
                <label className="text-sm font-medium">Timeout (seconds)</label>
                <Input
                  type="number"
                  min={10}
                  value={challengeTimeout}
                  onChange={(e) => setChallengeTimeout(Number(e.target.value))}
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="challenge-kick"
                  type="checkbox"
                  checked={challengeKick}
                  onChange={(e) => setChallengeKick(e.target.checked)}
                />
                <label htmlFor="challenge-kick" className="text-sm text-muted-foreground">
                  Kick on failure
                </label>
              </div>
              <Button size="sm" onClick={() => challengeMutation.mutate()} disabled={challengeMutation.isPending}>
                {challengeMutation.isPending ? 'Saving…' : 'Save challenge'}
              </Button>
              <div className="space-y-2">
                <div className="text-sm font-medium">Recent attempts</div>
                {challengeAttemptsQuery.isLoading ? (
                  <p className="text-sm text-muted-foreground">Loading…</p>
                ) : (challengeAttemptsQuery.data ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No attempts yet.</p>
                ) : (
                  <div className="space-y-2">
                    {(challengeAttemptsQuery.data as ChallengeAttempt[]).slice(0, 5).map((att) => (
                      <div key={att.id} className="rounded border border-border px-3 py-2">
                        <div className="text-sm font-semibold">{att.telegramUserId}</div>
                        <div className="text-xs text-muted-foreground">
                          {att.status} • {formatDateTime(att.issuedAt)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Welcome message</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Posted in the chat whenever a human joins a group where this bot is present. Use{' '}
                <code className="rounded bg-muted px-1 py-0.5 text-xs">{'{name}'}</code> to inject the
                member&apos;s name.
              </p>
              <Textarea
                value={welcomeText}
                onChange={(e) => setWelcomeText(e.target.value)}
                rows={3}
                placeholder="Thanks for joining! Read the rules..."
              />
              <div className="flex flex-wrap gap-2 justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setWelcomeText(bot.welcomeMessage ?? '')}
                  disabled={welcomeMutation.isPending}
                >
                  Reset
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setWelcomeText('')}
                  disabled={welcomeMutation.isPending}
                >
                  Clear
                </Button>
                <Button
                  size="sm"
                  onClick={() => welcomeMutation.mutate(welcomeText)}
                  disabled={welcomeMutation.isPending}
                  className="min-w-[120px]"
                >
                  {welcomeMutation.isPending ? 'Saving…' : 'Save welcome'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'spam' && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Anti-spam</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Thresholds are per user per minute. Escalation: warn → mute → ban based on recent infractions.
              </p>
              <div className="grid gap-2">
                <label className="text-sm font-medium">Messages / minute</label>
                <Input
                  type="number"
                  min={1}
                  value={spamMessages}
                  onChange={(e) => setSpamMessages(Number(e.target.value))}
                />
              </div>
              <div className="grid gap-2">
                <label className="text-sm font-medium">Links / minute</label>
                <Input
                  type="number"
                  min={1}
                  value={spamLinks}
                  onChange={(e) => setSpamLinks(Number(e.target.value))}
                />
              </div>
              <div className="grid gap-2">
                <label className="text-sm font-medium">Forwards / minute</label>
                <Input
                  type="number"
                  min={1}
                  value={spamForwards}
                  onChange={(e) => setSpamForwards(Number(e.target.value))}
                />
              </div>
              <Button size="sm" onClick={() => spamMutation.mutate()} disabled={spamMutation.isPending}>
                {spamMutation.isPending ? 'Saving…' : 'Save thresholds'}
              </Button>
              <div className="space-y-2">
                <div className="text-sm font-medium">Recent infractions</div>
                {infractionsQuery.isLoading ? (
                  <p className="text-sm text-muted-foreground">Loading…</p>
                ) : (infractionsQuery.data ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No infractions yet.</p>
                ) : (
                  <div className="space-y-2">
                    {(infractionsQuery.data as Infraction[]).slice(0, 6).map((inf) => (
                      <div key={inf.id} className="rounded border border-border px-3 py-2">
                        <div className="text-sm font-semibold">{inf.telegramUserId}</div>
                        <div className="text-xs text-muted-foreground">
                          {inf.type} → {inf.action} • {formatDateTime(inf.createdAt)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'announcements' && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Announcements</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Target chat ID</label>
                <Input value={announceChatId} onChange={(e) => setAnnounceChatId(e.target.value)} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Message</label>
                <Textarea
                  value={announceText}
                  onChange={(e) => setAnnounceText(e.target.value)}
                  rows={3}
                  placeholder="Announcement text…"
                />
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Button label (optional)</label>
                  <Input
                    value={announceButtonLabel}
                    onChange={(e) => setAnnounceButtonLabel(e.target.value)}
                    placeholder="Open link"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Button URL</label>
                  <Input
                    value={announceButtonUrl}
                    onChange={(e) => setAnnounceButtonUrl(e.target.value)}
                    placeholder="https://…"
                  />
                </div>
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Schedule time</label>
                  <Input
                    type="datetime-local"
                    value={announceScheduleAt}
                    onChange={(e) => setAnnounceScheduleAt(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Shown in your local time; stored and sent in UTC.
                  </p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Repeat every (sec)</label>
                  <Input
                    type="number"
                    min={60}
                    value={announceRepeat}
                    onChange={(e) => setAnnounceRepeat(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="Optional"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Pin duration (sec)</label>
                <Input
                  type="number"
                  min={60}
                  value={announcePin}
                  onChange={(e) => setAnnouncePin(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="Optional"
                />
              </div>
              <Button
                size="sm"
                onClick={() => createAnnouncementMutation.mutate()}
                disabled={
                  createAnnouncementMutation.isPending ||
                  !announceChatId.trim() ||
                  !announceText.trim() ||
                  !announceScheduleAt
                }
              >
                {createAnnouncementMutation.isPending ? 'Scheduling…' : 'Schedule'}
              </Button>

              <div className="space-y-2">
                <div className="text-sm font-medium">Upcoming</div>
                {announcementsQuery.isLoading ? (
                  <p className="text-sm text-muted-foreground">Loading…</p>
                ) : (announcementsQuery.data ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No announcements yet.</p>
                ) : (
                  <div className="space-y-2">
                    {(announcementsQuery.data as Announcement[]).map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-col gap-2 rounded border border-border p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold line-clamp-1">{a.text}</div>
                          <span className="rounded-full bg-muted px-2 py-1 text-xs uppercase text-muted-foreground">
                            {a.status}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Chat {a.chatId} • Next {formatDateTime(a.scheduleAt)}
                          {a.repeatIntervalSeconds
                            ? ` • repeats ${a.repeatIntervalSeconds}s`
                            : ''}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => sendAnnouncementMutation.mutate(a.id)}
                            disabled={sendAnnouncementMutation.isPending}
                          >
                            Send now
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => deleteAnnouncementMutation.mutate(a.id)}
                            disabled={deleteAnnouncementMutation.isPending}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'chats' && (
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Chats & members</CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => chatsQuery.refetch()}>
                  Refresh chats
                </Button>
                {selectedChat && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => membersQuery.refetch()}
                    disabled={membersQuery.isLoading}
                  >
                    Refresh members
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-muted-foreground">Chats</h3>
                  {chatsQuery.isLoading ? (
                    <p className="text-sm text-muted-foreground">Loading chats…</p>
                  ) : (chatsQuery.data ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No chats recorded yet. The bot needs to see activity to appear here.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {(chatsQuery.data ?? []).map((chat) => (
                        <button
                          key={chat.chatId}
                          className={`w-full rounded-lg border p-3 text-left transition ${
                            selectedChat === chat.chatId
                              ? 'border-primary bg-primary/5'
                              : 'border-border hover:bg-muted/60'
                          }`}
                          onClick={() => setSelectedChat(chat.chatId)}
                        >
                          <div className="font-semibold">{chat.title ?? chat.chatId}</div>
                          <div className="text-xs text-muted-foreground">
                            {chat.type} • {chat.memberCount} members • Active {formatDateTime(chat.lastActivityAt)}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-muted-foreground">Members</h3>
                  {!selectedChat ? (
                    <p className="text-sm text-muted-foreground">Select a chat to manage members.</p>
                  ) : membersQuery.isLoading ? (
                    <p className="text-sm text-muted-foreground">Loading members…</p>
                  ) : (membersQuery.data ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No members tracked for this chat yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {(membersQuery.data as BotChatMember[]).map((member) => {
                        const name =
                          member.username ??
                          ([member.firstName, member.lastName].filter(Boolean).join(' ') ||
                            member.telegramUserId);
                        return (
                          <div
                            key={member.id}
                            className="flex flex-col gap-2 rounded-lg border border-border p-3 md:flex-row md:items-center md:justify-between"
                          >
                            <div>
                              <div className="font-semibold">{name}</div>
                              <div className="text-xs text-muted-foreground">
                                Status: {member.status} • Last seen {formatDateTime(member.lastSeenAt)}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  moderateMutation.mutate({
                                    chatId: selectedChat,
                                    memberId: member.telegramUserId,
                                    action: 'mute',
                                  })
                                }
                                disabled={moderateMutation.isPending}
                              >
                                Mute
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  moderateMutation.mutate({
                                    chatId: selectedChat,
                                    memberId: member.telegramUserId,
                                    action: 'unmute',
                                  })
                                }
                                disabled={moderateMutation.isPending}
                              >
                                Unmute
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() =>
                                  moderateMutation.mutate({
                                    chatId: selectedChat,
                                    memberId: member.telegramUserId,
                                    action: 'ban',
                                  })
                                }
                                disabled={moderateMutation.isPending}
                              >
                                Ban
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  moderateMutation.mutate({
                                    chatId: selectedChat,
                                    memberId: member.telegramUserId,
                                    action: 'unban',
                                  })
                                }
                                disabled={moderateMutation.isPending}
                              >
                                Unban
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this bot?"
        description="This cannot be undone. Updates history will also be removed."
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
        onClose={() => setConfirmDelete(false)}
      />
    </div>
  );
}
