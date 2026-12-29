import { useState, useEffect, useCallback } from 'react';
import { OllamaProvider, OpenRouterProvider, type ModelInfo, type OllamaModel } from '../services/ai/Providers';
import { SAFE_AVATAR_STATES } from '../services/ai/types';

interface AIProviderState {
  currentProvider: 'ollama' | 'openrouter' | 'openrouter-byok';
  selectedModel: string;
  openrouterApiKey?: string;
  ollamaModels: ModelInfo[];
  openrouterModels: string[];
  isConnected: boolean;
  connectionError?: string;
  isConnecting: boolean;
  ollamaConnected?: boolean;
  ollamaConnectionError?: string;
  platformKeyAvailable?: boolean;
}

const DEFAULT_MODEL: Record<'ollama' | 'openrouter' | 'openrouter-byok', string> = {
  ollama: 'llama3.1:latest',
  openrouter: 'openai/gpt-4o-mini',
  'openrouter-byok': 'openai/gpt-4o-mini',
};

export const useAIProvider = () => {
  const [state, setState] = useState<AIProviderState>({
    currentProvider: 'openrouter',
    selectedModel: DEFAULT_MODEL.openrouter,
    ollamaModels: [],
    openrouterModels: [
      'openai/gpt-4o-mini',
      'openai/gpt-4o',
      'anthropic/claude-3-5-haiku-latest',
      'google/gemini-2.0-flash-lite-001',
    ],
    isConnected: false,
    isConnecting: false,
    ollamaConnected: false,
  });

  const ollamaProvider = new OllamaProvider();
  const openrouterProvider = new OpenRouterProvider();

  const checkConnection = useCallback(async () => {
    setState(prev => ({ ...prev, isConnecting: true }));

    try {
      if (state.currentProvider === 'ollama') {
        const connected = await ollamaProvider.isConnected();
        const models = connected ? await ollamaProvider.listModels() : [];

        setState({
          ...state,
          ollamaModels: models,
          ollamaConnected: connected,
          connectionError: connected ? undefined : 'Ollama not running or not accessible',
          isConnecting: false,
        });
      } else if (state.currentProvider === 'openrouter-byok') {
        // A configured key is NOT the same as an authenticated key.
        // Run the server-mediated auth test against OpenRouter's /api/v1/key endpoint.
        if (!state.openrouterApiKey) {
          setState({
            ...state,
            isConnected: false,
            isConnecting: false,
            connectionError: 'OpenRouter API key required for BYOK mode',
          });
          return;
        }
        const authRes = await fetch('/api/ai/auth', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${state.openrouterApiKey}`,
          },
          signal: AbortSignal.timeout(10_000),
        });
        const authData = await authRes.json().catch(() => ({ ok: false, authenticated: false, error: 'Auth check failed' }));

        setState({
          ...state,
          isConnected: Boolean(authData.authenticated),
          isConnecting: false,
          connectionError: authData.authenticated
            ? undefined
            : (authData.error || 'OpenRouter authentication failed'),
        });
      } else {
        setState({ ...state, isConnected: true, isConnecting: false });
      }
    } catch (error) {
      setState({
        ...state,
        isConnected: false,
        connectionError: error instanceof Error ? error.message : 'Failed to check connection',
        isConnecting: false,
      });
    }
  }, [state.currentProvider, state.openrouterApiKey]);

  const authenticateApiKey = useCallback(async (key: string): Promise<{ authenticated: boolean; error?: string }> => {
    if (!key) {
      return { authenticated: false, error: 'API key required' };
    }
    const res = await fetch('/api/ai/auth', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${key}` },
      signal: AbortSignal.timeout(10_000),
    });
    const data = await res.json().catch(() => ({ ok: false, authenticated: false, error: 'Auth check failed' }));
    return {
      authenticated: Boolean(data.authenticated),
      error: data.authenticated ? undefined : (data.error || 'Authentication failed'),
    };
  }, []);

  const switchProvider = useCallback(async (providerId: 'ollama' | 'openrouter' | 'openrouter-byok') => {
    // Refresh models BEFORE updating state to avoid race conditions
    let models: ModelInfo[] = [];
    if (providerId === 'ollama') {
      models = await ollamaProvider.listModels().catch(() => []);
    }

    setState({
      currentProvider: providerId,
      selectedModel: DEFAULT_MODEL[providerId],
      openrouterApiKey: state.openrouterApiKey,
      ollamaModels: models,
      openrouterModels: [
        'openai/gpt-4o-mini',
        'openai/gpt-4o',
        'anthropic/claude-3-5-haiku-latest',
        'google/gemini-2.0-flash-lite-001',
      ],
      isConnected:
        providerId === 'ollama'
          ? models.length > 0
          : providerId === 'openrouter-byok'
            ? false
            : true,
      connectionError:
        providerId === 'ollama'
          ? undefined
          : providerId === 'openrouter-byok' && !state.openrouterApiKey
            ? 'API key required'
            : undefined,
      isConnecting: false,
      ollamaConnected: providerId === 'ollama',
    });
  }, [state.openrouterApiKey]);

  const setModel = useCallback((model: string) => {
    setState(prev => ({ ...prev, selectedModel: model }));
  }, []);

  const setApiKey = useCallback((key: string) => {
    openrouterProvider.setApiKey(key);
    // Storing/entering a key does NOT mean authenticated. isConnected stays false
    // until authenticateApiKey / checkConnection verifies against OpenRouter.
    setState(prev => ({
      ...prev,
      openrouterApiKey: key,
    }));
  }, []);

  const clearApiKey = useCallback(() => {
    openrouterProvider.setApiKey('');
    setState(prev => ({
      ...prev,
      openrouterApiKey: '',
      isConnected: false,
      connectionError: 'API key required',
    }));
  }, []);

  // Load settings from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('astheria-settings');
      if (stored) {
        const settings = JSON.parse(stored);
        if (settings.aiProvider) {
          const provider = settings.aiProvider as 'ollama' | 'openrouter' | 'openrouter-byok';
          if (provider === 'ollama') {
            setState(prev => ({
              ...prev,
              currentProvider: 'ollama',
              selectedModel: settings.selectedModel || DEFAULT_MODEL['ollama'],
              ollamaConnected: true,
            }));
          } else if (provider === 'openrouter-byok') {
            setState(prev => ({
              ...prev,
              currentProvider: 'openrouter-byok',
              selectedModel: settings.selectedModel || DEFAULT_MODEL['openrouter-byok'],
              // Key is NOT restored from localStorage (never persisted). isConnected stays false
              // until the user enters a key and passes the server-mediated auth test.
            }));
          } else {
            setState(prev => ({
              ...prev,
              currentProvider: 'openrouter',
              selectedModel: settings.selectedModel || DEFAULT_MODEL['openrouter'],
            }));
          }
        }
        if (settings.openrouterApiKey) {
          // Key is intentionally NOT restored from localStorage (keys are never persisted).
          // The user must enter it each session for security.
        }
      }
    } catch {
      // Use defaults
    }
  }, []);

  return {
    state,
    checkConnection,
    switchProvider,
    setModel,
    setApiKey,
    clearApiKey,
    authenticateApiKey,
    ollamaProvider,
    openrouterProvider,
    SAFE_AVATAR_STATES,
  };
};

