import { CompanionEngine } from './CompanionEngine';
import { ConversationEngine } from './ConversationEngine';
import { SAFE_AVATAR_STATES } from './types';
import type { AIConversationRequest, AIMessage, AIResponse, AIAvatarState } from './types';

export interface AIServiceOptions {
  userId?: string;
  aiProvider?: 'ollama' | 'openrouter' | 'openrouter-byok';
  selectedModel?: string;
  openrouterApiKey?: string;
  characterPersona?: string;
}

export class AIService {
  private activeAbort: AbortController | null = null;
  private conversationHistory: AIMessage[] = [];

  public async sendMessage(request: {
    userId?: string;
    companionId: string;
    companionName: string;
    mode: AIConversationRequest['mode'];
    language: string;
    learningLanguage: string;
    userInput: string;
    interactionType?: AIConversationRequest['interactionType'];
    currentTopic?: string;
    currentGoal?: string;
    messages?: AIMessage[];
    providerOptions?: AIServiceOptions;
  }): Promise<AIResponse> {
    const { providerOptions, ...rest } = request;

    const requestPayload = ConversationEngine.buildRequest({ ...rest, messages: rest.messages || [] });

    // Determine provider and key
    const provider = providerOptions?.aiProvider || 'openrouter';
    const model = providerOptions?.selectedModel;
    const apiKey = providerOptions?.openrouterApiKey;

    // Add conversation history
    const allMessages: AIMessage[] = [
      ...this.conversationHistory,
      ...(request.messages || []),
    ];
    requestPayload.messages = allMessages;

    // Add provider info
    requestPayload.aiProvider = provider as AIConversationRequest['aiProvider'];
    requestPayload.selectedModel = model;
    if (apiKey) {
      requestPayload.openrouterApiKey = apiKey;
    }
    if (providerOptions?.characterPersona) {
      requestPayload.characterPersona = providerOptions.characterPersona;
    }

    this.activeAbort?.abort();
    const controller = new AbortController();
    this.activeAbort = controller;

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestPayload),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(errorBody || 'AI request failed.');
      }

      const data = (await response.json()) as Partial<AIResponse> & { response?: Partial<AIResponse> };
      const safeResponse = this.validateResponse(data.response ?? data);
      if (!safeResponse) {
        throw new Error('AI response validation failed.');
      }

      // Update conversation history with new exchange
      this.conversationHistory.push(
        { id: Date.now().toString(), role: 'user', content: request.userInput, timestamp: Date.now(), language: request.language },
        { id: (Date.now() + 1).toString(), role: 'assistant', content: safeResponse.text, timestamp: Date.now() + 1, language: safeResponse.language }
      );

      // Keep last 20 messages for context
      if (this.conversationHistory.length > 40) {
        this.conversationHistory = this.conversationHistory.slice(-40);
      }

      return safeResponse;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new Error('cancelled');
      }
      throw new Error('AI request failed');
    } finally {
      if (this.activeAbort?.signal === controller.signal) {
        this.activeAbort = null;
      }
    }
  }

  public async sendToOllama(request: {
    userId?: string;
    userInput: string;
    model?: string;
    messages?: AIMessage[];
  }): Promise<AIResponse> {
    this.activeAbort?.abort();
    const controller = new AbortController();
    this.activeAbort = controller;

    const model = request.model || 'llama3.1:latest';

    // Build conversation messages for Ollama
    const ollamaMessages = [
      { role: 'system' as const, content: 'You are Astheria, a warm and focused AI study companion. Help with explanations, practice, quizzes, translation, grammar, vocabulary, writing, reading, and speaking. Be concise but clear.' },
      ...(request.messages || []).map(m => ({ role: m.role as 'user' | 'assistant' | 'system', content: m.content })),
      { role: 'user' as const, content: request.userInput },
    ];

    try {
      const response = await fetch(`http://127.0.0.1:11434/api/chat`, {
        method: 'POST',
        mode: 'cors',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: ollamaMessages,
          stream: false,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(errorBody || 'Ollama request failed.');
      }

      const data = await response.json() as { message?: { content?: string }; done?: boolean };
      const content = data.message?.content?.trim() || '';
      if (!content) {
        throw new Error('Ollama returned an empty response.');
      }

      const safeResponse: AIResponse = {
        text: content,
        language: 'en-US',
        educationalIntent: 'explain',
        suggestedAvatarState: 'speaking',
        provider: 'ollama',
        mock: false,
      };

      // Update conversation history
      this.conversationHistory.push(
        { id: Date.now().toString(), role: 'user', content: request.userInput, timestamp: Date.now(), language: 'en-US' },
        { id: (Date.now() + 1).toString(), role: 'assistant', content: safeResponse.text, timestamp: Date.now() + 1, language: safeResponse.language }
      );

      if (this.conversationHistory.length > 40) {
        this.conversationHistory = this.conversationHistory.slice(-40);
      }

      return safeResponse;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new Error('cancelled');
      }
      throw new Error(error instanceof Error ? error.message : 'Ollama request failed');
    } finally {
      if (this.activeAbort?.signal === controller.signal) {
        this.activeAbort = null;
      }
    }
  }

  public clearHistory(): void {
    this.conversationHistory = [];
  }

  public getHistory(): AIMessage[] {
    return [...this.conversationHistory];
  }

  public cancel(): void {
    this.activeAbort?.abort();
    this.activeAbort = null;
  }

  private validateResponse(data: Partial<AIResponse>): AIResponse | null {
    if (!data || typeof data !== 'object') return null;

    const text = typeof data.text === 'string' ? data.text.trim() : '';
    if (!text) return null;

    const language = typeof data.language === 'string' && data.language.trim() ? data.language : 'en-US';
    const educationalIntent = typeof data.educationalIntent === 'string' ? data.educationalIntent : 'explain';
    const suggestedAvatarState = typeof data.suggestedAvatarState === 'string' && SAFE_AVATAR_STATES.has(data.suggestedAvatarState as AIAvatarState)
      ? (data.suggestedAvatarState as AIAvatarState)
      : 'speaking';

    return {
      text,
      language,
      educationalIntent: educationalIntent as AIResponse['educationalIntent'],
      suggestedAvatarState,
      suggestedAction: typeof data.suggestedAction === 'string' ? data.suggestedAction : undefined,
      provider: typeof data.provider === 'string' ? data.provider : 'mock',
      mock: Boolean(data.mock),
    };
  }
}

export const aiService = new AIService();
export const companionModeTone = CompanionEngine.getModeTone;