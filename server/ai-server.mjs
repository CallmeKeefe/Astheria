import http from 'node:http';

const PORT = Number(process.env.AI_SERVER_PORT || 3001);
const MAX_INPUT_LENGTH = Number(process.env.AI_MAX_INPUT_LENGTH || 2000);
const MAX_OUTPUT_LENGTH = Number(process.env.AI_MAX_OUTPUT_LENGTH || 1200);
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'openrouter/free';
const OPENROUTER_SITE_URL = process.env.OPENROUTER_SITE_URL || 'http://localhost:5173';
const OPENROUTER_APP_NAME = process.env.OPENROUTER_APP_NAME || 'Astheria AI Companion';
const AI_PROVIDER_API_KEY = process.env.AI_PROVIDER_API_KEY || process.env.OPENROUTER_API_KEY;

const validateRequest = (payload) => {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Request body must be an object.');
  }

  if (typeof payload.userInput !== 'string' || payload.userInput.trim().length === 0) {
    throw new Error('userInput is required.');
  }

  if (payload.userInput.length > MAX_INPUT_LENGTH) {
    throw new Error('userInput exceeds the maximum supported length.');
  }

  if (payload.messages && (!Array.isArray(payload.messages) || payload.messages.length > 12)) {
    throw new Error('messages must be an array with up to 12 entries.');
  }

  if (payload.language && typeof payload.language !== 'string') {
    throw new Error('language must be a string.');
  }

  if (payload.mode && !['Teacher', 'Companion', 'Coach'].includes(payload.mode)) {
    throw new Error('mode is invalid.');
  }
};

const sanitizeText = (value, maxLength) => {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
};

const inferIntent = (input) => {
  const source = input.toLowerCase();

  if (/explain|what is|why does|how does|describe/.test(source)) return 'explain';
  if (/solve|calculate|answer|equation|problem/.test(source)) return 'solve';
  if (/hint|clue|nudge/.test(source)) return 'hint';
  if (/practice|quiz|exercise|drill/.test(source)) return 'practice';
  if (/summarize|summary|wrap up/.test(source)) return 'summarize';
  if (/review|recap|go over/.test(source)) return 'review';
  if (/translate|translation/.test(source)) return 'translate';
  if (/grammar|sentence|verb|tense|correct/.test(source)) return 'grammar';
  if (/vocabulary|word|phrase|meaning/.test(source)) return 'vocabulary';
  if (/write|essay|paragraph|draft/.test(source)) return 'writing';
  if (/read|passage|reading/.test(source)) return 'reading';
  if (/speak|pronounce|conversation|talk/.test(source)) return 'speaking';
  if (/check|understand|concept/.test(source)) return 'concept-check';
  return 'explain';
};

const chooseAvatarState = (intent, mode) => {
  if (intent === 'practice' || intent === 'quiz') return 'happy';
  if (intent === 'concept-check') return 'confused';
  if (mode === 'Coach') return 'speaking';
  return 'speaking';
};

const buildMockResponse = (payload) => {
  const intent = payload.interactionType || inferIntent(payload.userInput);
  const mode = payload.mode || 'Companion';
  const prompt = sanitizeText(payload.userInput, 160);
  const modeLine =
    mode === 'Teacher'
      ? 'I’ll keep this structured and clear.'
      : mode === 'Coach'
        ? 'Here’s a practical next step we can act on.'
        : 'Let’s keep this conversational and encouraging.';

  const text = [
    `${modeLine}`,
    `For “${prompt}”, the key is to focus on the underlying idea before diving into details.`,
    'A useful response structure is: explain the concept, give one example, and then check understanding with a quick prompt.',
    'If you want, I can simplify this, give a hint, or turn it into a short practice exercise.',
  ].join(' ');

  return {
    text: sanitizeText(text, MAX_OUTPUT_LENGTH),
    language: payload.language || 'en-US',
    educationalIntent: intent,
    suggestedAvatarState: chooseAvatarState(intent, mode),
    suggestedAction: 'Continue with a follow-up prompt',
    provider: 'mock',
    mock: true,
  };
};

const MAX_REQUEST_BYTES = 64 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
const requestsByIp = new Map();

const generateSystemPrompt = (mode) => {
  const persona = mode === 'Teacher'
    ? 'You are a patient, precise teacher. Explain concepts clearly and check understanding.'
    : mode === 'Coach'
      ? 'You are a constructive study coach. Give practical next steps without empty praise.'
      : 'You are a warm, curious learning companion. Stay respectful and focused on learning.';
  return [
    persona,
    'Answer the learner’s actual question in age-appropriate language.',
    'For a hint request, do not reveal the complete solution.',
    'Do not claim feelings or a personal relationship.',
    'Keep the response concise and return plain text.',
  ].join(' ');
};

