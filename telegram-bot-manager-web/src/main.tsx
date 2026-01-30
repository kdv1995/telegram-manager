import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Navigate, RouterProvider, createBrowserRouter } from 'react-router-dom';

import './index.css';
import { AppLayout } from './components/AppLayout';
import { AuthProvider } from './components/AuthProvider';
import { Protected } from './components/Protected';
import { BotDetailPage } from './pages/BotDetailPage';
import { BotsListPage } from './pages/BotsListPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { SettingsLayout } from './pages/SettingsLayout';
import { ThemeSettingsPage } from './pages/ThemeSettingsPage';
import { LanguageSettingsPage } from './pages/LanguageSettingsPage';
import { NotificationSettingsPage } from './pages/NotificationSettingsPage';
import { I18nProvider } from './components/I18nProvider';

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    path: '/',
    element: (
      <Protected>
        <AppLayout />
      </Protected>
    ),
    children: [
      { index: true, element: <Navigate to="/bots" replace /> },
      { path: '/bots', element: <BotsListPage /> },
      { path: '/bots/:id', element: <BotDetailPage /> },
      {
        path: '/settings',
        element: <SettingsLayout />,
        children: [
          { index: true, element: <Navigate to="/settings/theme" replace /> },
          { path: '/settings/theme', element: <ThemeSettingsPage /> },
          { path: '/settings/language', element: <LanguageSettingsPage /> },
          { path: '/settings/notifications', element: <NotificationSettingsPage /> },
        ],
      },
    ],
  },
]);

const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <AuthProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </AuthProvider>
    </I18nProvider>
  </StrictMode>,
);
