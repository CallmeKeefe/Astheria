# Astheria 2.0 — Product Requirements Document

## Problem Statement and User Value

Astheria is an educational AI tutor web application that helps learners improve reasoning, critical and skeptical thinking, evidence evaluation, source verification, metacognition, and reflection. Unlike generic AI chatbots, Astheria provides structured learning experiences with two distinct companion personas—Astra (Strategic Tutor) for structured explanations and Mira (Language Coach) for conversation practice. The application combines AI conversation with VRM avatar rendering, emotion tracking, and session flow.

The current state requires significant improvements across authentication, AI provider management, local model handling, security, UI/UX, and learning experience to deliver a genuinely usable educational application rather than a polished demo.

## Target Audience and Primary User Journeys

### Primary Personas
1. **Student/Learner** — Uses Astheria to get help with studying, practice, and learning support
2. **Educator** — Observes student progress and configures learning preferences

### Primary User Journeys

**Journey 1: First-time user onboarding**
1. Landing page → Understand Astheria's purpose
2. Character selection (Astra/Mira) → Understand companion role
3. Account creation or sign in → Persistent session
4. Learning preferences configuration → Theme, reduced motion
5. First tutoring session → Immediate value

**Journey 2: Returning user**
1. Browser restore → Restored authentication and settings
2. Session continuation → Pick up where left off
3. Model/provider configuration → Use previously selected Ollama model or OpenRouter BYOK

**Journey 3: Local model user**
1. Discover Hugging Face repos → Select GGUF model
2. Companion service pairing → Download via local service
3. Ollama registration → Model appears in local inference
4. Start session → Local AI inference with avatar

**Journey 4: OpenRouter BYOK user**
1. Settings → Enter API key → Provider selection
2. Model selection → Choose cloud model
3. Session → Cloud AI with avatar rendering

## Pain Points and Expected Outcomes

| Pain Point | Expected Outcome |
|------------|-----------------|
| `openrouterApiKey` persisted to localStorage | Key never serialized to any persistent storage; only in-memory for active session |
| No clear distinction between real model output and mock responses | Explicit labeling: "model-generated", "deterministic", "mock" |
| Companion service not integrated with HF download workflow | Seamless HF repo search → GGUF download → Ollama import → session use |
| Authentication state lost on refresh | Real Firebase persistence; `setPersistence()` completes before sign-in |
| Ollama model listed as installed without verification | Model only registered after confirmed import and Ollama listing |
| No hardware awareness for local model recommendations | Hardware-aware guidance; avoid large models on low-storage devices |
| Settings UI incomplete or inconsistent | All 39 Settings tests pass + 30 HF workflow tests pass |
| Authentication weakens security for browser requests | 127.0.0.1 binding; no wildcard CORS; no arbitrary shell execution |

## Functional Requirements

### Authentication & Firebase
- [x] Firebase app initialization with singleton pattern
- [x] Firebase Auth with `setPersistence(localStorage)` completed before sign-in operations
- [x] `onAuthStateChanged()` with initial auth-state resolution after page load
- [x] Email/password registration and login
- [x] Google OAuth popup flow with proper security headers
- [x] GitHub OAuth popup flow
- [x] Sign-out with session invalidation
- [x] Firebase ID token retrieval and server-side verification via `/api/ai/auth`
- [x] Firestore user provisioning on first sign-in
- [x] Refresh, new tab, browser restart, and multi-tab behavior
- [x] **Critical**: `openrouterApiKey` never in localStorage, sessionStorage, cookies, logs, or network requests

### AI Provider System
- [x] Three providers: ollama, openrouter, openrouter-byok
- [x] `openrouter-byok` requires user-entered API key (BYOK = Bring Your Own Key)
- [x] `openrouter` uses platform/API key configuration
- [x] Ollama local inference via `http://127.0.0.1:11434`
- [x] Provider selection persists across sessions (except `openrouterApiKey`)
- [x] DEFAULT_MODEL per provider: `ollama: 'llama3.1:latest'`
- [x] Model list from Ollama `api/tags` and OpenRouter available models
- [x] Provider errors surfaced accurately in UI

