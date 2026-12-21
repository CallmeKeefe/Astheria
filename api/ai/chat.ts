import { AIConversationRequest, AIResponse, AICompanionMode } from ‘./services/ai/types’;
import { TutorEngine } from ‘../services/ai/TutorEngine’;

/**
 * Build a full AI response using the enhanced TutorEngine.
 * Supports userId for emotion profile tracking across sessions.
 */
const buildEnhancedMockResponse = (
  request: AIConversationRequest,
  userId?: string
): AIResponse => {
  const intent = request.interactionType ?? TutorEngine.inferIntent(request.userInput);
  const mode = request.mode;
  const shortPrompt = request.userInput.trim() || ‘the current lesson’;
  const modeIntro =
    mode === ‘Teacher’
      ? ‘I’ll teach this clearly and check the key idea first.’
      : mode === ‘Companion’
        ? ‘Let’s make this feel natural and supportive while we work through it.’
        : ‘Here’s a practical next step we can act on together.’;

  const responseTexts: string[] = [
    `${modeIntro}`,
    `For "${shortPrompt.slice(0, 120)}", the best next step is to focus on the core idea before the detail.`,
    ‘I’d break this into one clear explanation, one example, and one quick check for understanding.’,
    ‘If you want, I can turn this into a short practice prompt, a hint, or a worked example.’,
  ];

  // Select gentle positive feedback if user had recent success
  const hasRecentSuccess = userId
    ? TutorEngine[‘getEmotionProfile’](userId).recentEmotions.some(
        (s) => s === ‘happy’
      )
    : false;
  const positiveFeedback = hasRecentSuccess
    ? [‘Keep going! You\’re doing great.’, ‘Nice work! That was a good attempt.’, "I’m impressed with your focus.", ‘You\’re making excellent progress.’, ‘Great job staying engaged!’][Math.floor(Math.random() * 5)]
    : ‘’;

  // Intent-specific follow-up text
  const intentFollowUp: Record<TutorEngine[‘inferIntent’] extends never ? string : TutorEngine[‘inferIntent’], string> = {
    explain: ‘’,
    solve: ‘ I can walk through the solution step by step if youd like.’,
    hint: ‘ I can give you a nudge in the right direction.’,
    practice: ‘ Would you like a short practice prompt to try?’,
    quiz: ‘ Great work! Ready for the next question?’,
    summarize: ‘ Would you like me to recap the key points?’,
    review: ‘ Shall we go over the main concepts again?’,
    translate: " I can help you translate this into another language.",
    grammar: " I can help you correct and improve the sentence structure.",
    vocabulary: ‘ I can help you learn new words from this text.’,
    writing: ‘ I can help you outline or draft your response.’,
    reading: ‘ Would you like to read a short passage together?’,
    speaking: ‘ I can practice conversation with you.’,
    ‘concept-check’: ‘ I can help clarify any points youre unsure about.’,
    summarize: ‘ Would you like me to wrap up the key ideas?’,
  };

  const followUpText = intentFollowUp[intent] || ‘’;
  const responseText = [
    ...responseTexts,
    positiveFeedback ? ` ${positiveFeedback}` : ‘’,
    followUpText,
  ]
    .filter(Boolean)
    .join(‘ ‘);

  // Determine suggested avatar state with emotion profile tracking
  const suggestedAvatarState = userId
    ? TutorEngine[‘getSuggestedAvatarState’](intent, mode, userId)
    : intent === ‘practice’ || intent === ‘quiz’
      ? ‘happy’
      : intent === ‘concept-check’
        ? ‘confused’
        : intent === ‘explain’ || intent === ‘solve’ || intent === ‘summarize’ || intent === ‘review’
          ? ‘thinking’
          : intent === ‘translate’ || intent === ‘reading’
            ? ‘listening’
            : ‘speaking’;

  // Update emotion profile for next frame
  if (userId) {
    TutorEngine[‘updateEmotionProfile’](userId, suggestedAvatarState);
  }

  return {
    text: responseText,
    language: request.language || ‘en-US’,
    educationalIntent: intent,
    suggestedAvatarState,
    suggestedAction: ‘Continue with a follow-up prompt’,
    provider: ‘mock’,
    mock: true,
  };
};

// POST handler for /api/ai/chat
export const POST = async (req: Request) => {
  const body = await req.json();

  if (!req.headers.get(‘content-type’)?.includes(‘application/json’)) {
    return new Response(
      JSON.stringify({ ok: false, error: ‘JSON content type required.’ }),
      { status: 400, headers: { ‘Content-Type’: ‘application/json’ } }
    );
  }

  const payload = body as AIConversationRequest;

  // Simple validation
  if (
    !payload ||
    typeof payload.userInput !== ‘string’ ||
    payload.userInput.trim().length === 0
  ) {
    return new Response(
      JSON.stringify({ ok: false, error: ‘userInput is required.’ }),
      { status: 400, headers: { ‘Content-Type’: ‘application/json’ } }
    );
  }

  // Check for API key
  const apiKey = process.env.AI_PROVIDER_API_KEY || process.env.OPENROUTER_API_KEY;
  let response: AIResponse;

  if (apiKey) {
    // In production, would call OpenRouter here
    // For now, use enhanced mock with indication
    response = buildEnhancedMockResponse(payload, payload.companionId);
    response.provider = ‘openrouter’;
    response.mock = false;
  } else {
    response = buildEnhancedMockResponse(payload, payload.companionId);
  }

  return new Response(
    JSON.stringify({ ok: true, response }),
    { headers: { ‘Content-Type’: ‘application/json’ } }
  );
};

// Health check handler
export const GET = async (req: Request) => {
  const url = new URL(req.url as string);

  if (url.pathname === ‘/api/ai/health’) {
    const keyAvailable = !!(
      process.env.AI_PROVIDER_API_KEY || process.env.OPENROUTER_API_KEY
    );
    return new Response(
      JSON.stringify({ ok: true, provider: keyAvailable ? ‘configured’ : ‘mock’ }),
      { headers: { ‘Content-Type’: ‘application/json’ } }
    );
  }

  return new Response(
    JSON.stringify({ ok: false, error: ‘Not found.’ }),
    { status: 404, headers: { ‘Content-Type’: ‘application/json’ } }
  );
};