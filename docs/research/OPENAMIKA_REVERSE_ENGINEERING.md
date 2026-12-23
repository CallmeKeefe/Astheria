# OpenAmika Reverse Engineering Analysis

**Date:** 2026-12-23  
**Source Repository:** https://github.com/zeekk0/OpenAmika  
**Analysis Method:** Static code analysis, documentation review, API surface mapping

---

## Executive Summary

OpenAmika is a local AI voice/text companion with Live2D avatar support, featuring a modular multi-service architecture. The system uses Python 3 with PyTorch for ML inference, Flask-SocketIO for WebSocket communication, and provides local STT/TTS capabilities with external LLM backends.

Key architectural insights:
- **Multi-process design** with orchestrated service startup
- **WebSocket-only communication** with strict security guards
- **Three-layer AI prompt system** (Deep/Surface/Thinking)
- **Local-first philosophy** with optional remote provider bridges
- **Live2D Cubism SDK** for avatar animations

---

## 1. System Architecture Overview

### 1.1 Technology Stack

| Layer | Technology | Version/Notes |
|-------|------------|---------------|
| Language | Python 3.11/3.12 | 3.13+ unsupported (numpy constraint) |
| ML Framework | PyTorch | 2.9.1 (TTS), 2.10.0 (core), CUDA 12.8 |
| Web Framework | Flask-SocketIO | WebSocket-only, no CORS |
| ASGI | FastAPI | For REST endpoints |
| 3D Avatar | Live2D Cubism SDK + pixi-live2d-display | Browser JS |
| STT | SenseVoiceSmall | Local inference |
| TTS | GPT-SoVITS | v2ProPlus in virtual environment |
| Embeddings | BAAI/bge-m3 | Truncated to 768 dimensions |
| Vision | Qwen/Qwen3-VL-2B-Instruct | Optional |

### 1.2 Process Topology & Ports

```
┌─────────────────────────────────────────────────────────────────────┐
│                    OPENAMIKA PROCESS TOPOLOGY                       │
└─────────────────────────────────────────────────────────────────────┘

ORCHESTRATOR (launch.py)
        │
        ├─ Parallel Startup ──────────────────────────────────────┐
        │                                                            │
        ▼                                                            ▼
┌─────────────────┐                                    ┌─────────────────┐
│ Voice Server    │                                    │ IoT (optional)    │
│ (speech/)       │                                    │ Mosquitto(1883)   │
│ Port: 8002      │                                    │ Zigbee2MQTT(8080) │
└────────┬────────┘                                    └────────┬────────┘
         │                                                                    │
         │ Sequential Startup                                               │
         ▼                                                                    ▼
┌─────────────────┐                                    ┌─────────────────┐
│  Embedder       │                                    │  Messengers     │
│  (brain/)       │                                    │  (messengers/)  │
│  Port: 8011     │                                    │  Port: 5215     │
└────────┬────────┘                                    └────────┬────────┘
         │                                                                    │
         │                                                                    │
         ▼                                                                    ▼
┌─────────────────┐                                          ┌─────────────────┐
│     Brain       │                                          │    Vision       │
│  (brain/)       │                                          │  (vision/)      │
│  Port: 5202     │                                          │  Port: 8014     │
└────────┬────────┘                                          └────────┬────────┘
         │                                                                │
         └─────────────────────────────────┬──────────────────────────────┘
                                           ▼
                                    ┌─────────────────┐
                                    │ Speech Gateway    │
                                    │ (speech/)         │
                                    │ Port: 53000       │
                                    └─────────────────┘
```

### 1.3 Environment Structure

```
OpenAmika/
├── launch.py                          # Orchestrator
├── settings.json                      # Runtime configuration
├── brain/                             # AI brain
│   ├── webui.py                       # Flask-SocketIO server (port 5202)
│   ├── embed_server.py                # Embedder API (port 8011)
│   ├── f_local.py                     # Local guard middleware
│   ├── f_openrouter.py                # OpenRouter integration
│   ├── f_ollama.py                    # Ollama integration
│   ├── f_compat.py                    # OpenAI-compat integration
│   ├── f_usage.py                     # Usage tracking
│   └── memories/                      # Persistent memory storage
├── speech/                            # Voice processing
│   ├── api.py                         # FastAPI speech gateway (port 53000)
│   ├── api.py (DialogSession)         # WebSocket state machine
│   ├── stt_carry.py                   # SenseVoice integration
│   ├── tts_text.py                    # Text normalization
│   └── local_guard.py                 # ASGI security middleware
├── vision/                            # Vision service
│   └── vlm_service.py                 # Qwen3-VL service (port 8014)
├── messengers/                        # Messenger bridges
│   └── service.py                     # Discord/Telegram (port 5215)
├── IoT/                               # Smart home (optional)
└── vendor/tts-engine/                 # GPT-SoVITS
    └── main.py                        # TTS engine (port 8002)
```

