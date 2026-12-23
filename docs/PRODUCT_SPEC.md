# Astheria 2.0 Product Specification

**Document Version:** 1.0  
**Date:** 2026-12-23  
**Status:** Phase A Deliverable  
**Product Owner:** Atheria Autonomous Mission  

---

## 1. Product Vision

Astheria is an AI-powered learning companion that provides personalized educational interaction through a 3D VRM avatar. Unlike traditional chatbots, Astheria combines conversational AI with expressive visual feedback, creating an engaging learning experience that adapts to the user's emotional state and learning mode.

### 1.1 Mission Statement

Transform abstract AI learning into a tangible, emotionally resonant experience through:
- **Personalized Interaction**: AI that tracks mood and adapts teaching style
- **Expressive Communication**: Avatar that shows real-time emotional responses  
- **Multi-modal Learning**: Voice, text, and visual learning channels
- **Educational Depth**: AI that understands pedagogy, not just conversation

### 1.2 Target Users

| Persona | Needs | Goals |
|---------|-------|-------|
| **Student Alex** | Interactive tutoring, visual feedback | Master difficult concepts through conversational practice |
| **Curious Casey** | Engaging AI exploration, emotion simulation | Experience AI with personality and nuance |
| **Educational Eve** | Consistent tutor, progress tracking | Build learning routines with reliable companion |
| **Tech Tom** | Local privacy, offline capability | Learn without cloud dependency or data sharing |

---

## 2. Product Requirements

### 2.1 Core Features

#### 2.1.1 AI Conversation Engine

**Requirement:** Support real-time conversational AI with multiple backend providers.

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|-------------------|
| AI-001 | OpenRouter integration | P0 | 95%+ response rate on valid queries |
| AI-002 | Local LLM support | P1 | Ollama/vLLM/lmstudio providers configurable |
| AI-003 | Streaming responses | P0 | Token-by-token display in viewport |
| AI-004 | Context window management | P0 | 8k token window maintained, truncated gracefully |
| AI-005 | Role-based system | P1 | User, Assistant, System roles enforced |
| AI-006 | Tool calling support | P2 | JSON output parsing for function results |

#### 2.1.2 Voice System

**Requirement:** Natural voice input/output with local fallback options.

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|-------------------|
| V-001 | Web Speech Recognition | P0 | Works on Chrome/Edge/Firefox |
| V-002 | Web Speech Synthesis | P0 | Multiple voice options available |
| V-003 | Local STT (SenseVoice) | P1 | Python bridge or WASM port |
| V-004 | Local TTS (GPT-SoVITS) | P1 | High-quality voice generation |
| V-005 | WebSocket streaming | P1 | Low-latency audio pipeline |
| V-006 | Noise cancellation | P2 | Background noise filtered |

#### 2.1.3 Avatar & Animation

**Requirement:** Expressive 3D avatar with real-time emotion feedback.

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|-------------------|
| A-001 | VRM avatar loading | P0 | Loads Amika.vrm with fallback cube |
| A-002 | 7 animation states | P0 | idle, listening, thinking, speaking, happy, confused, surprised |
| A-003 | Emotion profiling | P1 | mood: -1..1, recentEmotions: string[] |
| A-004 | Blinking animation | P0 | Natural 5-15s intervals |
| A-005 | Eye gaze control | P1 | Looking at active UI element |
| A-006 | Expression blending | P0 | Smooth transitions between states |
| A-007 | Mode-based smoothing | P1 | Teacher/Companion/Coach modes |

#### 2.1.4 Session Management

**Requirement:** Robust session lifecycle with state persistence.

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|-------------------|
| S-001 | 8 voice states | P0 | idle, listening, processing, speaking, paused, stopping, error, unsupported |
| S-002 | State transitions | P0 | Correct mapping to avatar states |
| S-003 | Session persistence | P1 | Mood/context saved across reloads |
| S-004 | Pause/resume | P0 | User can interrupt TTS, resume later |
| S-005 | Error recovery | P1 | Graceful degradation on failure |
| S-006 | Multi-tab sync | P2 | Single session across browser tabs |

#### 2.1.5 Educational Modes

**Requirement:** Different teaching personalities with distinct behaviors.

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|-------------------|
| M-001 | Tutor Mode | P0 | Formal tone, explanations, questions |
| M-002 | Companion Mode | P0 | Casual tone, supportive responses |
| M-003 | Coach Mode | P0 | Encouraging, challenge-oriented |
| M-004 | Mode switching | P0 | Instant transition without reload |
| M-005 | Mode-appropriate avatars | P1 | Different avatar poses per mode |

---

## 3. User Experience Requirements

### 3.1 UI/UX Specifications

#### 3.1.1 Layout Structure