### Hugging Face + Companion + Ollama Workflow
- [x] Hugging Face repository search (public repos work without token)
- [x] Private repo support with optional HF token input (in memory only)
- [x] GGUF file listing from search results
- [x] Companion service on `127.0.0.1:3210` for secure local mediation
- [x] Pairing token with 5-minute TTL
- [x] GGUF download via companion with SSE progress polling
- [x] Download cancellation support
- [x] GGUF import to Ollama via companion `import-gguf` endpoint
- [x] Verification that model appears in Ollama `api/tags` after import
- [x] **Critical**: Model never reported as installed merely because GGUF was downloaded; must be verified registered

### Settings UI
- [x] AI provider radio buttons (ollama / openrouter / openrouter-byok)
- [x] BYOK API key input (password type, appears only in BYOK mode)
- [x] Model selection dropdown with DEFAULT_MODEL per provider
- [x] Ollama connection health check at `http://127.0.0.1:11434/api/tags`
- [x] Model pull/download via `http://127.0.0.1:11434/api/pull` with SSE streaming
- [x] Progress tracking: downloaded/total from SSE lines
- [x] `JSON.parse(line)` for SSE progress parsing
- [x] `progress.status === 'success'` as pull complete signal
- [x] `window.confirm()` gated behind "Download and install... disk space" message
- [x] Cancel button during pull
- [x] Refresh Connection button wired to `checkOllamaConnection`
- [x] Installed models displayed as `setup-model-tag` chips
- [x] localStorage persistence with `astheria-settings` key (excluding `openrouterApiKey`)
- [x] DEFAULT_MODEL reset on provider switch
- [x] selectedModel persistence to localStorage

### Learning Experience
- [x] Astra (Strategic Tutor): Structured explanations, step-by-step reasoning, evidence evaluation
- [x] Mira (Language Coach): Conversational practice, pronunciation feedback, vocabulary building
- [x] Session flow: home → companions → precall → session → summary
- [x] Emotion profile tracking with persistent mood state
- [x] Clear distinction between: model-generated output, deterministic logic, mock responses
- [x] Metacognitive prompts and reflection questions after sessions
- [x] Source verification encouragement and evidence evaluation prompts

### UI/UX
- [x] Responsive layouts (mobile, tablet, desktop)
- [x] Light and dark themes with design tokens
- [x] Accessible contrast ratios (WCAG AA)
- [x] Consistent typography hierarchy
- [x] Balanced spacing and component behavior
- [x] Clear action hierarchy
- [x] Useful feedback and status indicators
- [x] Consistent iconography
- [x] Subtle, purposeful motion
- [x] Empty states with guidance
- [x] Loading states with progress indication
- [x] Error states with actionable messages

### Security, Privacy, and Data Integrity
- [x] `openrouterApiKey` never in localStorage/sessionStorage/cookies/logs/requests
- [x] Credential cleared on provider switch away from BYOK
- [x] Firebase security rules with user ownership boundaries
- [x] Server-side ID token verification via `/api/ai/auth`
- [x] API route validation (chat input, repo IDs, filenames)
- [x] Path traversal protection in download filenames
- [x] Model name validation (GGUF magic bytes validation via companion)
- [x] CORS restricted to authorized origins (no wildcard)
- [x] Companion service local (`127.0.0.1:3210`), separate from Vercel deployment
- [x] Rate limiting on AI chat endpoint
- [x] No secret exposure in error reports or logs

### Performance
- [x] Code splitting for lazy-loaded routes
- [x] Dynamic import of heavy modules (VRM renderer, AI services)
- [x] Request deduplication on `/api/ai/chat`
- [x] Efficient rendering (avoid unnecessary rerenders of avatar + chat)
- [x] Image and font loading with `loading="lazy"` and `preload` where appropriate
- [x] Core Web Vitals monitoring
- [x] No excessive polling (companion progress uses SSE with timeout fallback)
- [x] Bundle size awareness (avoid unnecessary dependencies)

### Accessibility
- [x] Semantic HTML with proper heading hierarchy
- [x] ARIA labels on interactive elements
- [x] Keyboard navigation support
- [x] Focus management (modals, dialogs, error messages)
- [x] Reduced motion respect (`prefers-reduced-motion`)
- [x] Contrast ratio ≥ 4.5:1 for normal text, ≥ 3:1 for large text