---

## 2. API Surface Analysis

### 2.1 Service Endpoints

| Service | Port | Protocol | Endpoints |
|---------|------|----------|-----------|
| Speech Gateway | 53000 | WebSocket + HTTP | `/health`, `/ws/dialog`, `/ws/vlm_feed`, `/use`, `/flow`, `/api/avatar/models`, `/api/tts_say`, `/api/v1/asr` |
| Brain | 5202 | Socket.IO | `message` event, `/api/evo/health` |
| Embedder | 8011 | HTTP | `/health`, `POST /embed` |
| Vision | 8014 | HTTP | `/api/health`, `/api/latest` |
| Messengers | 5215 | HTTP | `/health`, `/api/status` |
| Voice Server (TTS) | 8002 | Socket.IO | `tts_request_gateway` event, `/ping` |

### 2.2 WebSocket Protocol - Speech Gateway (Port 53000)

**Client → Server Messages:**

| Message Type | Format | Direction |
|--------------|--------|-----------|
| `hello` | `{type: "hello", ...}` | Client → Server |
| `reset` | `{type: "reset", ...}` | Client → Server |
| `stop` | Binary or `{type: "stop"}` | Client → Server |
| PCM Frames | ArrayBuffer (16kHz, 16-bit) | Client → Server |

**Server → Client Messages:**

| Message Type | Format | Purpose |
|--------------|--------|---------|
| `ready` | `{type: "ready"}` | Initial handshake |
| `speech_start` | `{type: "speech_start", ...}` | TTS starting |
| `partial` | `{type: "partial", text: "..."}` | Speculative ASR |
| `commit` | `{type: "commit", ...}` | VAD-detected speech end |
| `ai_*` | Various | AI responses (surface/deep chunks) |
| `tts_audio` | `{audio_b64, emotion, pause_after}` | TTS audio data |
| `tts_sfx` | `{type: "sfx", ...}` | Sound effects |
| `tts_error` | `{error: "..."}` | TTS failure |
| `ai_call_receipt` | `{turn_id, agent, status}` | Tool call result |
| `ai_timeline` | Timeline data | Session timing |

### 2.3 Socket.IO Security Guards

**Brain (Port 5202):**
- Transport restricted to WebSocket only
- CORS credentials disabled, origins refused
- Local-only WSGI wrapper: only localhost/127.0.0.1/[::1] accepted
- Browser-injected headers (`Sec-Fetch-*`) blocked

**Voice Server (Port 8002):**
- Socket.IO via aiohttp server
- Gateway protocol with heartbeat monitoring

**Embedder (Port 8011):**
```python
# LocalOnly guard
if request.host not in ('localhost', '127.0.0.1', '[::1]'):
    return HTTPException(400)
# Origin rejection
if 'Origin' in request.headers:
    return HTTPException(403)
```

---

## 3. Voice Session State Machine (DialogSession)

**File:** `speech/api.py` - DialogSession class

### 3.1 States (4 total)

```
┌─────────────────────────────────────────────────────────────────┐
│                    VOICE SESSION STATE MACHINE                   │
└─────────────────────────────────────────────────────────────────┘

            ┌──────────┐
            │  IDLE    │ ◄────────────────────┐
            └────┬─────┘                      │
                 │ speech detected          │
                 ▼                            │
            ┌──────────┐                      │
            │SPEAKING  │ (VAD active)       │
            └────┬─────┘                      │
                 │ silence                    │
                 ▼                            │
            ┌──────────┐                      │
            │SHORT_PAUSE│ (transient)        │
            └────┬─────┘                      │
                 │ extended silence         │
                 ▼                            │
            ┌─────────────┐                   │
            │POST_COMMIT  │ (processing)      │
            └─────┬───────┘                   │
                  │                           │
                  ▼                           │
            ┌──────────┐                      │
            │  IDLE    │ ──────────────────────┘
            └──────────┘
```

### 3.2 State Transitions

| From State | To State | Trigger |
|------------|----------|---------|
| IDLE | SPEAKING | VAD probability > 0.60 |
| SPEAKING | SHORT_PAUSE | VAD probability < 0.45 for 1 frame |
| SHORT_PAUSE | POST_COMMIT | Silence > 500ms (online) / 900ms (offline) |
| SHORT_PAUSE | SPEAKING | VAD probability > 0.60 during pause |
| SPEAKING | IDLE | Force commit or MAX_UTTERANCE_SEC reached |
| POST_COMMIT | IDLE | Stream processing complete |

