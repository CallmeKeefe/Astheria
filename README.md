# Astheria

An expressive AI tutor web app with VRM avatar support, emotion intelligence, character animation, lip sync, voice, and AI integration.

Built with Vite + React 19 + TypeScript + Three.js + @pixiv/three-vrm.

## Features

- **Expressive AI tutor** with emotion profile tracking and persistent mood
- **VRM avatar rendering** via Three.js and @pixiv/three-vrm
- **Character animation** with mode-based emotion smoothing (Teacher/Companion/Coach)
- **Lip sync and voice** via browser Speech Synthesis and Speech Recognition
- **AI chat** with OpenRouter provider and mock fallback
- **Screen-based session flow**: home → companions → precall → session → summary
- **PWA support** with offline capability
- **PerformanceLab** diagnostic system with quality-tier detection

## Companion Modes

| Mode | Style | Personality |
|------|-------|-------------|
| Teacher | Clear and structured | Focused study partner for structured explanations |
| Companion | Warm and conversational | Gentle companion for everyday conversation practice |
| Coach | Motivating and action-oriented | Supportive coach for streaks and short learning loops |

## Session Flow

1. **Home** — Dashboard with daily conversation, quick practice, and progress
2. **Companions** — Select your AI tutor companion (Nova/Luna/Echo)
3. **Precall** — Pre-session briefing with mode selection
4. **Session** — Live chat, voice, and avatar interaction
5. **Summary** — Session recap with duration and focus

## Local Development

### Prerequisites

- Node.js 20+
- npm or pnpm
- **Optional**: Ollama (for local AI inference)

### Setup

```bash
# Clone the repository
git clone <repository-url>
cd astheria

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your OpenRouter API key (optional for demo mode)
# Users can also use local Ollama without any API key

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `OPENROUTER_API_KEY` | No | empty | OpenRouter API key for cloud AI responses |
| `OPENROUTER_MODEL` | No | `openai/gpt-4o-mini` | Model to use (if no user key provided) |
| `OPENROUTER_SITE_URL` | No | `http://localhost:5173` | Site URL for OpenRouter referer |
| `OPENROUTER_APP_NAME` | No | `Astheria AI Companion` | App name for OpenRouter header |
| `OLLAMA_ORIGINS` | No | `http://localhost:5173` | Allowed origins for cross-origin Ollama requests |

### AI Provider Options

Astheria supports two AI inference modes:

1. **Local Ollama** - Run models on your own hardware
   - Requires [Ollama](https://ollama.ai/) to be installed and running
   - Select from your locally installed models
   - No API key needed, all processing stays local

2. **OpenRouter BYOK** - Use your own API key
   - Enter your personal OpenRouter API key in Settings
   - Choose from available cloud models
   - Requires internet connection

### Demo Mode

Without an OpenRouter API key, the app runs in **demo mode** with mock AI responses. All features work, including emotion tracking, avatar state transitions, and session flow.

## Project Structure

```
src/
  App.tsx                 # Main app component with session flow
  components/
    UI.tsx                # UI component with all screens
    AvatarCanvas.tsx      # Three.js VRM avatar rendering
    PerformanceLabPanel.tsx # Performance diagnostics
  services/
    ai/
      TutorEngine.ts      # AI tutor with emotion intelligence
      AIService.ts        # AI service client
      types.ts            # AI types (intent, mode, avatar state)
    animation/
      AvatarAnimationController.ts
      AvatarExpressionController.ts
    audio/
      VoiceSessionManager.ts
      SpeechInputService.ts
      SpeechOutputService.ts
    avatar/
      AvatarService.ts
      AvatarVoiceBridge.ts
    performance/
      PerformanceLab.ts   # Quality-tier detection
  types/
    audio.ts
    voice-session.ts
api/
  ai/chat.ts              # AI chat API route (Vercel)
server/
  ai-server.mjs           # Standalone AI server for local dev
public/
  avatar.vrm              # VRM avatar model
  pwa-*.png               # PWA icons
```

## Community

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to contribute.

See [CODE_OF_CONDUCT](CODE_OF_CONDUCT.md) for community guidelines.

See [SECURITY.md](SECURITY.md) for security vulnerability reporting.

## License

This project does not currently have a license. Please see [LICENSING](LICENSING.md) for licensing options and implications.

## Attribution

© Steven Keefe

Built with Vite + React 19 + TypeScript + Three.js + @pixiv/three-vrm.