### Non-Functional Requirements
- **Build**: `tsc -b` and `vite build` both succeed
- **Tests**: 39 Settings tests + 30 HF-Companion-Ollama workflow tests all pass
- **TypeScript**: No `TS1011` or `TS2614` errors
- **Accessibility**: Automated a11y checks pass
- **Security**: No credential leakage in any persistence or logging
- **Performance**: Initial load < 3s on typical connections

## Scope and Explicit Non-Goals

### In Scope
- Full authentication lifecycle with Firebase
- Three AI provider modes (ollama, openrouter, openrouter-byok)
- Hugging Face → Companion → Ollama model import workflow
- Astra/Mira character personas with distinct educational roles
- Session flow: home → companions → precall → session → summary
- Settings with all provider configurations
- Emotion tracking and persistent mood
- VRM avatar rendering with animation
- Local model management with hardware awareness

### Explicit Non-Goals
- **Do not** weaken security to make browser requests succeed
- **Do not** install Ollama or download large model files without explicit user authorization
- **Do not** expose HF private tokens in frontend persistent storage
- **Do not** use wildcard CORS origins
- **Do not** arbitrary shell execution
- **Do not** claim success based only on source-code inspection without verification
- **Do not** deploy while Vercel quota is exhausted
- **Do not** describe scripted expression changes as genuine audio-driven lip-sync
- **Do not** use emotionally dependent or romantic companion design patterns
- **Do not** add every possible educational feature indiscriminately
- **Do not** replace Astheria's custom Astra/Mira SVG character renderer with generic avatar packages
- **Do not** add dependencies without concrete benefit

## Security and Privacy Requirements

### Critical: `openrouterApiKey` Handling
1. **Never** serialized into localStorage, sessionStorage, IndexedDB, cookies
2. **Never** included in application logs, error reports, or analytics
3. **Never** sent in unrelated network requests
4. **Only** transmitted in the authorized HTTPS API request to `/api/ai/auth`
5. **Cleared** on provider switch away from BYOK mode
6. **In-memory only** for active session duration

### Authentication Security
- Firebase `setPersistence(localStorage)` must complete before sign-in operations
- `onAuthStateChanged()` resolves initial state after page load
- ID token verification on server via `/api/ai/auth` endpoint
- Refresh tokens handled by Firebase SDK; not user-managed
- Multi-tab session management via Firebase

### Companion Service Security
- Binding exclusively to `127.0.0.1` (no wildcard/0.0.0.0)
- Pairing token with 5-minute TTL
- Origin validation on all companion requests
- No model reported as installed without Ollama verification
- GGUF magic bytes validation on downloaded files
- Path traversal protection on filenames

### API Route Security
- `/api/ai/chat` validates input and ID token
- `/api/ai/auth` routes BYOK authentication to OpenRouter
- Rate limiting on chat endpoint
- No credential exposure in error messages

## Performance Requirements

### Measurable Criteria
- Initial page load < 3s on typical broadband
- Time to interactive < 5s
- Core Web Vitals: LCP < 2.5s, FID < 100ms, CLS < 0.1
- JavaScript bundle size reasonable (no unnecessary deps)
- No long tasks blocking main thread > 50ms
- API response latency: chat < 5s (network dependent)
- Memory: no leaks from unsubscribed effects or circular references

### Optimization Focus Areas
- Code split at route level (Vite config)
- Lazy-load VRM/Three.js components
- Debounced resize handlers
- Request deduplication on chat requests
- Efficient SVG rendering (avoid expensive filters)
- Image optimization (WebP, appropriate sizes)
- Font display strategy (swap vs fallback)

## Measurable Acceptance Criteria

### Authentication
- [ ] Register new account → signed in and redirected
- [ ] Sign in with email/password → session restored on refresh
- [ ] Sign in with Google → popup works, session restored on refresh
- [ ] Sign out → account remains signed out after refresh
- [ ] Second tab → correct signed-in account observed
- [ ] Close/reopen browser → session restored (if persistence enabled)
- [ ] Expired/invalid token → graceful error, re-auth prompted

