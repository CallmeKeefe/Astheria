export interface SettingsState {
  aiProvider: 'ollama' | 'openrouter' | 'openrouter-byok';
  selectedModel: string;
  openrouterApiKey?: string;
  ollamaConnected: boolean;
  ollamaConnectionError?: string;
  installedModels: any[];
  sessionMode: string;
  theme: string;
  prefersReducedMotion: boolean;
}

export const DEFAULT_SETTINGS: SettingsState = {
  aiProvider: 'ollama',
  selectedModel: 'llama3.1:latest',
  ollamaConnected: false,
  installedModels: [],
  sessionMode: 'standard',
  theme: 'light',
  prefersReducedMotion: false,
};
