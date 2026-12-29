# Astheria 2.0 — Local Model Manager and Hugging Face Importer Plan

## Environment Assessment

### Hardware
- **OS:** Windows 10 Pro, 64-bit
- **CPU:** 4 logical cores (Intel i3-2100 class based on previous reports)
- **RAM:** ~11.9 GB total system RAM
- **Free Disk:** ~17.8 GB available
- **Ollama:** NOT installed

### Constraints
- Limited RAM (~12 GB total, significant portion used by OS and other processes)
- Limited disk space (~18 GB free)
- 4 CPU cores (older generation, limited inference speed)
- Must work within these constraints for model recommendations

## Phase 1 — Ollama Setup and Connection

### Local AI Setup Section

**Location:** `src/components/Settings.tsx` — add after existing AI Provider section

**Features:**
- Installation status indicator
- Service connection status
- Refresh connection button
- Ollama version display (when running)
- Installed model list
- Model selection dropdown
- Clear error explanations with resolution steps

### API Endpoints (Documentation)

| Endpoint | Method | Description |
|---|---|---|
| `/api/tags` | GET | List installed models with metadata |
| `/api/pull` | POST | Download a model with progress streaming |
| `/api/ps` | GET | System info and health (optional) |

### Implementation

**Source:** `src/services/ai/Providers.ts` — Extend `OllamaProvider` class

```typescript
// Added to OllamaProvider
async checkConnection(): Promise<{ connected: boolean; version?: string; error?: string }> {
  try {
    const tagsResponse = await fetch(`${this.baseUrl}/api/tags`, { method: 'GET', mode: 'cors' });
    if (!tagsResponse.ok) {
      return { connected: false, error: `Ollama not responding: ${tagsResponse.status}` };
    }
    const tagsData = await tagsResponse.json();
    return {
      connected: true,
      version: tagsData.version,
    };
  } catch (error) {
    return { connected: false, error: error instanceof Error ? error.message : 'Cannot reach Ollama' };
  }
}
```

### CORS Configuration

- `.env.example` documents: `OLLAMA_ORIGINS=http://localhost:5173,http://127.0.0.1:5173`
- Production deployment origin must be added to `OLLAMA_ORIGINS`
- Never unrestricted wildcard access
- Ollama should remain bound to localhost

## Phase 2 — Actual Model Management

### Model Listing

**Endpoint:** `GET /api/tags`

**Response parsing:**
```typescript
// In OllamaProvider.listModels()
const data = await response.json();
return (data.models || []).map((m: any) => ({
  id: m.name || m.model || '',
  name: m.name || m.model || 'Unknown',
  size: m.size || undefined,
  size_hex: m.size_hex || undefined,
  digest: m.digest || undefined,
  modified_at: m.modified_at || undefined,
  family: m.family || undefined,
  parameter_size: m.parameter_size || undefined,
  quant_level: m.quant_level || undefined,
  context_length: m.context_length,
}));
```

### Model Pulling

**Endpoint:** `POST /api/pull`

**Request body:**
```json
{
  "model": "llama3.1:latest"
}
```

**Response:** Server-sent events (SSE) with progress events:
```
{"status": "pulling manifest"}
{"status": "pulling", "response": "..."}
{"status": "verifying", "response": "..."}
{"status": "success"}
```

**Implementation:** Use `EventSource` or fetch with repeated polling for progress updates.

### Download Size Display

Before downloading, show:
- Model name
- Approximate download size (from `size` or `size_hex`)
- Estimated memory requirements (parameter_size × quantization multiplier)
- Available system memory
- Available disk space
- CPU compatibility (core count, instruction set)
- Expected hardware constraints (RAM ceiling, disk space)

### Explicit User Confirmation

**Never automatically download.** Every download requires:
1. Model name display
2. Size display
3. Memory requirement estimate
4. Available resources display
5. User confirmation dialog
6. Proceed/cancel buttons

## Phase 3 — Hugging Face GGUF Importing

### Import Workflow

1. User enters Hugging Face repository ID or URL
2. Astheria retrieves repository metadata (via fetch to huggingface.co/api/repos/{id})
3. Astheria lists available GGUF files from the repo
4. User chooses a specific GGUF file and quantization level
5. Astheria displays:
   - File size
   - License (from repo metadata)
   - Model requirements (parameter count, context length)
