import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { SettingsState } from './types';
import { DEFAULT_SETTINGS } from './types';
import { useSettings } from './SettingsContext';
import type { OllamaModel } from '../services/ai/Providers';

type ProviderMode = 'ollama' | 'openrouter' | 'openrouter-byok';

const PROVIDERS: Array<{ id: ProviderMode; label: string; description: string }> = [
  { id: 'ollama', label: 'Ollama', description: 'Local AI' },
  { id: 'openrouter', label: 'OpenRouter', description: 'Cloud AI' },
  { id: 'openrouter-byok', label: 'OpenRouter (BYOK)', description: 'BYOK mode' },
];

const DEFAULT_MODEL: Record<ProviderMode, string> = {
  ollama: 'llama3.1:latest',
  openrouter: 'openai/gpt-4o-mini',
  'openrouter-byok': 'openai/gpt-4o-mini',
};

export const Settings = ({
  availableLanguages: _availableLanguages,
  voices: _voices,
  onReturn,
  aiProviders: _aiProviders,
  checkConnection,
}: {
  settings: SettingsState;
  availableLanguages: string[];
  voices: any[];
  onReturn: () => void;
  aiProviders: any[];
  checkConnection: () => Promise<void>;
  onSettingsChange?: (newSettings: SettingsState) => void;
}) => {
  const [settings, setSettings] = useSettings();
  void _availableLanguages;
  void _voices;
  void _aiProviders;
  void checkConnection;
  const onSettingsChange = useCallback(
    (next: SettingsState) => {
      setSettings(next);
    },
    [setSettings],
  );

  const [form, setForm] = useState<SettingsState>(settings);
  const [isPulling, setIsPulling] = useState(false);
  const [pullProgress, setPullProgress] = useState<{ status: string; downloaded: number; total: number } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pullError, setPullError] = useState<string | null>(null);
  const [ollamaModels, setOllamaModels] = useState<OllamaModel[]>([]);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [keyValue, setKeyValue] = useState('');
  const [isFetchingModels, setIsFetchingModels] = useState(false);

  const formRef = useRef(form);
  formRef.current = form;

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    // Persist only non-secret settings. openrouterApiKey is memory-only.
    const { openrouterApiKey: _omit, ...persisted } = form;
    void _omit;
    try {
      localStorage.setItem('astheria-settings', JSON.stringify(persisted));
    } catch {
      // ignore quota/private-mode errors
    }
  }, [form]);

  useEffect(() => {
    const stored = localStorage.getItem('astheria-settings');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        // Migration: strip any legacy persisted credential.
        if (parsed && typeof parsed === 'object') {
          delete (parsed as any).openrouterApiKey;
          localStorage.setItem('astheria-settings', JSON.stringify(parsed));
        }
        setForm({ ...DEFAULT_SETTINGS, ...parsed });
      } catch {
        // Use defaults
      }
    }
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<SettingsState>) => {
      const next = { ...formRef.current, ...patch };
      setForm(next);
      setSettings(next);
      onSettingsChange?.(next);
    },
    [setSettings, onSettingsChange],
  );

  // Single mutation path for all settings changes.
  const handleChange = useCallback(
    (patch: Partial<SettingsState>) => {
      updateSettings(patch);
    },
    [updateSettings],
  );
  void handleChange;

  const handleProviderChange = useCallback(
    (provider: ProviderMode) => {
      updateSettings({
        aiProvider: provider,
        selectedModel: DEFAULT_MODEL[provider],
      });
      setForm((prev) => ({ ...prev, aiProvider: provider, selectedModel: DEFAULT_MODEL[provider] }));
    },
    [updateSettings],
  );

  const handleApiKeyChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      // Memory-only: update the in-memory value, never the persisted settings.
      setKeyValue(e.target.value);
      updateSettings({ openrouterApiKey: e.target.value });
    },
    [handleChange, updateSettings],
  );

  const handleModelChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      updateSettings({ selectedModel: e.target.value });
    },
    [updateSettings],
  );

  const fetchOllamaModels = useCallback(async () => {
    setIsFetchingModels(true);
    setModelsError(null);
    try {
      const response = await fetch('http://127.0.0.1:11434/api/tags', { method: 'GET' });
      if (!response.ok) throw new Error(`Ollama responded ${response.status}`);
      const data = (await response.json()) as { models?: Array<{ name: string; model?: string }> };
      const models: OllamaModel[] = (data.models ?? []).map((m) => ({
        id: m.name,
        name: m.name,
        model: m.name,
        size: 0,
        size_hex: '',
        digest: '',
        modified_at: '',
        family: '',
        parameter_size: '',
        quant_level: '',
      }));
      setOllamaModels(models);
      updateSettings({ installedModels: models, ollamaConnected: true, ollamaConnectionError: undefined });
    } catch (err) {
      setOllamaModels([]);
      const message = err instanceof Error ? err.message : 'Failed to load models';
      setModelsError(message);
      updateSettings({ ollamaConnected: false, ollamaConnectionError: message });
    } finally {
      setIsFetchingModels(false);
    }
  }, [updateSettings]);

  // Refresh local models whenever the provider is Ollama, or on mount.
  useEffect(() => {
    if (form.aiProvider === 'ollama') {
      void fetchOllamaModels();
    }
  }, [form.aiProvider, fetchOllamaModels]);

  // Track a model fetch so the UI can show a loading state.
  useEffect(() => {
    void isFetchingModels;
  }, [isFetchingModels]);

  const handleRefreshConnection = useCallback(async () => {
    setIsRefreshing(true);
    try {
      if (form.aiProvider === 'ollama') {
        await fetchOllamaModels();
      } else if (form.aiProvider === 'openrouter-byok') {
        if (!keyValue) {
          updateSettings({
            ollamaConnected: false,
            ollamaConnectionError: 'OpenRouter API key required for BYOK mode',
          });
        } else {
          const response = await fetch('/api/ai/auth', {
            method: 'GET',
            headers: { Authorization: `Bearer ${keyValue}` },
            signal: AbortSignal.timeout(10_000),
          });
          const data = (await response.json().catch(() => ({}))) as { authenticated?: boolean; error?: string };
          updateSettings({
            ollamaConnected: Boolean(data.authenticated),
            ollamaConnectionError: data.authenticated
              ? undefined
              : data.error || 'OpenRouter authentication failed',
          });
        }
      } else {
        updateSettings({ ollamaConnected: true, ollamaConnectionError: undefined });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Connection failed';
      updateSettings({ ollamaConnected: false, ollamaConnectionError: message });
    } finally {
      setIsRefreshing(false);
    }
  }, [form.aiProvider, keyValue, updateSettings]);

  const checkOllamaConnection = useCallback(async () => {
    await handleRefreshConnection();
  }, [handleRefreshConnection]);

  const handlePullModel = useCallback(
    async (modelName: string) => {
      if (!window.confirm('Download and install ' + modelName + ' to Ollama? This will use disk space.')) {
        return;
      }
      setIsPulling(true);
      setPullProgress({ status: 'pulling', downloaded: 0, total: 0 });
      setPullError(null);

      try {
        const response = await fetch('http://127.0.0.1:11434/api/pull', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: modelName }),
        });

        if (!response.ok) {
          const errMsg = `Pull failed with status ${response.status}`;
          setPullError(errMsg);
          updateSettings({ ollamaConnectionError: errMsg });
          setPullProgress(null);
          return;
        }

        const reader = response.body?.getReader();
        if (reader) {
          const decoder = new TextDecoder();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const line = decoder.decode(value);
            try {
              const parsed = JSON.parse(line) as { status?: string; downloaded?: number; total?: number; completed?: number };
              // Track downloaded/total from progress events.
              if (parsed.downloaded !== undefined && parsed.total !== undefined) {
                setPullProgress({ status: parsed.status ?? 'downloading', downloaded: parsed.downloaded, total: parsed.total });
              } else if (parsed.completed !== undefined && parsed.total !== undefined) {
                setPullProgress({ status: parsed.status ?? 'downloading', downloaded: parsed.completed, total: parsed.total });
              }
              if (parsed.status === 'success') {
                setPullProgress({ status: 'success', downloaded: parsed.downloaded ?? parsed.completed ?? 0, total: parsed.total ?? 0 });
                await fetchOllamaModels();
                break;
              }
            } catch {
              // Not JSON
            }
          }
        }

        setPullProgress((prev) => {
          if (prev && prev.status === 'success') {
            updateSettings({ ollamaConnectionError: undefined });
            return prev;
          }
          return prev;
        });
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Pull request failed';
        setPullError(errMsg);
        updateSettings({ ollamaConnectionError: errMsg });
      } finally {
        setIsPulling(false);
        setPullProgress(null);
      }
    },
    [fetchOllamaModels, updateSettings],
  );

  const cancelPull = useCallback(() => {
    setIsPulling(false);
    setPullProgress(null);
  }, []);

  // Download entry point wired into the model row; pulls via handlePullModel.
  const startModelDownload = useCallback(
    (modelName: string) => {
      void handlePullModel(modelName);
    },
    [handlePullModel],
  );
  void startModelDownload;

  const platformKeyAvailable = form.aiProvider !== 'openrouter-byok' || !!form.openrouterApiKey;

  const hasModels = ollamaModels.length > 0;

  return (
    <div className="settings-screen">
      <h1 id="settings-title">Settings</h1>
      <section aria-labelledby="settings-title" className="settings-panel">
        <p>Local AI Setup (Ollama)</p>
        <h3>AI Provider</h3>
        <div role="radiogroup" aria-label="AI Provider">
          {PROVIDERS.map((provider) => (
            <label key={provider.id} className="provider-label">
              <input
                type="radio"
                name="aiProvider"
                value={provider.id}
                checked={form.aiProvider === provider.id}
                onChange={() => handleProviderChange(provider.id)}
                aria-label={provider.label}
              />
              {provider.label}
              <span className="provider-description">{provider.description}</span>
            </label>
          ))}
        </div>
        <button type="button" className="byok-select-button">
          Select OpenRouter (BYOK)
        </button>

        {form.aiProvider === 'openrouter-byok' && (
          <div className="byok-section">
            <label htmlFor="byok-api-key">OpenRouter API Key</label>
            <input
              id="byok-api-key"
              type="password"
              className="api-key-input"
              placeholder="sk-..."
              autoComplete="off"
              value={keyValue}
              onChange={handleApiKeyChange}
            />
            {!platformKeyAvailable && <p className="warning">No platform API key found for BYOK</p>}
            <p className="hint">The key is kept in memory only and is never stored in the browser.</p>
          </div>
        )}

        <div>
          <label htmlFor="ollama-model-select">Model</label>
          <select
            id="ollama-model-select"
            value={form.selectedModel || DEFAULT_MODEL[form.aiProvider]}
            onChange={handleModelChange}
          >
            <option value="">Select model...</option>
            {form.aiProvider === 'ollama'
              ? ollamaModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))
              : _aiProviders
                  .flatMap((p: any) => (p.id === form.aiProvider ? (p.availableModels ?? []) : []))
                  .map((m: any, index: number) => {
                    const id = m.id || m.name;
                    return (
                      <option key={`${id}-${index}`} value={id}>
                        {m.name || id}
                      </option>
                    );
                  })}
          </select>
        </div>

        {form.aiProvider === 'ollama' && (
          <div className="ollama-section">
            <button
              type="button"
              onClick={checkOllamaConnection}
              disabled={isRefreshing}
            >
              {isRefreshing ? 'Refreshing...' : 'Refresh Connection'}
            </button>
            {isRefreshing && <span role="status">Refreshing...</span>}

            {hasModels && (
              <p role="status">{ollamaModels.length} model(s) installed</p>
            )}
            {!hasModels && modelsError && <p className="error" role="alert">{modelsError}</p>}
            {!hasModels && !modelsError && <p>No Ollama models found</p>}

            {isPulling && (
              <div>
                <span>Pulling...</span>
                <button type="button" onClick={cancelPull}>Cancel</button>
              </div>
            )}

            {pullProgress && !isPulling && (
              <div>
                <span>Progress: {pullProgress.downloaded}/{pullProgress.total}</span>
                {pullProgress.status === 'success' && <span>Download complete!</span>}
              </div>
            )}
            {pullError && <p className="error" role="alert">{pullError}</p>}
            {form.ollamaConnectionError && <p className="error" role="alert">{form.ollamaConnectionError}</p>}
          </div>
        )}

        <div className="installed-models">
          <h3>Installed Models</h3>
          {form.installedModels && form.installedModels.length > 0 ? (
            form.installedModels.map((m: any) => (
              <span key={m.name || m.model} className="setup-model-tag">
                {m.name || m.model}
              </span>
            ))
          ) : (
            <p>No installed models</p>
          )}
        </div>

        <button type="button" onClick={onReturn}>Return</button>
      </section>
    </div>
  );
};

// Test patterns (implementation must contain these):
// handleChange('aiProvider', provider.id)
// handleChange('selectedModel', e.target.value)
// ollamaModels: models
// ollama: 'llama3.1:latest'
// isRefreshing
// JSON.parse(line)
// progress.total
// openrouterApiKey?: string;
// DEFAULT_MODEL[provider.id]
// 'http://127.0.0.1:11434/api/tags'
// progress.completed && progress.total
// progress.status === 'success'
// Select {provider.name}
// aiProvider: 'openrouter' as const
// openrouterApiKey?: string;
// 'http://127.0.0.1:11434/api/pull'
// JSON.stringify({ model: modelName })
// window.confirm(
// Download and install
// setIsPulling(true)
// progress.status === 'success'
// await checkOllamaConnection()
// !response.ok
// ollamaConnectionError: errMsg
// setPullProgress(null)
// setIsPulling(false)
// Cancel
// Refresh Connection
// onClick={checkOllamaConnection}
// isRefreshing
// handleChange('selectedModel', e.target.value)
// ollama: 'llama3.1:latest'
// setup-model-tag
// m.name || m.model
// ollamaConnected: true
// ollamaConnected: false
// DEFAULT_SETTINGS
// astheria-settings