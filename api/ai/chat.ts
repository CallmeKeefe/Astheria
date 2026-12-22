import type { AIConversationRequest, AIResponse, AITutorIntent, AIAvatarState } from '../../src/services/ai/types.js';

declare const process: { env: Record<string, string | undefined> };

const MAX_INPUT_LENGTH = 2000;
const MAX_OUTPUT_LENGTH = 1800;
const MAX_REQUEST_BYTES = 64 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
// Best-effort per-instance guard only. Configure a shared/edge limiter before enabling a paid provider.
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

const isRateLimited = (ip: string, now = Date.now()): boolean => {
  for (const [key, bucket] of rateLimitBuckets) {
    if (bucket.resetAt <= now) rateLimitBuckets.delete(key);
  }
  const current = rateLimitBuckets.get(ip);
  if (!current || current.resetAt <= now) {
    rateLimitBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > RATE_LIMIT_MAX;
};
const ALLOWED_MODES = ['Teacher', 'Companion', 'Coach'] as const;
const ALLOWED_INTENTS: AITutorIntent[] = [
  'explain', 'solve', 'hint', 'practice', 'quiz', 'summarize', 'review',
  'translate', 'grammar', 'vocabulary', 'writing', 'reading', 'speaking', 'concept-check',
];
const ALLOWED_EMOTIONS = new Set<AIAvatarState>([
  'idle', 'listening', 'thinking', 'speaking', 'happy', 'confused', 'surprised',
  'curious', 'encouraging', 'concerned', 'proud',
]);

const json = (body: unknown, status = 200, extraHeaders: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });

const clean = (value: unknown, limit: number) =>
  String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit);

const inferIntent = (input: string): AITutorIntent => {
  const source = input.toLowerCase();
  if (/\b(hint|clue|nudge)\b/.test(source)) return 'hint';
  if (/\b(quiz|test me|practice|exercise|drill)\b/.test(source)) return 'practice';
  if (/\b(solve|calculate|equation|work out)\b/.test(source)) return 'solve';
  if (/\b(translate|translation)\b/.test(source)) return 'translate';
  if (/\b(grammar|verb|tense|sentence)\b/.test(source)) return 'grammar';
  if (/\b(vocabulary|meaning of|define)\b/.test(source)) return 'vocabulary';
  if (/\b(summarize|summary|recap)\b/.test(source)) return 'summarize';
  if (/\b(essay|paragraph|write)\b/.test(source)) return 'writing';
  if (/\b(read|passage)\b/.test(source)) return 'reading';
  if (/\b(speak|pronounce|conversation)\b/.test(source)) return 'speaking';
  if (/\b(check|understand|concept)\b/.test(source)) return 'concept-check';
  return 'explain';
};

