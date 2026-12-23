# Astheria 2.0 Baseline Audit

**Date:** 2026-12-23  
**Auditor:** Claude Code Autonomous Agent  
**Phase:** A (Research & Baseline Architecture Audit)

---

## Executive Summary

This document presents a comprehensive audit of the Astheria codebase as of the current baseline. The audit establishes the architectural foundation for the Astheria 2.0 transformation, identifies key strengths, gaps, and provides recommendations for the path forward.

---

## 1. System Overview

### 1.1 Technology Stack

| Layer | Technology | Version/Notes |
|-------|------------|---------------|
| Build Tool | Vite | TypeScript SPA bundler |
| Framework | React 19 | With StrictMode and hooks |
| Language | TypeScript | Strict typing throughout |
| 3D Engine | Three.js | r0.186 |
| VRM Support | @pixiv/three-vrm | ^3.5.5 |
| AI Provider | OpenRouter | GPT-4o-mini fallback to mock |
| Voice | Web Speech API | SpeechSynthesis + SpeechRecognition |
| PWA | vite-plugin-pwa | Offline capability included |

### 1.2 File Structure

```
astheria-autonomous-reverse-engineering-engineering-and-delivery-mission/
├── api/ai/chat.ts          # AI chat API endpoint (Vercel/Netlify functions)
├── src/
│   ├── App.tsx             # Main application routes/state
│   ├── components/
│   │   ├── UI.tsx          # Main UI with 5 screens (home/companions/precall/session/summary)
│   │   ├── AvatarCanvas.tsx # Three.js VRM rendering
│   │   └── ui/             # Learning card components
│   ├── services/
│   │   ├── ai/             # AI tutor engine and types
│   │   │   ├── TutorEngine.ts
│   │   │   ├── AIService.ts
│   │   │   ├── types.ts
│   │   │   └── ConversationEngine.ts
│   │   ├── animation/      # Animation controllers and states
│   │   ├── avatar/         # Avatar service and voice bridge
│   │   ├── performance/    # Quality tier detection
│   │   └── audio/          # Voice session management
│   ├── types/              # Shared type definitions
│   └── public/
│       └── avatar.vrm      # VRM placeholder (GLB with fallback)
├── docs/
└── README.md
```

---

## 2. Core Architecture Analysis

### 2.1 State Machine Diagrams

#### 2.1.1 Voice Session States

```
┌─────────────────────────────────────────────────────────────────┐
│                    VOICE SESSION STATE MACHINE                   │
└─────────────────────────────────────────────────────────────────┘

            ┌──────────┐
            │  idle    │ ◄────────────────────┐
            └────┬─────┘                      │
                 │ startListening            │
                 ▼                            │
            ┌──────────┐  interim             │
            │listening │──────────────────────┤
            └────┬─────┘                      │
                 │ final transcript         │
                 ▼                            │
            ┌──────────┐                      │
            │processing│ (STT processing)     │
            └────┬─────┘                      │
                 │ speaking                   │
                 ▼                            │
            ┌──────────┐                      │
            │ speaking │                      │
            └────┬─────┘                      │
            │    │ pause/resume           │
            │    ▼                          │
            │ ┌──────────┐                 │
            │ │  paused  │ ◄───────────────┘
            │ └────┬─────┘
            │      │ stop
            └──────┼──────────────────────┐
                   │                    │
            (end of speech)         error
                   ▼                    ▼
            ┌──────────┐          ┌──────────┐
            │ stopping │          │  error   │
            └────┬─────┘          └────┬─────┘
                 │                       │
                 ▼                       │
            ┌──────────┐                │
            │  idle    │ ───────────────┘
            └──────────┘
```

**States (8 total):**
- `idle` - No active voice session
- `listening` - Actively capturing microphone input
- `processing` - Converting speech to text (STT in progress)
- `speaking` - TTS synthesis active
- `paused` - Temporary pause in speech
- `stopping` - Speech ending transition
- `error` - Voice operation failed
- `unsupported` - Web Speech API not available

**Events (14 total):**
- `'state-changed'` - Session state transition
- `'listening-started'` / `'listening-ended'` - Microphone lifecycle
- `'interim-transcript'` / `'final-transcript'` - Speech-to-text output
- `'speaking-started'` / `'speaking-ended'` / `'speaking-paused'` / `'speaking-resumed'` / `'speaking-cancelled'` - TTS lifecycle
- `error` - Voice operation error
- `'support-changed'` - Capability detection change