// Build ProviderInfo[] for Settings from current provider state
export const getProviderInfo = (
  state: AIProviderState,
  ollamaProvider: OllamaProvider,
): Array<{
  id: 'ollama' | 'openrouter' | 'openrouter-byok';
  name: string;
  description: string;
  availableModels: (OllamaModel | string)[];
  isConnected: boolean;
  connectionError?: string;
  hasPlatformKey?: boolean;
  onSelect?: (providerId: 'ollama' | 'openrouter' | 'openrouter-byok') => void;
  onSetApiKey?: (key: string) => void;
  onSetModel?: (model: string) => void;
  onRefreshModels?: () => void;
  isLoading?: boolean;
}> => {
  return [
    {
      id: 'ollama',
      name: 'Local Ollama',
      description: 'Run models locally on your machine via Ollama (http://127.0.0.1:11434)',
      availableModels: state.ollamaModels.map((m) => ({
        id: m.id,
        name: m.name,
        model: m.id,
        size: Number(m.size) || 0,
        size_hex: '',
        digest: '',
        modified_at: '',
        family: '',
        parameter_size: '',
        quant_level: m.quantization || '',
      })),
      isConnected: state.currentProvider === 'ollama' ? Boolean(state.ollamaConnected) : false,
      connectionError: state.currentProvider === 'ollama' ? state.ollamaConnectionError : undefined,
      onRefreshModels: () => ollamaProvider.listModels(),
    },
    {
      id: 'openrouter',
      name: 'OpenRouter',
      description: 'Cloud inference via OpenRouter using a shared platform key',
      availableModels: state.openrouterModels,
      isConnected: state.currentProvider === 'openrouter',
      connectionError: state.currentProvider === 'openrouter' ? state.connectionError : undefined,
    },
    {
      id: 'openrouter-byok',
      name: 'OpenRouter (BYOK)',
      description: 'Cloud inference via OpenRouter using your own API key',
      availableModels: state.openrouterModels,
      isConnected: state.currentProvider === 'openrouter-byok' ? state.isConnected : false,
      connectionError:
        state.currentProvider === 'openrouter-byok' && !state.openrouterApiKey
          ? 'API key required'
          : state.currentProvider === 'openrouter-byok' && state.connectionError
            ? state.connectionError
            : undefined,
      hasPlatformKey: false,
    },
  ];
};

// Simplified hook for getting provider info
export const useAIProviderInfo = () => {
  const [loading, setLoading] = useState(true);
  const [ollamaAvailable, setOllamaAvailable] = useState(false);
  const [ollamaModels, setOllamaModels] = useState<ModelInfo[]>([]);
  const [connectionError, setConnectionError] = useState<string>();

  useEffect(() => {
    const check = async () => {
      setLoading(true);
      try {
        const ollamaProvider = new OllamaProvider();
        const connected = await ollamaProvider.isConnected();
        setOllamaAvailable(connected);
        if (connected) {
          setOllamaModels(await ollamaProvider.listModels());
        } else {
          setConnectionError('Ollama not running');
        }
      } catch (e) {
        setConnectionError(e instanceof Error ? e.message : 'Unknown error');
      }
      setLoading(false);
    };
    check();
  }, []);

  const openrouterModels = [
    { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini', description: 'Fast, cost-effective OpenAI model' },
    { id: 'openai/gpt-4o', name: 'GPT-4o', description: 'Powerful OpenAI model' },
    { id: 'anthropic/claude-3-5-haiku-latest', name: 'Claude 3.5 Haiku', description: 'Anthropic\'s fast model' },
    { id: 'google/gemini-2.0-flash-lite-001', name: 'Gemini 2.0 Flash Lite', description: 'Google\'s efficient model' },
  ];

  return {
    loading,
    ollamaAvailable,
    ollamaModels,
    openrouterModels,
    connectionError,
  };
};