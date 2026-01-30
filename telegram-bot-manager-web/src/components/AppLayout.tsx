import { Toaster } from 'sonner';

import { SidebarLayout } from './SidebarLayout';
import { ThemeInit } from './ThemeInit';

export function AppLayout() {
  return (
    <>
      <ThemeInit />
      <SidebarLayout />
      <Toaster position="top-center" richColors />
    </>
  );
}
