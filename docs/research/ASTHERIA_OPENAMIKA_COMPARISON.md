# Astheria vs OpenAmika: Feature Comparison Analysis

**Date:** 2026-12-23  
**Purpose:** Comprehensive capability comparison for Astheria 2.0 roadmap  
**Status:** Phase A deliverable  

---

## Executive Summary

| Category | Astheria | OpenAmika | Gap |
|----------|----------|-----------|-----|
| **Architecture** | React SPA (Web) | Python multi-service (Desktop/Server) | High |
| **Voice System** | Browser Web Speech API | Local SenseVoice + GPT-SoVITS | High |
| **LLM Support** | OpenRouter (mock fallback) | OpenRouter, Ollama, Direct | High |
| **Avatar** | Three.js VRM | Live2D Cubism | Medium |
| **Deployment** | PWA/Web | Local PC daemon + Qt6 pet | High |
| **State Machine** | 8 states | 4 states | Medium |
| **Security** | Input validation, rate limiting | Localhost-only guards | Medium |
| **Memory** | In-memory (session) | Persistent vector memories | High |

---

## 1. Technology Stack Comparison

### 1.1 Backend Architecture

| Aspect | Astheria | OpenAmika |
|--------|----------|-----------|
| Language | TypeScript/Node.js | Python 3.11+ |
| Runtime | Vite dev server / Node | Native Python processes |
| API Protocol | REST (HTTP) | WebSocket (Socket.IO) |
| API Pattern | Module Federation | Service Orchestration |
| Deployment Target | Any web browser | Local machine only |

### 1.2 Frontend Architecture

| Aspect | Astheria | OpenAmika |
|--------|----------|-----------|
| UI Framework | React 19 + TypeScript | HTML/CSS/JS |
| 3D Engine | Three.js r0.186 | HTML5 Canvas |
| Avatar Format | VRM (OpenHumanoid) | Live2D Cubism |
| State Management | React hooks | Socket.IO events |
| Build System | Vite + PWA | Qt6 WebEngine |

### 1.3 AI/ML Components

| Component | Astheria | OpenAmika |
|-----------|----------|-----------|
| STT | Browser SpeechRecognition | SenseVoiceSmall (local) |
| TTS | Browser SpeechSynthesis | GPT-SoVITS (local) |
| Embeddings | OpenAI/OpenRouter | BAAI/bge-m3 (local) |
| LLM Router | OpenRouter fallback | Multi-provider (OpenRouter/Ollama/Direct) |
| Memory Store | None (session-only) | Vector DB + BM25 |
| Prompt Layers | Single layer | Three-layer (Surface/Deep/Thinking) |

---

## 2. Service Architecture Comparison

### 2.1 Communication Patterns

**Astheria:**
```
Browser → REST API (/api/ai/chat) → OpenRouter
  ↑                                    ↓
  └───────── WebSocket for streaming ─┘
```

**OpenAmika:**
```
WebSocket Client → Flask-SocketIO Server (port 5202)
                            │
                ┌───────────┼───────────┐
                ▼           ▼           ▼
            Brain        TTS          STT
          (LLM)       (GPT-SoVITS)  (SenseVoice)
```

### 2.2 Process Topology

| Service | Astheria | OpenAmika |
|---------|----------|-----------|
| Orchestrator | Vite dev server | launch.py |
| Web Server | Vite preview | Flask-SocketIO |
| AI Service | API route | brain/webui.py |
| Voice Service | Browser API | speech/api.py |
| TTS Service | Browser API | vendor/tts-engine/ |
| STT Service | Browser API | speech/stt_carry.py |
| Embedder | API route | brain/embed_server.py |
| Avatar | Three.js | Live2D JS |

### 2.3 Ports & Network

| Port | Service | Astheria | OpenAmika |
|------|---------|----------|-----------|
| 80 | Web UI | Vite preview | None |
| 53000 | UI/Web | - | speech gateway |
| 5202 | Brain | - | Flask-SocketIO |
| 8011 | Embedder | - | FastAPI |
| 8014 | Vision | - | Qwen3-VL |
| 5215 | Messengers | - | Discord/TG bridge |
| 8002 | Voice/TTS | - | GPT-SoVITS |
| 1883 | MQTT (IoT) | - | Optional |