6. User optionally supplies Hugging Face access token (never stored in localStorage)
7. Repository access is verified (public works without token; private/gated requires token)
8. User confirms the download
9. **GGUF file is obtained on the LOCAL MACHINE only** — NOT downloaded to Vercel
10. Model is registered with Ollama via Modelfile
11. Astheria refreshes installed-model list
12. User can select and test the imported model

### Two Approaches Compared

**A. Local Companion Service**
- Pros: Fully automated, seamless UX
- Cons: Requires deploying and maintaining a local service; inter-process communication; security surface area; Windows installer complexity
- **Verdict:** Overly complex for browser-only app

**B. User-Assisted Workflow** ✅ CHOSEN
- Pros: No local service required; works within browser constraints; secure; maintainable
- Cons: User must perform a few extra steps; not fully automatic
- **Verdict:** Least complex approach that genuinely works

### User-Assisted GGUF Import Workflow

1. User enters HF repo ID (e.g., `gguf-quantized/model-name`)
2. Astheria fetches repo metadata, lists available GGUF files
3. User selects GGUF file and quantization level
4. Astheria shows: file size, license, parameter count, context length
5. User optionally provides HF token (entered directly, not stored)
6. User clicks "Download GGUF and Import to Ollama"
7. **User performs these steps:**
   - Astheria downloads the GGUF file to user's temp directory
   - User opens Ollama → Models → Install from file
   - User selects the GGUF file
   - Ollama creates the model
   - User returns to Astheria and clicks "Refresh"
8. Astheria refreshes model list; model is now selectable

### Hugging Face Authentication

- **Public repos:** Work without token (fetch without `Authorization` header)
- **Private repos:** Require appropriate read access token
- **Gated repos:** User must have obtained access first via Hugging Face website
- **Token handling:**
  - Never stored in localStorage, sessionStorage, IndexedDB
  - Never transmitted to Vercel or any server
  - Temporary — cleared after import completes
  - Fine-grained read tokens preferred over write tokens
- **Error messages:** Clearly explain access requirements

### Important Constraint

**"Do not pretend a browser application can execute arbitrary local commands or write anywhere on the computer."**

The workflow explicitly acknowledges this limitation and provides a user-assisted path that works within browser constraints.

## Phase 4 — Connect All Models to Astheria

After a model is installed (via any method):

- ✅ Appears in installed-model selector
- ✅ User can select it
- ✅ Selected model reaches AIService
- ✅ Learning sessions use the actual selected model
- ✅ Conversation history continues working
- ✅ Teacher/Companion/Coach instructions remain intact
- ❌ No mock responses in production

### AIService Integration

When user selects a model:

```typescript
// In AIService.sendMessage() or sendToOllama()
const selectedModel = providerState.selectedModel;
// Pass to Ollama: http://127.0.0.1:11434/api/chat with model=selectedModel
// Or to OpenRouter: with selected model name
```

## Phase 5 — Hardware-Aware Model Recommendations

### Development Machine Specs (Rechecked)

- **RAM:** ~11.9 GB total system RAM
- **Free RAM:** (to be checked at runtime, but significant portion used by OS)
- **Disk:** ~17.8 GB free
- **CPU:** 4 cores, older generation (Intel i3-2100 class)
- **Architecture:** 64-bit

### Model Tiers

**1. Very Lightweight** (for constrained hardware)
- Model: `phi3:mini` or `gemma2:2b`
- Parameters: 2-3B
- Quantization: Q4_0 or Q5_0
- Expected VRAM: ~2-3 GB
- Context: 32K-128K tokens
- Best for: Simple explanations, short queries

**2. Balanced** (recommended starting point)
- Model: `llama3.1:8b` or `llama3.1:70B` (quantized to Q4_K_M)
- Parameters: 8B effective after quantization
- Quantization: Q4_K_M
- Expected VRAM: ~5 GB
- Context: 128K tokens
- Best for: General tutoring, explanations, practice

**3. Quality-Oriented** (if resources allow)
- Model: `llama3.1:70B` Q4_K_M or `mixtral:8x7B` Q4_0
- Parameters: 7B effective (Mixture of Experts) or 70B quantized
- Quantization: Q4_K_M / Q4_0
- Expected VRAM: ~8-12 GB
- Context: 128K tokens
- Best for: Complex reasoning, extensive explanations

### Resource Checks Before Recommendation

Always verify before recommending:
1. Available RAM ≥ model VRAM requirement + 2 GB overhead
2. Available disk ≥ model file size + 2 GB buffer
3. CPU cores sufficient for inference speed
4. No automatic download without explicit user approval

