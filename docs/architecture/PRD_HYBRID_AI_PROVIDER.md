# Astheria 2.0 — Hybrid AI Provider PRD

## Overview

Astheria must support two AI inference modes:
1. **Local AI** via Ollama (locally installed models)
2. **Cloud AI** via OpenRouter BYOK (user's own API key)

Users select their preferred provider through Settings.

---

## Current State Audit

### Existing Implementation

| Component | Status | Location |
|-----------|--------|----------|
| API Endpoint | ✅ Exists | `api/ai/chat.ts` |
| AI Service | ✅ Exists | `src/services/ai/AIService.ts` |
| Tutor Engine | ✅ Exists | `src/services/ai/TutorEngine.ts` |
| Types | ✅ Exists | `src/services/ai/types.ts` |
| Vercel Config | ✅ Configured | `vercel.json` |
| Settings UI | ✅ Exists | `src/components/Settings.tsx` |

### Current Limitations

1. **Conversation History NOT PRESERVED**: `messages: []` always empty in UI.tsx:197
2. **Settings speech controls NOT CONNECTED**: Rate/pitch/volume saved but not used in TTS
3. **No Provider Selection UI**: Only OpenRouter with dev API key
4. **No Ollama Support**: No local inference capability
5. **Fallback to Mock**: Without API key, uses `buildFallbackResponse()`


---

## Architecture Requirements

### Provider A: Ollama Local

**Architecture Constraint**: Vercel serverless functions cannot reach localhost Ollama on user's machine.

**Solution**: Direct browser-to-local-Ollama connection for local inference.

**Security**: Use `OLLAMA_ORIGINS` to whitelist Astheria origins only.

**API Endpoint**: `http://127.0.0.1:11434/api/chat`

### Provider B: OpenRouter BYOK

**Requirements**:
- User-provided API key
- Client-side configuration
- Server-side request forwarding with credential passing
- Connection testing
- Model selection from provider

**Security**:
- Keys never in frontend code
- Never logged
- Never stored in localStorage
- In-memory only per request
- HTTPS required for cloud requests

---

## Implementation Plan

### Phase 1: Provider Abstraction Layer

Create `src/services/ai/Providers.ts`:
```typescript
export interface AIProvider {
  id: 'ollama' | 'openrouter';
  name: string;
  isConnected(): Promise<boolean>;
  listModels(): Promise<ModelInfo[]>;
  selectModel(modelId: string): void;
  chat(request: ChatRequest): Promise<ChatResponse>;
  healthCheck(): Promise<boolean>;
}

export interface ModelInfo {
  id: string;
  name: string;
  size?: string;
  contextLength?: number;
  quantization?: string;
}
```

### Phase 2: Ollama Provider

Create `src/services/ai/OllamaProvider.ts`:
- Detect Ollama at `http://127.0.0.1:11434`
- List models via `/api/tags`
- Chat via `/api/chat` with streaming support
- Handle CORS with `OLLAMA_ORIGINS` env var

### Phase 3: OpenRouter BYOK Provider

Modify `api/ai/chat.ts` to:
- Accept `provider: 'ollama' | 'openrouter'` in request
- Accept optional `apiKey` in request body (for BYOK)
- Route to appropriate provider
- Maintain existing server-side OPENROUTER_API_KEY for dev

**Security Boundary**:
```
User → Frontend (localStorage for provider/model) 
     → API (request-scoped apiKey from user)
     → Ollama (direct browser, NOT through API)
     → OpenRouter (with user's key, not developer's)
```

### Phase 4: Settings Integration

Extend `Settings.tsx`:
- Provider selection dropdown
- Ollama connection status indicator
- Local model selector
- OpenRouter API key input (masked)
- Test connection button
- Model details display

### Phase 5: Conversation Context Fix

Fix `UI.tsx`:
```typescript
const [conversationHistory, setConversationHistory] = useState<AIMessage[]>([]);

// After each exchange:
const newMessage = { role: 'user', content: userInput, ... };
const assistantMessage = { role: 'assistant', content: response.text, ... };
setConversationHistory(prev => [...prev, newMessage, assistantMessage].slice(-12));
```

---

## Data Flow Diagram

```
┌─────────────────┐
│  Learner Input  │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Settings UI    │── provider: 'ollama' | 'openrouter'
│  - Provider     │── model: selectedModelId
│  - API Key      │── connectionStatus
│  - Model List   │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  AI Service     │
│  - Route by     │
│    provider     │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
    v         v
┌───────┐  ┌─────────────────┐
│Ollama │  │OpenRouter BYOK  │
│(Local)│  │(Cloud with user)│
└───────┘  └─────────────────┘
    │                  │
    └────────┬─────────┘
             │
             v
      ┌─────────────┐
      │Conversation │
      │  History    │ (12 messages)
      └──────┬──────┘
             │
             v
      ┌─────────────┐
      │ Tutor Mode  │ (Teacher/Companion/Coach)
      │ Instructions│
      └─────────────┘
             │
             v
      ┌─────────────┐
      │Response     │
      │→ UI         │
      │→ Avatar     │
      └─────────────┘
```

---

## Privacy & Security

### What Stays Local
- User's API key (memory only)
- Conversation history (browser session)
- Model selections (localStorage)
- Provider preferences (localStorage)

### What Goes to Cloud
- User messages to OpenRouter (with user's key)
- AI responses back to browser
- System prompt with session mode

### What NEVER Happens
- Developer-owned API key in production path
- User key stored in Vercel functions
- Keys exposed in browser bundles
- Mock fallback when real provider available
- Public access to Ollama server

---

## Acceptance Criteria

1. ✅ Ollama provider detects and lists local models
2. ✅ Selected local model answers tutoring questions
3. ✅ OpenRouter BYOK accepts user's key
4. ✅ User's cloud key generates real responses
5. ✅ Conversation history persists 12 turns
6. ✅ Session mode affects tutor instructions
7. ✅ Language affects AI responses
8. ✅ No mock fallback in production
9. ✅ API keys never logged or stored permanently
10. ✅ Provider switching works

---

## Blocking Issues

**NO LIVE AI VERIFICATION POSSIBLE WITHOUT**:
1. Ollama installed locally (for local provider testing)
2. Valid OpenRouter API key with user consent (for cloud provider)
3. At least one small, instruct-capable model installed

---

## Estimated Effort

| Phase | Hours |
|-------|-------|
| Provider abstraction | 2-3 |
| Ollama provider | 4-5 |
| OpenRouter BYOK | 2-3 |
| Settings integration | 2-3 |
| Conversation context fix | 1-2 |
| Testing | 3-4 |
| **Total** | **14-20** |