### 2.1.2 AI Avatar States

```
┌─────────────────────────────────────────────────┐
│              AI AVATAR STATE MACHINE             │
└─────────────────────────────────────────────────┘

            ┌──────────┐
            │  idle    │ ◄────────────────────┐
            └────┬─────┘                      │
                 │ user input                 │
                 ▼                            │
            ┌──────────┐                      │
            │listening │ (voice or text)      │
            └────┬─────┘                      │
                 │ AI processing              │
                 ▼                            │
            ┌──────────┐                      │
            │ thinking │ (AI generating)      │
            └────┬─────┘                      │
                 │ speech response          │
                 ▼                            │
            ┌──────────┐                      │
            │ speaking │ (avatar talking)     │
            └────┬─────┘                      │
                 │ emotion update           │
           ┌─────┼─────┐                    │
           │     │     │                    │
           ▼     ▼     ▼                    │
      ┌────────┐ ┌──────────┐ ┌──────────┐   │
      │ happy  │ │confused  │ │surprised │   │
      └────────┘ └──────────┘ └──────────┘   │
           │                                    │
           └────────────────────────────────────┘
                   (return to state after context)
```

**States (7 total):**
- `idle` - Default neutral state
- `listening` - Avatar attentive to user
- `thinking` - AI processing user input
- `speaking` - Avatar vocalizing response
- `happy` - Positive emotional state
- `confused` - Uncertainty or error recovery
- `surprised` - Unexpected input or content

### 2.1.3 State Mapping: Voice → Avatar

| Voice State | Avatar State | Rationale |
|-------------|--------------|-----------|
| `idle` | *preserved* | Keep current AI emotion when no voice activity |
| `listening` | `listening` | Avatar visually attentive |
| `processing` | `thinking` | STT processing maps to AI thinking |
| `speaking` | `speaking` | TTS in progress |
| `paused` | `speaking` | Still speaking, just paused |
| `stopping` | `speaking` | Transition to speaking end |
| `error` | `confused` | Recoverable error state |
| `unsupported` | `confused` | System limitation state |

---

## 3. Key Component Analysis

### 3.1 UI.tsx State Management

**File:** `src/components/UI.tsx:131-145`

The `state-changed` handler in UI.tsx implements the voice-to-avatar state mapping:

```typescript
voiceSessionManager.on('state-changed', ({ state }) => {
  if (state === 'error' || state === 'unsupported') {
    setSessionState('confused');
  } else if (state === 'processing') {
    setSessionState('thinking');
  } else if (state === 'listening') {
    setSessionState('listening');
  } else if (state === 'speaking' || state === 'paused' || state === 'stopping') {
    setSessionState('speaking');
  }
  // 'idle' leaves current state unchanged
});
```

**Verification Status:** ✅ Type mapping is correctly implemented

### 3.2 Animation State Configuration

**File:** `src/services/animation/AnimationState.ts`

Pre-defined states with behavioral tuning:

| State | Idle Motion | Blink | Eye Movement | Intensity |
|-------|-------------|-------|--------------|-----------|
| idle | ✓ | ✓ | ✓ | 1.0 |
| listening | ✓ | ✓ | ✓ | 0.4 |
| thinking | ✓ | ✓ | ✓ | 0.5 |
| speaking | ✓ | ✓ | ✗ | 0.3 |
| happy | ✓ | ✓ | ✓ | 0.7 (hold: happy @ 0.6) |
| confused | ✓ | ✓ | ✓ | 0.5 |
| surprised | ✗ | ✗ | ✗ | 0.0 (hold: surprised @ 0.8) |

### 3.3 Emotion Profile (TutorEngine)

**File:** `src/services/ai/TutorEngine.ts:46-86`

Emotion profile tracks persistent mood with sliding window of recent emotions (max 5):

```typescript
interface EmotionProfile {
  currentMood: AIAvatarState;
  recentEmotions: AIAvatarState[];
  moodDuration: number;
  maxMoodDuration: number;
}
```

