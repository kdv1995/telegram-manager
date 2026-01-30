import { Fragment, useState } from 'react';

import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';
import { applyTheme, getStoredTheme, storeTheme, type ThemeMode } from '../lib/theme';
import { useI18n } from '../components/I18nProvider';

const themes: { id: ThemeMode; labelKey: string; descKey: string }[] = [
  { id: 'light', labelKey: 'theme.light', descKey: 'theme.lightDesc' },
  { id: 'dark', labelKey: 'theme.dark', descKey: 'theme.darkDesc' },
  { id: 'system', labelKey: 'theme.system', descKey: 'theme.systemDesc' },
];

export function ThemeSettingsPage() {
  const { t } = useI18n();
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const stored = getStoredTheme();
    applyTheme(stored);
    return stored;
  });

  const handleSelect = (mode: ThemeMode) => {
    setTheme(mode);
    storeTheme(mode);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('theme.title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('theme.description')}</p>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-3">
        {themes.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelect(item.id)}
            className={cn(
              'group flex flex-col gap-3 rounded-2xl border bg-card p-4 text-left shadow-soft transition hover:-translate-y-0.5',
              theme === item.id ? 'border-primary/80 ring-2 ring-primary/60' : 'border-border'
            )}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">{t(item.labelKey)}</p>
                <p className="text-xs text-muted-foreground">{t(item.descKey)}</p>
              </div>
              <span
                className={cn(
                  'h-3 w-3 rounded-full border',
                  theme === item.id ? 'bg-primary border-primary' : 'border-border'
                )}
                aria-hidden
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <ThemePreview variant={item.id} />
            </div>
          </button>
        ))}
        <div className="sm:col-span-3 flex items-center justify-between rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          <span>{t('theme.tip')}</span>
          <Button variant="ghost" size="sm" onClick={() => handleSelect('system')}>
            {t('theme.reset')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

type ThemePreviewProps = { variant: ThemeMode };

function ThemePreview({ variant }: ThemePreviewProps) {
  const isDark = variant === 'dark';
  const bg = isDark ? 'bg-slate-900' : 'bg-white';
  const panel = isDark ? 'bg-slate-800' : 'bg-slate-50';
  const accent = variant === 'system' ? 'bg-amber-500' : isDark ? 'bg-violet-400' : 'bg-blue-600';

  return (
    <Fragment>
      <div className={`h-16 rounded-xl border border-border/60 ${bg} p-2 shadow-inner`}> 
        <div className={`h-full rounded-lg ${panel} border border-border/60`}></div>
      </div>
      <div className={`h-16 rounded-xl border border-border/60 ${bg} p-2 shadow-inner`}>
        <div className={`h-full rounded-lg ${accent}`}></div>
      </div>
      <div className={`h-16 rounded-xl border border-border/60 ${bg} p-2 shadow-inner`}>
        <div className="flex h-full gap-1">
          <div className={`flex-1 rounded ${panel}`}></div>
          <div className={`w-1/3 rounded ${accent}`}></div>
        </div>
      </div>
    </Fragment>
  );
}
