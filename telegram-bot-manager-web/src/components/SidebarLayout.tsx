import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

import { useAuth } from './AuthProvider';
import { Button } from './ui/button';
import { cn } from '../lib/utils';
import { useI18n } from './I18nProvider';

const navItems = [{ to: '/bots', labelKey: 'nav.bots' }];

const settingsItems = [
  { to: '/settings/theme', labelKey: 'theme.title' },
  { to: '/settings/language', labelKey: 'language.title' },
  { to: '/settings/notifications', labelKey: 'notifications.title' },
];

function Logo() {
  const { t } = useI18n();
  return (
    <Link to="/bots" className="flex items-center gap-3 px-3 py-2">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white shadow-soft">
        <span className="text-lg font-bold">TG</span>
      </div>
      <div className="leading-tight">
        <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Manager</div>
        <div className="text-lg font-semibold">{t('nav.bots')}</div>
      </div>
    </Link>
  );
}

function SidebarNav() {
  const { pathname } = useLocation();
  const { t } = useI18n();

  return (
    <nav className="space-y-1">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cn(
              'group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition',
              isActive || pathname.startsWith(item.to)
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted'
            )
          }
        >
          <span className="flex-1">{t(item.labelKey)}</span>
          <span className="text-xs opacity-0 transition group-hover:opacity-100">→</span>
        </NavLink>
      ))}
    </nav>
  );
}

function SettingsSection() {
  const { t } = useI18n();
  return (
    <div className="space-y-2">
      <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        {t('nav.settingsSection')}
      </p>
      <nav className="space-y-1">
        {settingsItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition',
                isActive ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted'
              )
            }
          >
            <span className="flex-1">{t(item.labelKey)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function UserCard() {
  const { user, logout } = useAuth();
  const { t } = useI18n();

  if (!user) return null;

  return (
    <div className="rounded-2xl border border-border bg-panel p-3">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary font-semibold">
          {user.name?.slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{t('user.signedIn')}</p>
          <p className="text-sm font-semibold leading-tight">{user.name}</p>
          <p className="text-xs text-muted-foreground">{user.email}</p>
        </div>
      </div>
      <Button variant="ghost" size="sm" className="mt-3 w-full" onClick={logout}>
        {t('auth.logout')}
      </Button>
    </div>
  );
}

export function SidebarLayout() {
  const location = useLocation();
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 w-64 shrink-0 border-r border-border bg-sidebar/80 px-3 py-4 lg:flex-col lg:gap-6 lg:overflow-y-auto">
        <Logo />
        <SidebarNav />
        <SettingsSection />
        <div className="mt-auto">
          <UserCard />
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col min-h-0 lg:ml-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-panel/90 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex flex-1 items-center gap-3">
            <Logo />
            <div className="flex flex-wrap items-center gap-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'rounded-full px-3 py-1.5 text-sm font-medium transition',
                      isActive || location.pathname.startsWith(item.to)
                        ? 'bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:bg-muted'
                    )
                  }
                >
                  {t(item.labelKey)}
                </NavLink>
              ))}
              {settingsItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'rounded-full px-3 py-1.5 text-sm font-medium transition',
                      isActive || location.pathname.startsWith(item.to)
                        ? 'bg-muted text-foreground'
                        : 'text-muted-foreground hover:bg-muted'
                    )
                  }
                >
                  {t(item.labelKey)}
                </NavLink>
              ))}
            </div>
          </div>
        </header>

        <main className="relative flex-1 min-h-0">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-primary/8 via-transparent" />
          <div className="relative mx-auto flex w-full max-w-6xl flex-1 min-h-0 flex-col gap-6 px-4 py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
