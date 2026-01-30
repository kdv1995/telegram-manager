import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  createBot,
  deleteBot,
  getBots,
  startBot,
  stopBot,
  type CreateBotInput,
} from '../lib/api';
import { queryKeys } from '../lib/queryKeys';
import type { Bot } from '../lib/types';
import { BotFormDialog } from '../components/BotFormDialog';
import { BotStatusBadge } from '../components/BotStatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Table, TBody, TD, TH, THead, TR } from '../components/ui/table';
import { useI18n } from '../components/I18nProvider';

export function BotsListPage() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Bot | null>(null);
  const [workingId, setWorkingId] = useState<string | null>(null);

  const botsQuery = useQuery({
    queryKey: queryKeys.bots,
    queryFn: getBots,
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateBotInput) => createBot(input),
    onSuccess: (bot) => {
      toast.success(`Created ${bot.name}`);
      setCreateOpen(false);
      qc.invalidateQueries({ queryKey: queryKeys.bots });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Failed to create bot');
    },
  });

  const startMutation = useMutation({
    mutationFn: (id: string) => startBot(id),
    onSuccess: (bot) => {
      toast.success(`Started ${bot.name}`);
      qc.invalidateQueries({ queryKey: queryKeys.bots });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to start bot');
    },
    onSettled: () => setWorkingId(null),
  });

  const stopMutation = useMutation({
    mutationFn: (id: string) => stopBot(id),
    onSuccess: (bot) => {
      toast.success(`Stopped ${bot.name}`);
      qc.invalidateQueries({ queryKey: queryKeys.bots });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to stop bot');
    },
    onSettled: () => setWorkingId(null),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteBot(id),
    onSuccess: () => {
      toast.success('Bot deleted');
      qc.invalidateQueries({ queryKey: queryKeys.bots });
      setConfirmDelete(null);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message ?? 'Unable to delete bot');
    },
  });

  const handleCreate = async (values: CreateBotInput) => {
    await createMutation.mutateAsync(values);
  };

  const handleStartStop = (bot: Bot) => {
    setWorkingId(bot.id);
    if (bot.status === 'RUNNING') {
      stopMutation.mutate(bot.id);
    } else {
      startMutation.mutate(bot.id);
    }
  };

  const handleDelete = () => {
    if (confirmDelete) {
      deleteMutation.mutate(confirmDelete.id);
    }
  };

  const loading = botsQuery.isLoading;
  const bots = botsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">
            {t('overview')}
          </p>
          <h1 className="text-3xl font-semibold">{t('bots.title')}</h1>
        </div>
        <Button onClick={() => setCreateOpen(true)}>{t('bots.new')}</Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t('nav.bots')}</CardTitle>
          <span className="text-sm text-muted-foreground">
            {bots.length} {bots.length === 1 ? 'bot' : 'bots'}
          </span>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">{t('bots.loading')}</p>
          ) : bots.length === 0 ? (
            <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
              <p>{t('bots.empty')}</p>
              <Button onClick={() => setCreateOpen(true)} size="sm">
                {t('bots.create')}
              </Button>
            </div>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>{t('table.name')}</TH>
                  <TH>{t('table.status')}</TH>
                  <TH>{t('table.username')}</TH>
                  <TH>{t('table.token')}</TH>
                  <TH>{t('table.error')}</TH>
                  <TH className="text-right">{t('table.actions')}</TH>
                </TR>
              </THead>
              <TBody>
                {bots.map((bot) => (
                  <TR key={bot.id}>
                    <TD className="font-semibold">
                      <Link to={`/bots/${bot.id}`} className="hover:underline">
                        {bot.name}
                      </Link>
                    </TD>
                    <TD>
                      <BotStatusBadge status={bot.status} />
                    </TD>
                    <TD className="text-muted-foreground">{bot.username ?? '—'}</TD>
                    <TD className="text-muted-foreground font-mono">{bot.tokenMasked}</TD>
                    <TD className="max-w-xs text-sm text-destructive">
                      {bot.lastError ? (
                        <span title={bot.lastError}>{bot.lastError}</span>
                      ) : (
                        '—'
                      )}
                    </TD>
                    <TD>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleStartStop(bot)}
                          disabled={workingId === bot.id}
                        >
                          {workingId === bot.id
                            ? t('action.working')
                            : bot.status === 'RUNNING'
                            ? t('action.stop')
                            : t('action.start')}
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/bots/${bot.id}`}>{t('action.view')}</Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setConfirmDelete(bot)}
                        >
                          {t('action.delete')}
                        </Button>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <BotFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        loading={createMutation.isPending}
        onSubmit={handleCreate}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete ${confirmDelete?.name ?? 'bot'}?`}
        description="This action cannot be undone."
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
        onClose={() => setConfirmDelete(null)}
      />
    </div>
  );
}