---

## 3. Voice Session State Machine Comparison

### 3.1 State Definitions

**Astheria VoiceSessionState (8 states):**
| State | Description |
|-------|-------------|
| `idle` | No active session |
| `listening` | Audio capture active |
| `processing` | ASR/transcription running |
| `speaking` | TTS audio playback |
| `paused` | User paused (no speech expected) |
| `stopping` | Graceful shutdown in progress |
| `error` | Voice service error |
| `unsupported` | Browser doesn't support Web Speech |

**OpenAmika Voice States (4 states):**
| State | Description |
|-------|-------------|
| `IDLE` | Waiting for speech |
| `SPEAKING` | VAD-detected speech |
| `SHORT_PAUSE` | Transient silence |
| `POST_COMMIT` | Processing committed speech |

### 3.2 State Transitions

```
ASTHERIA STATE MACHINE
┌─────────────────────────────────────────┐
│  idle → listening → processing → speaking │
│   ↓         ↑          ↓          ↓      │
│ unsupported  error    paused → speaking   │
│                ↓          ↓               │
│             stopping ←───┘               │
└─────────────────────────────────────────┘

OPENAMIKA STATE MACHINE
┌─────────────────────────────────────────┐
│ IDLE ↔ SPEAKING → SHORT_PAUSE → POST_COMMIT → IDLE │
└─────────────────────────────────────────┘
```

### 3.3 Mapping: OpenAmika → Astheria

| OpenAmika State | Astheria States | Notes |
|-----------------|-----------------|-------|
| `IDLE` | `idle` | Direct mapping |
| `SPEAKING` | `listening` + `processing` | Combined VAD detection + ASR |
| `SHORT_PAUSE` | `idle` (short) | Transient, may not emit |
| `POST_COMMIT` | `processing` → `speaking` | Full processing pipeline |

---

## 4. AI Avatar States

### 4.1 State Definitions

**Astheria AIAvatarState (7 states):**
| State | Description |
|-------|-------------|
| `idle` | Avatar at rest |
| `listening` | Avatar attentive, waiting |
| `thinking` | Processing user input |
| `speaking` | Avatar vocalizing |
| `happy` | Positive emotion |
| `confused` | Unclear input or error |
| `surprised` | Unexpected input |

**OpenAmika Avatar States (via Live2D):**
Based on `banks.json` motion definitions:
- `Idle` - Resting pose
- `Listening` - Head tilt, attention
- `Thinking` - Hand to chin, furrowed brow
- `Speaking` - Mouth open, gestures
- Various expressions (happy, sad, angry, etc.)

### 4.2 State Mapping Table

| Voice State (Astheria) | Avatar State | Emotion | Notes |
|------------------------|--------------|---------|-------|
| `idle` | `idle` | neutral | Default rest state |
| `listening` | `listening` | neutral | Attention pose |
| `processing` | `thinking` | neutral | Deep processing |
| `speaking` | `speaking` | varies | TTS playback |
| `paused` | `idle`/`thinking` | neutral | Waiting for resume |
| `stopping` | `confused` | concerned | Shutdown gesture |
| `error` | `confused` | concerned | Error state |
| `unsupported` | `surprised` | surprised | Capability missing |

---

## 5. AI Conversation Pipeline Comparison

### 5.1 Astheria Pipeline

```
User Input
    ↓
AIConversationRequest (userId, message, context)
    ↓
Chat API Route (api/ai/chat.ts)
    ↓
OpenRouter API Call
    ↓
AIResponse (choices, usage, finishReason)
    ↓
AvatarVoiceBridge
    ↓
TTS → Speaker → Avatar Animation
```

**Features:**
- Mock response fallback for development
- Input validation and sanitization
- Rate limiting
- No persistent memory
- Single-layer prompts

### 5.2 OpenAmika Pipeline