**Features:**
- Mode-based emotion smoothing (Teacher/Companion/Coach)
- Random mood shift interval (10-20 cycles)
- Mode-specific emotional bias

### 3.4 AvatarVoiceBridge

**File:** `src/services/avatar/AvatarVoiceBridge.ts`

Direct bridge from voice events to avatar animation states:
- `listening-started` → `AnimationStateName.Listening`
- `speaking-started` → `AnimationStateName.Speaking`
- All other events → `AnimationStateName.Idle`

---

## 4. API Layer Analysis

### 4.1 AI Chat Endpoint

**File:** `api/ai/chat.ts`

**Security Features:**
- Request size bounding (`MAX_REQUEST_BYTES = 64KB`)
- Rate limiting (20 requests/minute/IP)
- Input validation (mode, intent, language format)
- Input sanitization (control character removal, whitespace normalization)
- ISO 639-1 language validation

**Fallback Behavior:**
- No API key → returns `buildFallbackResponse()`
- API error/timeout → returns `buildFallbackResponse()`

**OpenRouter Integration:**
```typescript
{
  model: 'openai/gpt-4o-mini',
  messages: buildMessages(payload),
  temperature: 0.7,
  max_tokens: 500
}
```

### 4.2 Request Flow

```
┌─────────────────┐
│  Client POST    │
│  /api/ai/chat   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│Security Checks: │
│ ─ Size limit    │
│ ─ Rate limit    │
│ ─ Validation    │
│ ─ Sanitization  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│Has API Key?     │
└───────┬─────────┘
        │ yes                    │ no
        ▼                        ▼
┌───────────────┐    ┌──────────────────┐
│Call OpenRouter│    │Fallback Response │
└───────┬───────┘    └────────┬─────────┘
        │                     │
        ▼                     ▼
┌─────────────────┐    ┌─────────────────┐
│Return Response  │◄──│Merge/Fallback   │
└─────────────────┘    └─────────────────┘
```

---

## 5. VRM Loading and Fallback

### 5.1 Current Implementation

**File:** `src/services/VRMLoaderService.ts`

The avatar.vrm file is a GLB without VRM metadata. The loader detects this and creates a fallback:

```typescript
function createFallbackVrm(): VRM {
  const scene = new Scene();
  const group = new Group();
  const geometry = new BoxGeometry(0.3, 0.8, 0.2);  // Placeholder box
  const material = new MeshBasicMaterial({
    color: 0x6366f1,
    transparent: true,
    opacity: 0.8
  });
  // ... minimal VRM wrapper
}
```

**Important:** `public/avatar.vrm` is **NOT** a valid VRM file. It is a placeholder GLB that triggers the fallback mechanism.

### 5.2 Fallback Trigger Conditions

1. File exists but fails to parse
2. File exists but lacks `userData.vrm` property
3. VRM metadata (humanoid, expressions, springs) is missing

---

## 6. Session Flow Architecture

### 6.1 Screen Transitions

```
                    ┌────────────────────────────────────────┐
                    │           APP STATE MACHINE             │
                    └────────────────────────────────────────┘
                              │
           ┌──────────────────┼──────────────────┐
           │                  │                  │
           ▼                  ▼                  ▼
        HOME             COMPANIONS          SESSION
   (Dashboard)         (Select companion)  (Live session)
           │                  │                  │
           │ onSelect         │ onProceed        │ onEnd
           ▼                  ▼                  ▼
        PRECALL ◄─────────── SESSION ◄────────── SUMMARY
     (Briefing)          (Active chat)       (Recap)
```

### 6.2 Data Flow

