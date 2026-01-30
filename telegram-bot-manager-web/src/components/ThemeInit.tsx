import { useEffect } from 'react';

import { applyTheme, getStoredTheme } from '../lib/theme';

export function ThemeInit() {
  useEffect(() => {
    const stored = getStoredTheme();
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => applyTheme(getStoredTheme());
    apply();

    if (stored === 'system') {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }

    return undefined;
  }, []);

  return null;
}