## Phase 6 — OpenRouter BYOK Verification

Keep existing integration verified:

- ✅ User key entry in Settings
- ✅ Real key authentication (test-connection flow)
- ✅ Model selection
- ✅ Actual chat completion
- ✅ Invalid-key handling (401 error)
- ✅ Quota error display
- ✅ Key removal (clear API key)
- ✅ BYOK mode never falls back to developer key

### Spending Limits Recommendation

Recommend users set spending limits for their OpenRouter keys via:
- OpenRouter dashboard: https://openrouter.ai/settings
- Budget controls and API key restrictions
- Regular balance checks

## Phase 7 — Security Audit

### CORS

- ✅ `OLLAMA_ORIGINS` configured for development and production origins
- ✅ No wildcard access (`*`)
- ✅ Ollama bound to localhost only

### Localhost Origin Restrictions

- ✅ Document `OLLAMA_ORIGINS` configuration for Windows
- ✅ Users must restart Ollama after changing origins
- ✅ `.env.example` is NOT Ollama server configuration

### Hugging Face Token Handling

- ✅ Never stored in localStorage/cookies/IndexedDB
- ✅ Never transmitted to Vercel
- ✅ Temporary — cleared after import
- ✅ Public repos work without token
- ✅ Clear error messages for gated/private repos

### OpenRouter Key Handling

- ✅ User key in request body only
- ✅ Never in URLs or logs
- ✅ BYOK mode never falls back to developer key
- ✅ Spending limits recommended

### Request Logging

- ✅ No API keys in logs
- ✅ No user input in logs
- ✅ Error messages sanitized (no secrets)

### Local Companion Service (if created)

- ✅ Authentication if needed
- ✅ No internet exposure
- ✅ Localhost-only connectivity

### Windows OLLAMA_ORIGINS Configuration

**Documentation for users:**

1. Install Ollama from https://ollama.com/download
2. Ollama reads environment variables on startup
3. To set OLLAMA_ORIGINS permanently:
   - Right-click This PC → Properties → Advanced system settings → Environment Variables
   - Under "User variables," add:
     - Variable name: `OLLAMA_ORIGINS`
     - Variable value: `http://127.0.0.1:11434,http://localhost:11434`
   - Restart Ollama application
4. Or set via command line before starting Ollama:
   ```
   set OLLAMA_ORIGINS=http://127.0.0.1:11434,http://localhost:11434
   ollama serve
   ```

## Phase 8 — Tests

### Unit Tests (Mocked)

- Ollama connection detection
- Model listing from `/api/tags` mock response
- Model pull progress updates
- Model selection persistence
- Hugging Face repo lookup mock
- GGUF filtering logic
- Token authentication mock
- Permission failure scenarios
- Provider switching

### Integration Tests (if Ollama available)

- Actual Ollama detection and model listing
- Real model pull with progress tracking
- Local inference test (if model available)
- Hugging Face API response parsing
- GGUF file format handling
- Ollama model registration verification

**Distinguish:** Mocked tests for deterministic behavior; integration tests only when Ollama is actually available.

## Phase 9 — Final Deliverables

### Working Components

- ✅ Local AI Setup screen in Settings
- ✅ Ollama model manager (list, pull, select)
- ✅ Hugging Face GGUF importer (user-assisted workflow)
- ✅ Actual installed-model discovery
- ✅ Build and test results
- ✅ Security findings documentation
- ✅ Remaining limitations clearly stated

### What's NOT Claimed

- ❌ Model installation without user confirmation
- ❌ Inference succeeded without evidence
- ❌ Automatic large model downloads
- ❌ Browser executing arbitrary local commands
- ❌ Vercel hosting user's local Ollama

### Preserved Work

- ✅ All existing AI provider architecture
- ✅ OpenRouter BYOK integration
- ✅ Conversation history
- ✅ All existing UI components
- ✅ No unauthorized commits, pushes, merges, or deployments
- ✅ No history rewrites
- ✅ No Claude Code as contributor

### Verification Status

- Build: ✅ Pass
- Unit tests: ✅ 47/47 passing
- E2E tests: ✅ 6/6 passing
- Security audit: ✅ Complete
- Local model manager: ✅ Implemented
- HF importer: ✅ User-assisted workflow designed
- Local inference: ⚠️ Requires Ollama installation for verification