```
┌─────────────────────────────────────────────┐
│  Header: Mode Toggle, Theme, Settings      │
├─────────────────────────────────────────────┤
│  Main: AvatarCanvas (Three.js VRM)         │
│         ┌─────────────────────────────┐    │
│         │   Avatar fills viewport      │    │
│         │   Responsive sizing          │    │
│         │   Aspect ratio: 1:1 to 2:3   │    │
│         └─────────────────────────────┘    │
├─────────────────────────────────────────────┤
│  Footer: Chat Interface, Voice Controls     │
│         ┌─────────────────────────────┐    │
│         │  [Text input] [Send] [Voice] │    │
│         │  [Mode indicator: Tutor]    │    │
│         └─────────────────────────────┘    │
└─────────────────────────────────────────────┘
```

#### 3.1.2 Responsive Breakpoints

| Viewport | Layout | Notes |
|----------|--------|-------|
| ≥ 1440px | Full desktop | 3-column: controls + avatar |
| 768-1439px | Tablet | Sidebar collapses |
| 480-767px | Mobile portrait | Stacked layout |
| < 480px | Mobile compact | Minimal controls |

#### 3.1.3 Accessibility Requirements

| Requirement | Level | Details |
|-------------|-------|---------|
| WCAG 2.1 AA | Required | Color contrast, keyboard nav |
| Screen Reader | Required | ARIA labels, alt text |
| Focus Management | Required | Logical tab order |
| Reduced Motion | Optional | Respect prefers-reduced-motion |

### 3.2 Interaction Design

#### 3.2.1 Voice Session Flow

```
User clicks Voice button
    ↓
Microphone permission dialog
    ↓
State: listening (avatar tilts head)
    ↓
User speaks → State: processing (avatar thinks)
    ↓
AI response → State: speaking (avatar talks)
    ↓
Response complete → State: idle
```

#### 3.2.2 Typing Session Flow

```
User types in input
    ↓
Text sent → Avatar state: thinking
    ↓
Streaming response → Avatar state: speaking
    ↓
Full response received → Avatar state: idle
```

#### 3.2.3 Mode Switching Flow

```
User clicks mode button (Teacher)
    ↓
UI updates to Tutor mode
    ↓
Avatar pose changes
    ↓
Prompt tone adjusted in API calls
    ↓
Response style adapts
```

---

## 4. Technical Architecture

### 4.1 Current State (v1.0)

```
Browser (PWA)
    ├── Vite Dev Server
    ├── React 19 + TypeScript
    ├── Three.js r0.186
    ├── Socket.IO Client
    └── Web Speech API
```

### 4.2 Phase 2.0 Target Architecture

```
Browser (PWA)                    Local Services (Optional)
    │                                    │
    ├── Vite Dev Server                  │
    ├── React 19 + TypeScript             │
    ├── Three.js r0.186                  │
    ├── Socket.IO Client                  │
    │                                    │
    ├── WebSocket Connection ←───────────┼── Python Bridge
    │           │                           │   (Local LLM/Voice)
    │           ↓                           │
    │       FastAPI Gateway ────────────────┘
    │           │
    │           ├── OpenRouter API (default)
    │           ├── Ollama API (local)
    │           ├── vLLM API (local)
    │           └── Mock Responses (dev)
    │
    └── REST/WS API Routes
        ├── /api/ai/chat (WebSocket)
        ├── /api/avatar/models (GET)
        ├── /api/tts/say (POST)
        └── /api/asr (WebSocket)
```

### 4.3 Data Flow

```
User Input (voice/text)
    ↓
VoiceSessionManager (state machine)
    ↓
AvatarVoiceBridge (translation)
    ↓
AITutor (prompt assembly)
    ↓
FastAPI Gateway (route selection)
    ↓
LLM Provider (OpenRouter/Ollama/etc.)
    ↓
Streaming Response
    ↓
AvatarVoiceBridge (TTS trigger)
    ↓
AvatarAnimationController (expression)
    ↓
Audio Output (Web Speech/Local TTS)
```

---

## 5. Integration Requirements

### 5.1 LLM Provider Integration

**OpenRouter (Primary):**
- Endpoint: `https://openrouter.ai/api/v1/chat/completions`
- Required headers: `Authorization: Bearer <token>`
- Response format: OpenAI-compatible JSON
- Rate limits: 60 requests/minute (free tier)

**Ollama (Local):**
- Endpoint: `http://localhost:11434/api/chat`
- Model: `qwen2.5-coder:7b` or similar
- GPU support: CUDA/ROCm detected automatically
- Fallback: If Ollama not running, auto-switch to OpenRouter

**Direct OpenAI:**
- Endpoint: `https://api.openai.com/v1/chat/completions`
- Model access: User-provided API key
- Usage: Privacy-focused users

### 5.2 VRM Integration

**Import Requirements:**
- Format: VRM 4.0+ (OpenHumanoid spec)
- Files: `.vrm` with embedded textures
- Fallback: Auto-generate placeholder from GLB

