import { Outlet } from 'react-router-dom';

import { useI18n } from '../components/I18nProvider';

export function SettingsLayout() {
  const { t } = useI18n();
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">
            {t('overview')}
          </p>
          <h1 className="text-3xl font-semibold">{t('settings.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('settings.subtitle')}</p>
        </div>
      </header>

      <Outlet />
    </div>
  );
}