```
                    SessionState (screen)
                           │
                           ▼
                    ┌─────────────┐
                    │     UI      │
                    └──────┬──────┘
                           │
       ┌───────────────────┼───────────────────┐
       │                   │                   │
       ▼                   ▼                   ▼
  SessionMode        SessionSeconds       lastUserInput
       │                   │                   │
       ▼                   ▼                   ▼
┌──────────────┐   ┌──────────────┐   ┌──────────────┐
│ onSessionModeChange│ │  onEndSession │ │ handleAIResponse│
│ (Mode: Teacher/Companion/Coach)           │
└──────┬───────┘   └──────┬───────┘   └──────┬───────┘
       │                  │                  │
       │                  │                  ▼
       │                  │         ┌─────────────────┐
       │                  │         │ AI Service Call │
       │                  │         └────────┬────────┘
       │                  │                  │
       │                  ▼                  ▼
       │       ┌─────────────────┐   ┌─────────────────┐
       │       │voiceSessionMgr  │   │  TutorEngine    │
       │       └─────────────────┘   └─────────────────┘
       │                  │                  │
       └──────────────────┼──────────────────┘
                          ▼
                   ┌─────────────┐
                   │ AvatarVoice │
                   │    Bridge   │
                   └──────┬──────┘
                          │
                          ▼
                   ┌─────────────┐
                   │ Animation   │
                   │ Controller  │
                   └─────────────┘
```

---

## 7. Identified Gaps and Strengths

### 7.1 Strengths

1. **Clean Architecture**: Well-separated concerns between UI, services, and types
2. **Type Safety**: Comprehensive TypeScript definitions with no `any` usage
3. **Security**: Input validation, sanitization, and rate limiting in API layer
4. **Fallback Resilience**: Graceful degradation when API key missing or fails
5. **State Management**: Proper state machine design for voice sessions
6. **PWA Support**: Built-in offline capability configuration

### 7.2 Known Gaps

1. **Voice-to-Avatar Sync Test Coverage**: No dedicated tests for the state mapping logic
2. **Animation Behavior Verification**: Browser-based animation testing not automated
3. **Local Model Support**: Currently only OpenRouter; no local LLM/STT/TTS options
4. **Persistent Storage**: No IndexedDB/localStorage for session history or emotion profiles
5. **Privacy Controls**: No explicit privacy settings or data clearing options
6. **Accessibility Testing**: No automated a11y tests for WCAG compliance

### 7.3 Missing Features (vs OpenAmika)

| Feature | Astheria | OpenAmika |
|---------|----------|-----------|
| Local model support | ❌ | N/A (uses local SenseVoice, GPT-SoVITS) |
| WebSocket chat | N/A (REST API) | ✓ |
| Three-layer AI prompt | ❌ | ✓ |
| Qt6 desktop mode | ❌ | ✓ |
| Live2D support | ❌ | ✓ |
| Browser-only | ✓ | ✓ |
| Multi-port architecture | N/A | 5+ internal ports |

---

## 8. Build and Test Verification

### 8.1 Compilation Status

```bash
npm run build
# Exit code: 0 (success)
```

### 8.2 TypeScript Configuration

Target: ES2022, React 19 JSX, Strict mode

### 8.3 Lint Status

No oxlint errors reported in recent runs.

---

## 9. Recommendations for Astheria 2.0

### 9.1 Phase A Completion Status

| Requirement | Status |
|-------------|--------|
| Repository audit complete | ✅ |
| Voice session states documented | ✅ |
| Animation states documented | ✅ |
| API layer analyzed | ✅ |
| State mapping verified | ✅ |
| Fallback mechanism understood | ✅ |

### 9.2 Next Phase Recommendations (Phase B)

1. **Add tests for voice-to-avatar sync** - Unit tests for state mapping logic
2. **Browser animation verification** - Playwright tests for avatar behavior
3. **Local model support** - Add Ollama/llama.cpp integration
4. **Persistent storage** - IndexedDB for session history

---

## 10. Appendix: File Reference Map

| File | Purpose | Lines |
|------|---------|-------|
| `src/components/UI.tsx` | Main UI with 5 screens | 792 |
| `src/types/voice-session.ts` | Voice state types | 58 |
| `src/services/animation/AnimationState.ts` | Animation state config | 102 |
| `src/services/ai/types.ts` | AI types | 62 |
| `src/services/ai/TutorEngine.ts` | Emotion intelligence | 253 |
| `src/services/avatar/AvatarVoiceBridge.ts` | Voice-avatar bridge | 39 |
| `src/services/VRMLoaderService.ts` | VRM placeholder/fallback | 128 |
| `api/ai/chat.ts` | AI chat endpoint | 218 |
| `vite.config.ts` | Build configuration | 41 |
| `README.md` | Project documentation | 132 |

---

**Document Version:** 1.0  
**Last Updated:** 2026-12-23  
**Auditor:** Claude Code Autonomous Agent