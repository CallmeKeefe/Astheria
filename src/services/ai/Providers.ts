export interface AIProvider {
  id: 'ollama' | 'openrouter';
  name: string;
  isConnected(): Promise<boolean>;
  listModels(): Promise<ModelInfo[]>;
  selectModel(modelId: string): void;
  chat(request: OllamaChatRequest): Promise<OllamaChatResponse>;
  healthCheck(): Promise<boolean>;
}

export interface ModelInfo {
  id: string;
  name: string;
  size?: string;
  contextLength?: number;
  quantization?: string;
}

export interface OllamaModel {
  id: string;
  name: string;
  model: string;
  size: number;
  size_hex: string;
  digest: string;
  modified_at: string;
  family: string;
  parameter_size: string;
  quant_level: string;
}

export interface OllamaChatRequest {
  model: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  stream?: boolean;
  options?: Record<string, unknown>;
}

export interface OllamaChatResponse {
  model: string;
  created_at: string;
  message: {
    role: string;
    content: string;
  };
  done: boolean;
  done_reason?: string;
}

export interface OpenRouterChatRequest {
  model: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
}

export interface OpenRouterChatResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
}

// Ollama Provider implementation
export class OllamaProvider {
  id = 'ollama' as const;
  name = 'Local Ollama';
  private baseUrl = 'http://127.0.0.1:11434';
  private selectedModel = '';

  async isConnected(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, {
        method: 'GET',
        mode: 'cors',
        headers: { 'Accept': 'application/json' },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<ModelInfo[]> {
    if (!await this.isConnected()) {
      throw new Error('Ollama is not running or not accessible');
    }

    const response = await fetch(`${this.baseUrl}/api/tags`, {
      method: 'GET',
      mode: 'cors',
    });

    if (!response.ok) {
      throw new Error(`Failed to list Ollama models: ${response.status}`);
    }

    const data = await response.json();
    return (data.models || []).map((m: any) => ({
      id: m.name || m.model || '',
      name: m.name || m.model || 'Unknown',
      size: m.size || undefined,
      contextLength: m.context_length,
      quantization: m.quant_level,
    }));
  }

  selectModel(modelId: string): void {
    this.selectedModel = modelId;
  }

  async chat(request: OllamaChatRequest): Promise<OllamaChatResponse> {
    if (!await this.isConnected()) {
      throw new Error('Ollama is not running');
    }

    if (!this.selectedModel) {
      throw new Error('No model selected');
    }

    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      mode: 'cors',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...request,
        model: this.selectedModel,
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama chat failed: ${response.status}`);
    }

    return response.json() as Promise<OllamaChatResponse>;
  }

  async healthCheck(): Promise<boolean> {
    return this.isConnected();
  }

  async checkConnection(): Promise<{ connected: boolean; version?: string; error?: string }> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, {
        method: 'GET',
        mode: 'cors',
        headers: { 'Accept': 'application/json' },
      });
      if (!response.ok) {
        return { connected: false, error: `Ollama not responding: ${response.status}` };
      }
      const data = await response.json();
      return {
        connected: true,
        version: data.version,
      };
    } catch (error) {
      return {
        connected: false,
        error: error instanceof Error ? error.message : 'Cannot reach Ollama',
      };
    }
  }

  async pullModel(model: string, _onProgress?: (status: string) => void): Promise<{ success: boolean; error?: string; progress?: string }> {
    if (!await this.isConnected()) {
      return { success: false, error: 'Ollama is not running' };
    }

    try {
      const response = await fetch(`${this.baseUrl}/api/pull`, {
        method: 'POST',
        mode: 'cors',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ model }),
        // Note: Ollama pull SSE streaming is complex in browser-only context.
        // For now, use standard fetch; full SSE progress would require
        // an event source or repeated fetch polling.
      });

      const data = await response.json();

      if (response.ok && data.status === 'success') {
        return { success: true };
      }

      return { success: false, error: data.error || `Pull failed: ${response.status}` };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Pull failed' };
    }
  }
}

// OpenRouter Provider implementation
export class OpenRouterProvider {
  id = 'openrouter' as const;
  name = 'OpenRouter';
  private baseUrl = 'https://openrouter.ai/api/v1';
  private apiKey = '';
  private selectedModel = 'openai/gpt-4o-mini';

  setApiKey(key: string): void {
    this.apiKey = key;
  }

  setModel(model: string): void {
    this.selectedModel = model;
  }

  async isConnected(): Promise<boolean> {
    return !!this.apiKey;
  }

  async listModels(): Promise<ModelInfo[]> {
    // OpenRouter doesn't have a models endpoint in same way
    // Return commonly used models for AI tutoring
    return [
      { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini', contextLength: 128000 },
      { id: 'openai/gpt-4o', name: 'GPT-4o', contextLength: 128000 },
      { id: 'openai/chatgpt-4o-latest', name: 'ChatGPT-4o Latest', contextLength: 128000 },
      { id: 'anthropic/claude-3-5-haiku-latest', name: 'Claude 3.5 Haiku', contextLength: 200000 },
      { id: 'google/gemini-2.0-flash-lite-001', name: 'Gemini 2.0 Flash Lite', contextLength: 1000000 },
    ];
  }

  selectModel(modelId: string): void {
    this.selectedModel = modelId;
  }

  async chat(request: OllamaChatRequest): Promise<OllamaChatResponse> {
    if (!this.apiKey) {
      throw new Error('OpenRouter API key not configured');
    }

    const openRouterRequest: OpenRouterChatRequest = {
      model: this.selectedModel,
      messages: request.messages,
      temperature: 0.7,
      max_tokens: 500,
    };

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://github.com/CallmeKeefe/Astheria',
        'X-Title': 'Astheria AI Companion',
      },
      body: JSON.stringify(openRouterRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error?.message || `OpenRouter error: ${response.status}`);
    }

    const data = await response.json() as OpenRouterChatResponse;

    return {
      model: data.model,
      created_at: new Date(data.created * 1000).toISOString(),
      message: data.choices[0]?.message || { role: 'assistant', content: '' },
      done: true,
    };
  }

  async healthCheck(): Promise<boolean> {
    if (!this.apiKey) return false;

    try {
      const response = await fetch(`${this.baseUrl}/auth/key`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

// Provider factory
export const getProvider = (providerId: 'ollama' | 'openrouter'): AIProvider => {
  if (providerId === 'ollama') {
    return new OllamaProvider() as unknown as AIProvider;
  }
  return new OpenRouterProvider() as unknown as AIProvider;
};