### 3.3 VAD Parameters

```python
VAD_POS_THRESHOLD = 0.60  # Speech detection threshold
VAD_NEG_THRESHOLD = 0.45  # Silence threshold (hysteresis)
LONG_PAUSE_MS = 500       # Online session max pause
MAX_UTTERANCE_SEC = 30    # Force commit after 30s
```

### 3.4 WebSocket Event Handlers

```python
# Key methods in DialogSession:
feed_pcm()              # Process incoming PCM frames
_on_frame()             # Per-frame VAD analysis
_do_partial()           # Speculative ASR during short pause
_do_commit()            # Final ASR + turn creation
_on_ai_event()          # Dispatch AI responses
_pump_tts_queue()       # Serial TTS playback
speech_done()           # Post-speech lifecycle
```

---

## 4. AI Brain Architecture

**File:** `brain/webui.py`, `brain/f_*.py`

### 4.1 Three-Layer Prompt System

```
                    ┌────────────────────────────────────────┐
                    │                 AI BRAIN                  │
                    └────────────────────────────────────────┘
                                    │
                    ┌───────────────┼───────────────┐
                    │               │               │
                    ▼               ▼               ▼
              ┌───────────┐  ┌───────────┐  ┌───────────┐
              │   SURFACE │  │    DEEP   │  │  THINKING │
              │ ~0.5s reflex│ │ Main dialogue│ │ Reflection│
              │           │  │ + examples  │ │ + planning│
              └───────────┘  └───────────┘  └───────────┘
                    │               │               │
                    │               │               │
                    └───────┬───────┴───────────────┘
                            ▼
                     ┌───────────┐
                     │   TTS     │
                     │ Queue     │
                     └───────────┘
```

### 4.2 Prompt Files

| File | Purpose |
|------|---------|
| `brain/表层.txt` (surface) | ~0.5s instant reflex: status, tone, mode, reply |
| `brain/例子.txt` (deep) | Main dialogue with examples and context |
| `brain/思考.txt` (reflection) | Async planning and hint generation |

### 4.3 LLM Routing & Presets

**Default Preset (OpenRouter):**
- `deep` → GLM 5 (no reasoning)
- `surface` / `reflection` → DeepSeek V4 Flash
- `memory_write` → GLM 5.3

**Ollama Configuration:**
- Context size: 16,384 tokens
- Keep-alive: 30 minutes
- Serial request handling (one at a time)

### 4.4 Conversation History Schema

```typescript
interface ConversationTurn {
  turn_id: string;        // Unique identifier
  ts: number;             // Timestamp
  checkpoint: string;     // Hour/10-min slot key
  turn_num: number;       // Turn counter
  user: string;           // User input
  surface_reply: string;  // Instant reflex
  deep_raw: string;       // Full response
  // ... additional metadata
}
```

---

## 5. Avatar System (Live2D)

### 5.1 Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    AVATAR ARCHITECTURE                          │
└─────────────────────────────────────────────────────────────────┘

Browser UI (Qt6 WebEngine / Edge WebView2)
        │
        ▼
┌──────────────────────────────────┐
│ pixi-live2d-display              │
│ (JavaScript Live2D SDK)          │
└───────┬──────────────────────────┘
        │
        ▼
┌──────────────────────────────────┐
│ Live2D Model Files               │
│ avatar/models/                   │
│ ├── banks.json (animations)     │
│ └── Amika/ (model assets)       │
└──────────────────────────────────┘
        │
        │ 142 motions, 25 expressions
        ▼
┌──────────────────────────────────┐
│ Motion Bank                    │
│ banks.json contains:           │
│ - role: "agent" (primary)      │
│ - motion mappings              │
│ - expression definitions       │
└──────────────────────────────────┘
```

### 5.2 Paper-Doll Upload System

```
scripts/setup_tts.py --write-manifest <folder>
        │
        ▼
Pin 70 files + set PAPER_DOLL_REV
        │
        ▼
avatar/models/Host/ fallback location
```

### 5.3 Emotion Register Mapping

OpenAmika uses a V2 emotion system (69 keys) mapped to V1 tags for TTS:

```
V2 Keys: ["polite_happy", "casual_confused", ...] (69 total)
  ↓ voice_adapter.py ↓