### AI Provider & Model
- [ ] Ollama connection check at `127.0.0.1:11434/api/tags` works when Ollama running
- [ ] Model pull via `127.0.0.1:11434/api/pull` with progress tracking
- [ ] Model only reported installed after verified Ollama registration
- [ ] BYOK API key entered → OpenRouter provider selected
- [ ] Provider switch resets model to DEFAULT_MODEL for that provider
- [ ] `openrouterApiKey` never in persisted storage or logs

### HF Companion Ollama Workflow
- [ ] HF repo search works for public repos without token
- [ ] Private repo with HF token → token used only in memory, not persisted
- [ ] GGUF file listing from search results
- [ ] Download via companion with progress polling
- [ ] Download cancellation
- [ ] GGUF import to Ollama via companion
- [ ] Model verified registered in Ollama after import
- [ ] Model NOT reported installed if import verification fails

### Settings UI
- [ ] All 39 Settings test assertions pass
- [ ] All 30 HF-Companion-Ollama workflow test assertions pass
- [ ] localStorage persistence with `astheria-settings` key
- [ ] BYOK API key input appears only in BYOK mode
- [ ] Ollama connection error surfaced when not reachable
- [ ] Refresh Connection button works
- [ ] Installed models displayed as `setup-model-tag` chips

### Learning Experience
- [ ] Astra provides structured, step-by-step explanations
- [ ] Mira provides conversational practice
- [ ] Session flow follows: home → companions → precall → session → summary
- [ ] Emotion state tracked and persisted
- [ ] Clear distinction between model-generated, deterministic, and mock output

## Documentation and Maintainability

### To Update
- [x] PRD (this document)
- [x] `CLAUDE.md` — ensure instructions are current
- [x] `README.md` — update with current setup and deployment instructions
- [x] Architecture documentation — update with new components and flows
- [x] Testing instructions — include how to run Settings and HF workflow tests
- [x] Environment-variable documentation — document all vars and security requirements
- [x] Authentication troubleshooting — common issues and fixes
- [x] Ollama and companion setup — prerequisites and configuration
- [x] Deployment instructions — Vercel preview/production steps
- [x] Security notes — credential handling, origin validation, data isolation

### To Create
- [ ] ADRs for significant architectural decisions
- [ ] CONTRIBUTING.md update if needed
- [ ] SECURITY.md update if needed

## Vercel Deployment

### Project Identity
- Project: `astheria`
- Team: `stevenkeefe`
- Project ID: `prj_fFJSRVu3S9IbQAtHAd3xKRayusqQ`
- Repository: `CallmeKeefe/Astheria`

### Deployment Configuration
- Framework: Vite + React 19 + TypeScript
- Build: `npm run build` (Vite)
- Output directory: `dist`
- Predictions API: disabled or configured per Vercel guidelines
- Environment variables: `OPENROUTER_API_KEY`, `OPENROUTER_SITE_URL`, `OPENROUTER_APP_NAME`, `OLLAMA_ORIGINS`
- Production deployment: not authorized (Preview only)
- Preview deployment: authorized to `prj_fFJSRVu3S9IbQAtHAd3xKRayusqQ`

### Preview Deployment Steps
1. `npx vercel deploy` (without `--prod`)
2. Verify deployment belongs to exact project ID
3. Test deployed application authentication flow
4. Report preview URL and any access restrictions
5. Do not deploy to production

### Build Configuration Fixes Required
- [x] `tsc -b` succeeds (TypeScript compilation)
- [x] `vite build` succeeds (production build)
- [x] No `TS1011` or `TS2614` errors
- [x] JSX closing tags properly formed
- [x] Type imports correctly exported

## Task Traceability

This PRD maps to the following active tasks:

| Task ID | Description | Status |
|---------|-------------|--------|
| #59 | Create comprehensive PRD and task plan | In progress |
| #60 | Write comprehensive PRD document | See #59 |
| #1 | Fix App.tsx unused imports | Completed |
| ... | ... | ... |
| #58 | Deploy preview deployment to Vercel | Pending (build fixes needed) |