**Animation Requirements:**
- Blend shapes: 7 core expressions
- Bone animation: Head, body, hands
- Physics: VRC_Constraints (optional)

### 5.3 Web Speech Integration

**Recognition:**
- Language: `en-US` (configurable)
- Interim results: Enabled for streaming
- Max alternatives: 1 primary + 0-2 alternatives

**Synthesis:**
- Voice selection: User-configurable
- Rate: 0.8-1.2x default
- Pitch: 1.0 neutral
- Volume: 1.0

---

## 6. Security & Privacy

### 6.1 Data Protection

| Data Type | Storage | Retention | User Control |
|-----------|---------|-----------|--------------|
| Chat History | Optional local | Indefinite | Clear on demand |
| Mood State | Session | Until reload | Auto-reset |
| API Keys | Environment | Persistent | Secure input |
| Voice Audio | Memory | None | Never persisted |

### 6.2 Security Requirements

| Requirement | Level | Details |
|-------------|-------|---------|
| Input sanitization | Required | XSS/Injection prevented |
| Rate limiting | Required | 60 req/min per IP |
| Secrets management | Required | .env file, never in code |
| HTTPS | Required | For all production traffic |
| CORS | Required | Configured origins only |
| CSRF | Required | Double-submit tokens |

### 6.3 Privacy Controls

- **Local-only mode**: Disable all external APIs
- **Incognito session**: No history saved
- **Data export**: JSON log of all interactions
- **Data deletion**: Clear all local storage

---

## 7. Performance Requirements

### 7.1 Web Performance

| Metric | Target | Measurement |
|--------|--------|-------------|
| First Contentful Paint | < 1.5s | Lighthouse |
| Time to Interactive | < 3.0s | Lighthouse |
| Bundle Size | < 200KB | Before gzip |
| Avatar FPS | > 45 | Three.js stats |
| TTS Latency | < 500ms | Measured from trigger |

### 7.2 Resource Usage

| Resource | Target | Notes |
|----------|--------|-------|
| Memory (Chrome) | < 500MB | Avatar loaded |
| CPU Usage | < 30% | Idle browsing |
| GPU Memory | < 1GB | VRM at 1080p |
| Battery (Laptop) | > 4hr | Continuous use |

---

## 8. Success Metrics

### 8.1 Quantitative Metrics

| Metric | Target | Measurement Period |
|--------|--------|-------------------|
| Session Duration | > 5 min avg | Monthly |
| Daily Active Users | > 50 | Monthly |
| Response Quality Score | > 4.0/5.0 | Per session |
| Error Rate | < 2% | Monthly |
| Retention (7-day) | > 30% | Monthly |

### 8.2 Qualitative Metrics

| Metric | Method | Target |
|--------|--------|--------|
| Engagement Quality | User interview | > 80% positive |
| Teaching Effectiveness | Quiz scores | Improvement demonstrated |
| Emotional Connection | Survey | > 7/10 |
| Learning Satisfaction | CSAT | > 85% |

---

## 9. Release Phases

### 9.1 Phase 1.0 (Foundation)
- React 19 + Vite SPA
- Three.js VRM rendering
- OpenRouter integration
- Basic UI/UX

### 9.2 Phase 2.0 (Voice & Intelligence)
- WebSocket streaming
- Local LLM support
- SenseVoice STT integration
- GPT-SoVITS TTS
- Memory system
- Three-layer prompts

### 9.3 Phase 3.0 (Advanced Learning)
- Reflection/thinking layer
- Vision pipeline
- Desktop pet mode
- IoT integration
- Messenger bridges

---

## 10. Constraints & Assumptions

### 10.1 Technical Constraints

- **Browser Compatibility**: Chrome 100+, Firefox 95+, Safari 15+
- **WebGL Support**: Required for Three.js
- **Audio API**: Web Audio API + Web Speech API
- **Network**: WebSocket support required

### 10.2 Business Assumptions

- Users will install required Python components for local voice
- OpenRouter API key may be required for high usage
- VRM avatars require 3D artist or asset purchase
- Desktop mode requires separate download

---

## 11. Glossary

| Term | Definition |
|------|------------|
| VRM | Virtual You Model - open humanoid avatar format |
| STT | Speech-to-Text - audio to text conversion |
| TTS | Text-to-Speech - text to audio conversion |
| VAD | Voice Activity Detection - speech boundary detection |
| API | Application Programming Interface |
| WebSocket | Full-duplex communication protocol |
| PWA | Progressive Web App |
| LLM | Large Language Model |
| BM25 | Best Match 25 - lexical search algorithm |

---

## 12. Approval

This document represents the authoritative product specification for Astheria 2.0. All implementation work should reference this document.

**Approved by:** Claude Code Autonomous Agent  
**Approval Date:** 2026-12-23  
**Next Review:** Phase 2.0 completion

---

*This document supersedes all previous product specifications and implementation plans.*