V1 Tags: ["【happy2】.sentence", "【sad4】", ...] (67 + happy4, sad4)
```

---

## 6. Session Events & Transitions

### 6.1 Voice Session States (Per Speech API)

The `dialog.py` state machine uses four states:

1. **IDLE** - No active speech recognition
2. **SPEAKING** - VAD-detected speech in progress
3. **SHORT_PAUSE** - Transient silence during utterance
4. **POST_COMMIT** - Processing committed speech

### 6.2 Desktop Pet Session

```python
# pet.py - Desktop pet window lifecycle
┌──────────────────────────────────┐
│ pywebview (Windows) /           │
│ Qt6 WebEngine (Linux)           │
└──────────────────────────────────┘
        │
        ▼
speech/pet_window.py - Named events:
- CREATE_SESSION
- DESTROY_SESSION
- FOCUS_CHANGED
```

### 6.3 Proactive Turn System

```
IDLE → [silence timer: 30s normal / 90s rare]
        │
        ▼
proactive turn ("<开口>")
        │
        ▼
reflection → surface generation → TTS
```

---

## 7. Security & Access Control

### 7.1 Network Guards

| Service | Guard Type | Effect |
|---------|------------|--------|
| Embedder | Host + Origin | localhost only, no Origin header |
| Messengers | Action Header | Requires `X-Build-F-Action: messengers` |
| Brain | WS-only + WSGI | WebSocket only, localhost only |
| Voice | ASGI Middleware | Loopback/Tailscale HTTPS only |
| All | Payload Limits | 64MB max request size |

### 7.2 Secrets Handling

```json
// settings.json - Secrets masking
"tools": {
  "discord_token": "__OPENAMIKA_KEEP_SECRET__",
  "telegram_token": "__OPENAMIKA_KEEP_SECRET__"
}
```

---

## 8. Data Persistence

### 8.1 Memory Structure

```
memory_f/
├── memories/           # Active memory slots
├── backups/            # Periodic snapshots
└── logs/              # Memory operation logs
```

### 8.2 Memory Pipeline

```
User Input → Deep LLM → Memory Writer (extract facts)
    │
    ▼
BM25 lexical search + Dense vector (bge-m3-d768)
    │
    ▼
Memory Retrieval (per turn, isolated by audience)
```

---

## 9. Comparison: OpenAmika vs Astheria

### 9.1 Architecture Comparison

| Dimension | OpenAmika | Astheria |
|-----------|-----------|----------|
| **Backend** | Python (PyTorch) | TypeScript (Node) |
| **Communication** | Flask-SocketIO (WebSocket) | REST API (HTTP) |
| **Voice System** | Local SenseVoice + GPT-SoVITS | Browser Web Speech API |
| **LLM Support** | OpenRouter, Ollama, Direct | OpenRouter (mock fallback) |
| **Avatar** | Live2D Cubism SDK | Three.js + VRM |
| **State Machine** | 4 states (IDLE, SPEAKING, PAUSE, COMMIT) | 8 states |
| **Security** | Localhost-only guards | Rate limiting + validation |
| **Deployment** | Local PC daemon | Web app (PWA) |
| **Desktop Mode** | Qt6/Edge WebView2 pet | None |
| **Vision** | Optional Qwen3-VL | None |

### 9.2 Feature Gap Analysis

**Missing in Astheria:**
- Local model support (Ollama/vLLM/lmstudio)
- WebSocket-based real-time streaming
- Vision pipeline (camera/screen share)
- Desktop pet mode
- Modular messenger bridges (Discord/TG)
- Async reflection/thinking layer
- Memory writer agent
- IoT integration (Zigbee)

**Unique to Astheria:**
- React 19 + TypeScript SPA
- PWA with offline support
- Three.js VRM rendering
- Mode-based emotion smoothing
- Browser-only deployment
- Integrated performance lab

---

## 10. Key Files for Reference

| File Path | Purpose | Lines |
|-----------|---------|-------|
| `speech/api.py` | Speech gateway, DialogSession state machine | ~200k chars (truncated) |
| `brain/webui.py` | Main brain server, Socket.IO handlers | ~150k chars (truncated) |
| `brain/f_roles.py` | Prompt role definitions | N/A |
| `vision/vlm_service.py` | Vision service (Qwen3-VL) | N/A |
| `messengers/service.py` | Discord/Telegram bridges | N/A |
| `launch.py` | Orchestrator, service lifecycle | N/A |
| `settings.json` | Runtime configuration | N/A |

---

**Document Version:** 1.0  
**Last Updated:** 2026-12-23  
**Auditor:** Claude Code Autonomous Agent