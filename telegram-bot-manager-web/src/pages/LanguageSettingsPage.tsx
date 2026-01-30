import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { cn } from '../lib/utils';
import { useI18n } from '../components/I18nProvider';
import type { LanguageCode } from '../lib/i18n';

const languages: { code: LanguageCode; name: string; native: string }[] = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'fr', name: 'French', native: 'Français' },
  { code: 'de', name: 'German', native: 'Deutsch' },
  { code: 'ru', name: 'Russian', native: 'Русский' },
];

export function LanguageSettingsPage() {
  const { language, setLanguage, t } = useI18n();

  const selectLanguage = (code: string) => {
    setLanguage(code as LanguageCode);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('language.title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('language.description')}</p>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {languages.map((lang) => (
          <button
            key={lang.code}
            type="button"
            onClick={() => selectLanguage(lang.code)}
            className={cn(
              'flex flex-col items-start gap-1 rounded-2xl border bg-card px-4 py-3 text-left shadow-soft transition hover:-translate-y-0.5',
              language === lang.code ? 'border-primary/80 ring-2 ring-primary/60' : 'border-border'
            )}
          >
            <span className="text-sm font-semibold">{lang.name}</span>
            <span className="text-xs text-muted-foreground">{lang.native}</span>
            {language === lang.code && (
              <span className="mt-1 inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                {t('language.selected')}
              </span>
            )}
          </button>
        ))}
        <p className="sm:col-span-2 lg:col-span-3 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          {t('language.note')}
        </p>
      </CardContent>
    </Card>
  );
}