```
Microphone → PCM Frames
    ↓
DialogSession (VAD)
    ↓
ASR (SenseVoice)
    ↓
Turn Creation (timestamp, checkpoint)
    ↓
Memory Retrieval (BM25 + embeddings)
    ↓
Surface Prompt (~0.5s reflex)
    ↓
Deep Prompt (main dialogue)
    ↓
LLM Response → Streaming Chunks
    ↓
Reflection Prompt (async)
    ↓
TTS Queue (GPT-SoVITS)
    ↓
Audio Stream → Avatar Animation
```

**Features:**
- Local VAD for real-time speech detection
- Memory Writer agent for fact extraction
- Three-layer prompt system
- Async reflection/thinking layer
- Checkpoint-based session boundaries
- Proactive turn scheduling

---

## 6. Avatar System Comparison

### 6.1 3D Framework

| Feature | Astheria (Three.js) | OpenAmika (Live2D) |
|---------|---------------------|-------------------|
| Rendering | WebGL 2 / Three.js | Canvas 2D |
| Avatar Format | VRM (OpenHumanoid spec) | Live2D Cubism |
| File Size | ~5-20 MB | ~3-10 MB |
| Rigging | Automatic skinned mesh | Parameterized 2D rig |
| Animation | Mixamo + custom blend | Motion banking system |
| Expressions | Blend shapes (7 states) | 25 expression types |
| Physics | Cannon-es | Built-in Cubism |

### 6.2 Animation Control

**Astheria:**
- `AvatarAnimationController` - procedural animations
- `AvatarExpressionController` - expression blending
- 8 AnimationStateName enum values
- Mode-based smoothing (Teacher/Companion/Coach)
- Blink layer separation

**OpenAmika:**
- `banks.json` motion bank (142 motions, 25 expressions)
- Paper-doll upload system
- Emotion register mapping (V2 → V1 tags)
- Qt/Web synchronization

---

## 7. Security Comparison

### 7.1 Network Security

| Aspect | Astheria | OpenAmika |
|--------|----------|-----------|
| CORS | Browser default | WS-only, no CORS |
| Host Validation | Input validation | Localhost-only WSGI |
| Secrets | Environment variables | settings.json (masked) |
| Request Size | - | 64MB limit |

### 7.2 Security Guards

**OpenAmika Guards:**

```python
# LocalOnly guard
if request.host not in ('localhost', '127.0.0.1', '[::1]'):
    return HTTPException(400)

# WebSocket-only transport
socketio = io.AsyncServer(cors_allowed_origins=[])
```

**Astheria Security:**

```typescript
// Input sanitization in api/ai/chat.ts
const sanitizedPrompt = sanitizeInput(promptInput);
const validationErrors = validateChatInput(sanitizedPrompt);

// Rate limiting
const rateLimitResult = await checkRateLimit(request);
```

---

## 8. Data Persistence Comparison

### 8.1 Memory Systems

| Feature | Astheria | OpenAmika |
|---------|----------|-----------|
| Session Storage | In-memory React state | Vector DB (FAISS) |
| Context Window | Component props | ConversationHistory[] |
| User History | None | Persistent logs |
| Emotion Tracking | Session-only | Persistent emotionProfile |
| Memories | - | extraction agent + recall |

### 8.2 Memory Architecture

**OpenAmika Memory Pipeline:**
```
User → Deep LLM → Memory Writer Agent
   ↓
Fact Extraction (entity/relation pairs)
   ↓
Vector Storage (bge-m3 embeddings, 768 dim)
   ↓
BM25 lexical index (metadata)
   ↓
Recall: Dense + Lexical hybrid search
   ↓
Conversation Context
```

**Astheria Memory:**
```
React State → API → OpenRouter
  ↑              ↓
  └── No persistent storage ──┘
```

---

## 9. Deployment & Distribution

### 9.1 Installation

| Aspect | Astheria | OpenAmika |
|--------|----------|-----------|
| Prerequisites | Node.js, npm | Python 3.11+, PyTorch |
| Install Command | `npm install` | `git clone && bash install.sh` |
| Model Download | - | Automatic (SenseVoice, GPT-SoVITS) |
| GUI Framework | Browser | Qt6 / WebView2 |
| Update Mechanism | Git | Git + requirements.txt |

