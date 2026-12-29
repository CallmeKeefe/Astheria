import { useEffect, useState, useMemo, useCallback } from 'react';
import { AvatarCanvas } from './components/AvatarCanvas';
import { UI, type CompanionProfile, type AppScreen, type SessionMode, type ThemeMode } from './components/UI';
import { Settings } from './components/Settings';
import { SettingsProvider, useSettings, type SettingsState } from './components/SettingsContext';
import type { VoiceInfo } from './types/audio';
import { useAIProvider, getProviderInfo } from './hooks/useAIProvider';
import { useCharacterAI } from './hooks/useCharacterAI';
import type { CharacterId } from './types/characterAI';
import type { AIServiceOptions } from './services/ai/AIService';
import './App.css';

// eslint-disable-next-line react/only-export-components
export const companionCatalog: CompanionProfile[] = [
  {
    id: 'astra',
    name: 'Astra',
    modelUrl: '/assets/characters/astra.svg',
    style: 'Teacher',
    personality: 'Clear and calm guidance',
    language: 'English',
    description: 'A focused study partner tuned for structured explanations and confidence-building practice.',
  },
  {
    id: 'mira',
    name: 'Mira',
    modelUrl: '/assets/characters/mira.svg',
    style: 'Companion',
    personality: 'Warm and conversational',
    language: 'English',
    description: 'A gentle companion for everyday conversation practice and context-rich learning.',
  },
];

type AppScreenWithSettings = AppScreen | 'settings';

function App() {
  const [userId] = useState<string>(() => {
    const stored = localStorage.getItem('asteria-user-id');
    if (stored) return stored;
    const newId = 'user-' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('asteria-user-id', newId);
    return newId;
  });

  const [screen, setScreen] = useState<AppScreenWithSettings>(() => {
    if (typeof window === 'undefined') return 'home';
    const params = new URLSearchParams(window.location.search);
    const s = params.get('screen') as AppScreenWithSettings;
    if (s && ['home', 'companions', 'precall', 'session', 'summary', 'settings'].includes(s)) return s;
    return 'home';
  });

  const [modelUrl, setModelUrl] = useState<string>('/assets/characters/astra.svg');
  const [selectedCompanion, setSelectedCompanion] = useState<CompanionProfile>(companionCatalog[0]);
  const [sessionSeconds, setSessionSeconds] = useState<number>(0);
  const [settings, setSettings] = useSettings();

  const { state, switchProvider, setModel, setApiKey, clearApiKey, checkConnection, ollamaProvider } = useAIProvider();
  const { getCharacterConfig } = useCharacterAI();

  const aiProviders = useMemo(
    () => getProviderInfo(state, ollamaProvider),
    [state, ollamaProvider],
  );

// Determine character-specific AI config based on selected companion
  const characterId: CharacterId = selectedCompanion.id === 'mira' ? 'mira' : 'astra';
  const characterConfig = getCharacterConfig(characterId);

  const providerOptions: AIServiceOptions = {
    aiProvider: characterConfig.provider || state.currentProvider,
    selectedModel: characterConfig.model || state.selectedModel,
    openrouterApiKey: state.openrouterApiKey,
    characterPersona: characterConfig.persona?.systemPrompt,
  };

  const sessionMode: SessionMode = settings.sessionMode as SessionMode;
  const theme: ThemeMode = settings.theme as ThemeMode;

  useEffect(() => {
    if (settings.prefersReducedMotion) {
      document.documentElement.setAttribute('data-reduced-motion', 'true');
    } else {
      document.documentElement.removeAttribute('data-reduced-motion');
    }
  }, [settings.prefersReducedMotion]);

  useEffect(() => {
    if (screen !== 'session') return;
    const intervalId = window.setInterval(() => {
      setSessionSeconds((previous) => previous + 1);
    }, 1000);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [screen]);

  const handleSelectCompanion = (companion: CompanionProfile) => {
    setSelectedCompanion(companion);
    setModelUrl(companion.modelUrl);
    setScreen('precall');
  };

  const handleProceedToSession = () => {
    setSessionSeconds(0);
    setScreen('session');
  };

  const handleEndSession = () => {
    if (window.confirm('End this session? Your transcript will be cleared.')) {
      setScreen('summary');
    }
  };

  const handleSettingsChange = useCallback(
    (newSettings: SettingsState) => {
      setSettings(newSettings);

      // Keep the provider hook (single source of truth) in sync with settings changes.
      if (newSettings.aiProvider !== settings.aiProvider) {
        switchProvider(newSettings.aiProvider as 'ollama' | 'openrouter' | 'openrouter-byok');
      }
      if (newSettings.selectedModel !== settings.selectedModel) {
        setModel(newSettings.selectedModel);
      }
      if (newSettings.openrouterApiKey !== settings.openrouterApiKey) {
        if (newSettings.openrouterApiKey) {
          setApiKey(newSettings.openrouterApiKey);
        } else {
          clearApiKey();
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings, setSettings, switchProvider, setModel, setApiKey, clearApiKey],
  );

  const availableLanguages = useMemo(() => {
    const langs = new Set(companionCatalog.map(c => c.language));
    return Array.from(langs).sort();
  }, []);

  const voices: VoiceInfo[] = [];

  return (
      <main className="app-container">
        <div className="app-shell">
        <AvatarCanvas modelUrl={modelUrl} />
        {screen === 'settings' ? (
          <Settings
            settings={settings}
            onSettingsChange={handleSettingsChange}
            availableLanguages={availableLanguages}
            voices={voices}
            onReturn={() => setScreen('home')}
            aiProviders={aiProviders}
            checkConnection={checkConnection}
          />
        ) : (
          <UI
            screen={screen as AppScreen}
            onStartSession={() => setScreen('companions')}
            onReturnHome={() => setScreen('home')}
            onOpenSettings={() => setScreen('settings')}
            onSelectCompanion={handleSelectCompanion}
            selectedCompanion={selectedCompanion}
            onProceedToSession={handleProceedToSession}
            onEndSession={handleEndSession}
            sessionMode={sessionMode}
            onSessionModeChange={(mode) => handleSettingsChange({ ...settings, sessionMode: mode })}
            sessionSeconds={sessionSeconds}
            theme={theme}
            onThemeChange={(t) => handleSettingsChange({ ...settings, theme: t })}
            userId={userId}
            providerOptions={providerOptions}
            currentProvider={state.currentProvider}
          />
        )}
        </div>
      </main>
  );
}

function AppWithSettings() {
  return (
    <SettingsProvider>
      <App />
    </SettingsProvider>
  );
}

export default AppWithSettings;