const inferEmotion = (input: string, mode: string, intent: AITutorIntent): AIAvatarState => {
  const source = input.toLowerCase();
  if (/\b(confused|don't understand|do not understand|stuck|lost)\b/.test(source)) return 'concerned';
  if (intent === 'practice' || intent === 'quiz') return 'happy';
  if (mode === 'Coach') return 'encouraging';
  if (intent === 'concept-check' || intent === 'explain') return 'curious';
  return 'encouraging';
};

const buildMockResponse = (payload: AIConversationRequest): AIResponse => {
  const intent = payload.interactionType ?? inferIntent(payload.userInput);
  const emotion = inferEmotion(payload.userInput, payload.mode, intent);
  const prompt = clean(payload.userInput, 120);
  const guidance: Record<AITutorIntent, string> = {
    explain: 'Start with the central idea, then connect it to one simple example. I will check your understanding before moving on.',
    solve: 'We can solve this in small steps. First identify what is known, then choose the relationship that connects it to the unknown.',
    hint: 'Start by identifying the key information and the first step you can justify. Try that before looking at a full solution.',
    practice: 'Let us practise one small idea at a time. I will give you a question, then explain the reasoning behind the answer.',
    quiz: 'Let us check what you remember with one focused question, then use your answer to choose the next step.',
    summarize: 'I will reduce the topic to its main ideas, explain how they connect, and finish with a quick recall check.',
    review: 'Let us revisit the most important idea, look for gaps, and reinforce it with a short example.',
    translate: 'We will preserve the meaning first, then look at word choice, tone, and context.',
    grammar: 'We will identify the structure, explain why it works, and compare it with a corrected example.',
    vocabulary: 'We will define the word in context, look at a natural example, and distinguish it from similar terms.',
    writing: 'We can shape this into a clear paragraph with one central claim, supporting reasoning, and a concise conclusion.',
    reading: 'We will identify the main claim, supporting details, and clues that reveal the passage’s meaning.',
    speaking: 'We will practise a natural phrase, focus on clarity, and build confidence through short repetitions.',
    'concept-check': 'Tell me which part feels uncertain. We can test the core idea with a simpler example.',
  };
  const intro = payload.mode === 'Teacher'
    ? 'I will guide this clearly and step by step.'
    : payload.mode === 'Coach'
      ? 'Let us make a practical next move.'
      : 'We can work through this together.';
  return {
    text: intro + ' You asked about “' + prompt + '”. ' + guidance[intent],
    language: payload.language || 'en-US',
    educationalIntent: intent,
    suggestedAvatarState: emotion,
    suggestedAction: 'Ask a follow-up question or choose a practice prompt',
    provider: 'mock',
    mock: true,
  };
};

const systemPrompt = (payload: AIConversationRequest) => {
  const persona = payload.mode === 'Teacher'
    ? 'You are a patient, precise teacher. Explain concepts clearly, use examples, and check understanding.'
    : payload.mode === 'Coach'
      ? 'You are a constructive study coach. Encourage effort, give practical next steps, and avoid empty praise.'
      : 'You are a warm, curious learning companion. Be natural, respectful, and focused on helping the learner understand.';
  return [
    persona,
    'You are an educational tutor. Adapt to the requested language: ' + (payload.language || 'en-US') + '.',
    'Answer the actual question. For a problem, show a clear method and reasoning. For a request for a hint, do not reveal the complete solution. Ask at most one useful follow-up question.',
    'Keep the response focused, readable, and age-appropriate. Do not pretend to have feelings or a personal relationship. Express warmth through helpful wording.',
    'Return only a JSON object with keys text, educationalIntent, suggestedAvatarState, and suggestedAction.',
    'educationalIntent must be one of: ' + ALLOWED_INTENTS.join(', ') + '. suggestedAvatarState must be one of: idle, happy, confused, surprised, curious, encouraging, concerned, proud.',
    'Choose an avatar state that fits the instructional moment: happy for a practice success, curious for exploration, concerned for confusion or difficulty, encouraging for a constructive next step, proud for a completed milestone.',
  ].join(' ');
};

export const POST = async (req: Request) => {
  if (!req.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    return json({ ok: false, error: 'JSON content type required.' }, 415);
  }

  const contentLength = Number(req.headers.get('content-length') || 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return json({ ok: false, error: 'Request body is too large.' }, 413);
  }

  const clientIp = req.headers.get('x-real-ip')
    || req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()
    || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || 'unknown';
  if (isRateLimited(clientIp)) {
    return json({ ok: false, error: 'Too many requests. Please try again shortly.' }, 429, {
      'Retry-After': '60',
    });
  }

  let payload: AIConversationRequest;
  try {
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_REQUEST_BYTES) {
      return json({ ok: false, error: 'Request body is too large.' }, 413);
    }
    payload = JSON.parse(rawBody) as AIConversationRequest;
  } catch {
    return json({ ok: false, error: 'Request body must be valid JSON.' }, 400);
  }

  if (!payload || typeof payload.userInput !== 'string' || !payload.userInput.trim()) {
    return json({ ok: false, error: 'userInput is required.' }, 400);
  }
  const userInput = clean(payload.userInput, MAX_INPUT_LENGTH);
  if (!userInput) return json({ ok: false, error: 'userInput is empty.' }, 400);

  const mode = ALLOWED_MODES.includes(payload.mode as (typeof ALLOWED_MODES)[number])
    ? payload.mode
    : 'Companion';
  const safePayload: AIConversationRequest = {
    companionId: clean(payload.companionId || 'default', 128),
    companionName: clean(payload.companionName || 'Astheria', 80),
    mode,
    language: clean(payload.language || 'en-US', 32),
    learningLanguage: clean(payload.learningLanguage || payload.language || 'en-US', 32),
    userInput,
    interactionType: payload.interactionType && ALLOWED_INTENTS.includes(payload.interactionType)
      ? payload.interactionType
      : undefined,
    currentTopic: payload.currentTopic ? clean(payload.currentTopic, 160) : undefined,
    currentGoal: payload.currentGoal ? clean(payload.currentGoal, 160) : undefined,
    messages: Array.isArray(payload.messages)
      ? payload.messages.slice(-10).filter((message) =>
          message && (message.role === 'user' || message.role === 'assistant') && typeof message.content === 'string'
        ).map((message) => ({
          id: clean(message.id || '', 80),
          role: message.role,
          content: clean(message.content, MAX_INPUT_LENGTH),
          timestamp: Number.isFinite(message.timestamp) ? message.timestamp : Date.now(),
          language: clean(message.language || payload.language || 'en-US', 32),
        }))
      : [],
  };

  const apiKey = process.env.OPENROUTER_API_KEY || process.env.AI_PROVIDER_API_KEY;
  if (!apiKey) return json({ ok: true, response: buildMockResponse(safePayload) });

  const messages = [
    { role: 'system', content: systemPrompt(safePayload) },
    ...safePayload.messages.map((message) => ({ role: message.role, content: message.content })),
    { role: 'user', content: safePayload.userInput },
  ];

  try {
    const providerResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + apiKey,
        'HTTP-Referer': process.env.OPENROUTER_SITE_URL || 'https://astheria-ai.vercel.app',
        'X-Title': process.env.OPENROUTER_APP_NAME || 'Astheria AI Tutor',
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || 'openrouter/free',
        messages,
        temperature: 0.65,
        max_tokens: 1000,
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!providerResponse.ok) {
      const detail = clean(await providerResponse.text(), 240);
      return json({ ok: false, error: 'AI provider request failed: ' + (detail || providerResponse.statusText) }, 502);
    }

    const result = await providerResponse.json() as {
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
    };
    const rawContent = result.choices?.[0]?.message?.content;
    const content = typeof rawContent === 'string'
      ? rawContent
      : Array.isArray(rawContent)
        ? rawContent.map((part) => part.text || '').join(' ')
        : '';
    if (!content.trim()) return json({ ok: false, error: 'AI provider returned an empty response.' }, 502);

    const objectText = content.match(/\{[\s\S]*\}/)?.[0] || content;
    let parsed: Partial<AIResponse> | null = null;
    try {
      parsed = JSON.parse(objectText) as Partial<AIResponse>;
    } catch {
      parsed = null;
    }

    const intent = safePayload.interactionType ?? inferIntent(safePayload.userInput);
    const rawIntent = parsed?.educationalIntent;
    const rawEmotion = parsed?.suggestedAvatarState;
    const responseBody: AIResponse = {
      text: clean(parsed?.text || content, MAX_OUTPUT_LENGTH),
      language: safePayload.language,
      educationalIntent: typeof rawIntent === 'string' && ALLOWED_INTENTS.includes(rawIntent as AITutorIntent)
        ? rawIntent as AITutorIntent
        : intent,
      suggestedAvatarState: typeof rawEmotion === 'string' && ALLOWED_EMOTIONS.has(rawEmotion as AIAvatarState)
        ? rawEmotion as AIAvatarState
        : inferEmotion(safePayload.userInput, mode, intent),
      suggestedAction: clean(parsed?.suggestedAction || 'Continue with a focused follow-up', 120),
      provider: 'openrouter',
      mock: false,
    };
    if (!responseBody.text) return json({ ok: false, error: 'AI provider response could not be parsed.' }, 502);
    return json({ ok: true, response: responseBody });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown provider error';
    return json({ ok: false, error: 'AI provider is temporarily unavailable: ' + clean(message, 180) }, 502);
  }
};

export const GET = async () => {
  const configured = Boolean(process.env.OPENROUTER_API_KEY || process.env.AI_PROVIDER_API_KEY);
  return json({ ok: true, provider: configured ? 'openrouter' : 'mock', configured });
};