const isRateLimited = (ip, now = Date.now()) => {
  const current = requestsByIp.get(ip);
  if (!current || current.resetAt <= now) {
    requestsByIp.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > RATE_LIMIT_MAX;
};

const handleOpenRouterProvider = async (payload) => {
  if (!AI_PROVIDER_API_KEY) throw new Error('OpenRouter API key not configured.');

  const messages = [
    { role: 'system', content: generateSystemPrompt(payload.mode || 'Companion') },
    ...(payload.messages || []).slice(-10).map((message) => ({
      role: message.role,
      content: sanitizeText(message.content, MAX_INPUT_LENGTH),
    })),
    { role: 'user', content: sanitizeText(payload.userInput, MAX_INPUT_LENGTH) },
  ];

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${AI_PROVIDER_API_KEY}`,
      'HTTP-Referer': OPENROUTER_SITE_URL,
      'X-Title': OPENROUTER_APP_NAME,
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      messages,
      temperature: 0.65,
      max_tokens: 900,
    }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    const detail = sanitizeText(await response.text(), 200);
    throw new Error(`AI provider request failed (${response.status}): ${detail || response.statusText}`);
  }

  const result = await response.json();
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('AI provider returned no usable content.');
  }

  const intent = payload.interactionType || inferIntent(payload.userInput);
  return {
    text: sanitizeText(content, MAX_OUTPUT_LENGTH),
    language: payload.language || 'en-US',
    educationalIntent: intent,
    suggestedAvatarState: chooseAvatarState(intent, payload.mode || 'Companion'),
    suggestedAction: 'Continue with a focused follow-up prompt',
    provider: 'openrouter',
    mock: false,
  };
};

const json = (res, status, body, extraHeaders = {}) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
};

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');

  if (req.method === 'GET' && requestUrl.pathname === '/api/ai/health') {
    json(res, 200, { ok: true, provider: AI_PROVIDER_API_KEY ? 'configured' : 'mock' });
    return;
  }

  if (req.method !== 'POST' || requestUrl.pathname !== '/api/ai/chat') {
    json(res, 404, { ok: false, error: 'Not found.' });
    return;
  }

  if (!req.headers['content-type']?.toLowerCase().includes('application/json')) {
    json(res, 415, { ok: false, error: 'JSON content type required.' });
    return;
  }

  const declaredLength = Number(req.headers['content-length'] || 0);
  if (declaredLength > MAX_REQUEST_BYTES) {
    json(res, 413, { ok: false, error: 'Request body is too large.' });
    return;
  }

  const ip = req.socket.remoteAddress || 'unknown';
  if (isRateLimited(ip)) {
    json(res, 429, { ok: false, error: 'Too many requests. Please try again shortly.' }, {
      'Retry-After': '60',
    });
    return;
  }

  try {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk.toString();
      if (Buffer.byteLength(raw, 'utf8') > MAX_REQUEST_BYTES) {
        json(res, 413, { ok: false, error: 'Request body is too large.' });
        return;
      }
    }

    let payload;
    try {
      payload = raw ? JSON.parse(raw) : {};
    } catch {
      json(res, 400, { ok: false, error: 'Request body must be valid JSON.' });
      return;
    }

    validateRequest(payload);
    const safeMessages = Array.isArray(payload.messages)
      ? payload.messages.slice(-10).map((message) => {
          if (!message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string') {
            throw new Error('messages must contain only user/assistant text entries.');
          }
          return {
            role: message.role,
            content: sanitizeText(message.content, MAX_INPUT_LENGTH),
          };
        })
      : [];

    const safePayload = {
      ...payload,
      userInput: sanitizeText(payload.userInput, MAX_INPUT_LENGTH),
      messages: safeMessages,
    };

    let response;
    if (AI_PROVIDER_API_KEY) {
      try {
        response = await handleOpenRouterProvider(safePayload);
      } catch (error) {
        console.warn('[ai-server] Provider request failed; using the mock tutor response.');
        response = buildMockResponse(safePayload);
      }
    } else {
      response = buildMockResponse(safePayload);
    }

    json(res, 200, { ok: true, response });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to process AI request.';
    json(res, 400, { ok: false, error: sanitizeText(message, 180) });
  }
});

const HOST = process.env.AI_SERVER_HOST || '127.0.0.1';
server.listen(PORT, HOST, () => {
  console.log(`[ai-server] running on http://${HOST}:${PORT}`);
  console.log('[ai-server] mode:', AI_PROVIDER_API_KEY ? 'configured provider' : 'mock provider');
});
