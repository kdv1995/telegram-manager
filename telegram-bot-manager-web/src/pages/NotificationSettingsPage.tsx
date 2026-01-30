import { useState } from 'react';

import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Label } from '../components/ui/label';
import { cn } from '../lib/utils';
import { useI18n } from '../components/I18nProvider';

type Channel = 'email' | 'push' | 'telegram';

export function NotificationSettingsPage() {
  const { t } = useI18n();
  const [enabled, setEnabled] = useState<Record<Channel, boolean>>(() => {
    const stored = localStorage.getItem('tg-notifications');
    if (stored) {
      try {
        return JSON.parse(stored) as Record<Channel, boolean>;
      } catch (err) {
        console.warn('Failed to parse notification settings', err);
      }
    }
    return { email: true, push: false, telegram: true };
  });

  const toggle = (channel: Channel) => {
    const next = { ...enabled, [channel]: !enabled[channel] };
    setEnabled(next);
    localStorage.setItem('tg-notifications', JSON.stringify(next));
  };

  const disableAll = () => {
    const next = { email: false, push: false, telegram: false };
    setEnabled(next);
    localStorage.setItem('tg-notifications', JSON.stringify(next));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('notifications.title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('notifications.description')}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {([
            ['email', t('notifications.email'), t('notifications.emailDesc')],
            ['push', t('notifications.push'), t('notifications.pushDesc')],
            ['telegram', t('notifications.telegram'), t('notifications.telegramDesc')],
          ] as const).map(([id, title, desc]) => (
            <button
              key={id}
              type="button"
              onClick={() => toggle(id)}
              className={cn(
                'flex flex-col gap-2 rounded-2xl border bg-card p-4 text-left shadow-soft transition hover:-translate-y-0.5',
                enabled[id] ? 'border-primary/80 ring-2 ring-primary/60' : 'border-border'
              )}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="text-xs text-muted-foreground">{desc}</p>
                </div>
                <span
                  className={cn(
                    'inline-flex h-6 w-10 items-center rounded-full border p-1 transition',
                    enabled[id]
                      ? 'border-primary/40 bg-primary/15'
                      : 'border-border bg-muted'
                  )}
                >
                  <span
                    className={cn(
                      'block h-4 w-4 rounded-full bg-card shadow transition',
                      enabled[id] ? 'translate-x-4 bg-primary' : 'translate-x-0'
                    )}
                  />
                </span>
              </div>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted px-4 py-3">
          <div>
            <p className="text-sm font-semibold">{t('notifications.quiet')}</p>
            <p className="text-xs text-muted-foreground">{t('notifications.quietDesc')}</p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Label htmlFor="quiet-start">From</Label>
            <input
              id="quiet-start"
              type="time"
              className="rounded-lg border border-input bg-card px-2 py-1 text-sm shadow-sm"
              defaultValue="22:00"
            />
            <Label htmlFor="quiet-end">to</Label>
            <input
              id="quiet-end"
              type="time"
              className="rounded-lg border border-input bg-card px-2 py-1 text-sm shadow-sm"
              defaultValue="07:00"
            />
          </div>
          <Button variant="ghost" size="sm" onClick={disableAll}>
            {t('notifications.disableAll')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
