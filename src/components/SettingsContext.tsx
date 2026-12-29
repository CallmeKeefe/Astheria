import React, { createContext, useContext, useState, useMemo } from 'react';
import type { SettingsState } from './types';
import { DEFAULT_SETTINGS } from './types';

interface SettingsContextValue {
  settings: SettingsState;
  setSettings: React.Dispatch<React.SetStateAction<SettingsState>>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SettingsState>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('astheria-settings');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') {
            delete (parsed as any).openrouterApiKey;
          }
          return { ...DEFAULT_SETTINGS, ...parsed };
        }
      } catch {
        // Use defaults
      }
    }
    return DEFAULT_SETTINGS;
  });

  // Persist non-secret settings only.
  React.useEffect(() => {
    const { openrouterApiKey: _omit, ...persisted } = settings;
    void _omit;
    try {
      localStorage.setItem('astheria-settings', JSON.stringify(persisted));
    } catch {
      // ignore
    }
  }, [settings]);

  const value = useMemo(() => ({ settings, setSettings }), [settings]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): [SettingsState, React.Dispatch<React.SetStateAction<SettingsState>>] {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return [ctx.settings, ctx.setSettings];
}

export function useSettingsContext() {
  return useSettings();
}

export type { SettingsState } from './types';
export { DEFAULT_SETTINGS } from './types';