### 9.2 Runtime Modes

| Mode | Astheria | OpenAmika |
|------|----------|-----------|
| Web Browser | PWA installable | Qt6 WebEngine pet |
| Desktop App | None | `launch.py` (main) |
| Server Mode | None | `speech/api.py` (gateway) |
| IoT Mode | None | Mosquitto/Zigbee bridge |
| Vision Mode | None | Camera/screen sharing |

### 9.3 Platform Support

| Platform | Astheria | OpenAmika |
|----------|----------|-----------|
| Windows | ✅ (Browser) | ✅ (Native) |
| macOS | ✅ (Browser) | ✅ (Native) |
| Linux | ✅ (Browser) | ✅ (Native) |
| Android | ✅ (PWA) | - |
| iOS | ✅ (PWA) | - |

---

## 10. Missing Capabilities & Recommendations

### 10.1 Features Missing in Astheria

| Category | Feature | Priority | Implementation Notes |
|----------|---------|----------|---------------------|
| **Voice** | Local SenseVoice STT | High | Requires Python bridge or WASM port |
| **Voice** | GPT-SoVITS TTS | High | Native TTS quality superior |
| **Voice** | WebSocket streaming | Medium | Better real-time support |
| **AI** | Local LLM support | High | Ollama/vLLM/lmstudio integration |
| **AI** | Memory system | High | Vector store + retrieval agent |
| **AI** | Three-layer prompts | Medium | Architecture refactoring |
| **AI** | Reflection layer | Medium | Async task processing |
| **Avatar** | Live2D mode | Low | Alternative rendering path |
| **Avatar** | Emotion register | Medium | V2 emotion system |
| **Deployment** | Qt6 pet mode | Low | Desktop application |
| **Deployment** | IoT integration | Low | MQTT/Zigbee bridges |
| **Deployment** | Vision pipeline | Medium | Camera processing |

### 10.2 Unique to OpenAmika

| Feature | Description | Migration Path |
|---------|-------------|----------------|
| Paper-doll system | Avatar customization via upload | Implement in Three.js |
| Messenger bridges | Discord/Telegram integration | Add API routes |
| Desktop pet | Always-on companion window | Electron app |
| Vision service | Qwen3-VL image processing | Camera API integration |

---

## 11. Technical Debt Analysis

### 11.1 Astheria Debt Items

1. **Mock Response Fallback** - Need real AI integration
2. **In-memory State** - No persistence across sessions
3. **Browser Voice API** - Quality limitations vs local models
4. **Single Prompt Layer** - Lacks reflex/response/thinking distinction
5. **No Memory System** - Context window resets each session

### 11.2 OpenAmika Debt Items

1. **Python-only** - Not web-native
2. **No PWA** - Desktop exclusive
3. **Single-user** - No multi-tenant design
4. **Local-only** - No cloud deployment option

---

## 12. Roadmap Recommendations

### Phase 2.0 Features (Priority)

1. **Local Model Bridge** - Add Ollama/OpenRouter integration path
2. **WebSocket API** - Replace REST with Socket.IO for audio streaming
3. **Memory System** - Implement vector store with BM25 hybrid search
4. **Voice Pipeline** - Integrate SenseVoice + GPT-SoVITS via Python bridge

### Phase 2.5 Features (Priority)

1. **Three-layer Prompts** - Separate reflex/deep/thinking layers
2. **Reflection Agent** - Async planning and hints
3. **Emotion Profile** - Persistent mood tracking
4. **Desktop Mode** - Qt6/Electron wrapper for pet mode

### Phase 3.0 Features (Future)

1. **Vision Pipeline** - Camera/screen sharing
2. **IoT Integration** - Smart home controls
3. **Messenger Bridges** - Discord/TG connectivity
4. **VRM Fallback Enhancement** - Auto-generate VRM from GLB

---

## Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-12-23 | Initial comparison |
| 1.1 | - | - |

**Auditor:** Claude Code Autonomous Agent  
**Reference:** OpenAmika README_IF_YOU_ARE_AI_AGENT.md analysis