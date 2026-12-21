import type { AIAvatarState, AICompanionMode, AIConversationRequest, AIResponse, AITutorIntent } from './types';

/**
 * Emotion profile tracks persistent mood and recent emotional state
 * for smooth transitions between avatar expressions.
 */
interface EmotionProfile {
  /** Current persistent mood (updated slowly) */
  currentMood: AIAvatarState;
  /** Recent emotions for context-sensitive transitions */
  recentEmotions: AIAvatarState[];
  /** How long current mood has persisted */
  moodDuration: number;
  /** Maximum duration before mood shifts naturally */
  maxMoodDuration: number;
}

/**
 * Gentle positive feedback states that encourage the learner
 */
const GENTLE_POSITIVE_FEEDBACK = [
  'Keep going! You\'re doing great.',
  'Nice work! That was a good attempt.',
  'I'm impressed with your focus.',
  'You\'re making excellent progress.',
  'Great job staying engaged!',
];

export class TutorEngine {
  /** Emotion profile for persistent mood tracking */
  private static emotionProfiles: Map<string, EmotionProfile> = new Map();

  public static resolveModeTone(mode: AICompanionMode): string {
    switch (mode) {
      case 'Teacher':
        return 'clear and structured';
      case 'Companion':
        return 'warm and conversational';
      case 'Coach':
        return 'motivating and action-oriented';
      default:
        return 'supportive';
    }
  }

  /** Get or create an emotion profile for this user/session */
  private static getEmotionProfile(userId: string): EmotionProfile {
    if (!this.emotionProfiles.has(userId)) {
      this.emotionProfiles.set(userId, {
        currentMood: 'idle',
        recentEmotions: [],
        moodDuration: 0,
        maxMoodDuration: 15,
      });
    }
    return this.emotionProfiles.get(userId)!;
  }

  /**
   * Update the emotion profile based on a new avatar state.
   * Persistent mood changes slowly; recent emotions are ephemeral.
   */
  private static updateEmotionProfile(
    userId: string,
    newState: AIAvatarState
  ): void {
    const profile = this.getEmotionProfile(userId);
    profile.moodDuration++;

    // Add new emotion to recent list
    profile.recentEmotions.push(newState);
    if (profile.recentEmotions.length > 5) {
      profile.recentEmotions = profile.recentEmotions.slice(-5);
    }

    // Update persistent mood every few frames
    if (profile.moodDuration >= profile.maxMoodDuration) {
      // Determine new mood based on recent emotions
      const emotionCounts: Record<AIAvatarState, number> = {
        happy: 0,
        thinking: 0,
        listening: 0,
        speaking: 0,
        confused: 0,
        surprised: 0,
        idle: 0,
      };

      for (const state of profile.recentEmotions) {
        if (emotionCounts[state] !== undefined) {
          emotionCounts[state]++;
        }
      }

      // Pick the most common recent emotion as the new persistent mood
      let mostCommon: AIAvatarState = 'idle';
      let mostCommonCount = 0;
      for (const [state, count] of Object.entries(emotionCounts)) {
        if (count > mostCommonCount) {
          mostCommonCount = count;
          mostCommon = state as AIAvatarState;
        }
      }

      profile.currentMood = mostCommon;
      profile.moodDuration = 0;
      profile.maxMoodDuration = 10 + Math.random() * 10; // Randomize next shift
    }
  }

  public static inferIntent(userInput: string): AITutorIntent {
    const input = userInput.toLowerCase();

    if (/explain|what is|why does|how does|describe/.test(input)) return 'explain';
    if (/solve|calculate|answer|equation|problem/.test(input)) return 'solve';
    if (/hint|clue|nudge|start with/.test(input)) return 'hint';
    if (/practice|quiz|test me|exercise|drill/.test(input)) return 'practice';
    if (/summarize|summary|wrap up/.test(input)) return 'summarize';
    if (/review|recap|go over/.test(input)) return 'review';
    if (/translate|translation|in .*language|meaning of/.test(input)) return 'translate';
    if (/grammar|sentence|verb|tense|correct/.test(input)) return 'grammar';
    if (/vocabulary|word|phrase|meaning/.test(input)) return 'vocabulary';
    if (/write|essay|paragraph|draft/.test(input)) return 'writing';
    if (/read|passage|reading/.test(input)) return 'reading';
    if (/speak|pronounce|conversation|talk/.test(input)) return 'speaking';
    if (/check|understand|concept/.test(input)) return 'concept-check';
    return 'explain';
  }

  /**
   * Determine the suggested avatar state based on intent,
   * emotion profile, and gentle positive feedback context.
   * Emotions are context-sensitive with persistent mood tracking.
   */
  private static getSuggestedAvatarState(
    intent: AITutorIntent,
    mode: AICompanionMode,
    userId: string
  ): AIAvatarState {
    const profile = this.getEmotionProfile(userId);
    const modeTone = this.resolveModeTone(mode);

    // Base state from intent (primary factor)
    let baseState: AIAvatarState;
    if (intent === 'practice' || intent === 'quiz') baseState = 'happy';
    else if (intent === 'concept-check') baseState = 'confused';
    else if (intent === 'explain' || intent === 'solve' || intent === 'summarize' || intent === 'review') baseState = 'thinking';
    else if (intent === 'translate' || intent === 'reading') baseState = 'listening';
    else if (intent === 'speaking') baseState = 'speaking';
    else baseState = 'thinking';

    // Apply mode-based smoothing
    const modeInfluence = {
      Teacher: (state: AIAvatarState) => state, // Teacher stays neutral/thinking
      Companion: (state: AIAvatarState) => {
        // Companion is warmer - shift toward happy/listening
        if (state === 'thinking') return 'listening';
        if (state === 'confused') return 'thinking';
        return state;
      },
      Coach: (state: AIAvatarState) => {
        // Coach is motivating - favor happy or thinking
        if (state === 'thinking' || state === 'confused') return 'happy';
        return state;
      },
    }[mode] || ((state: AIAvatarState) => state);

    let influencedState = modeInfluence(baseState);

    // Apply persistent mood smoothing - mood changes slowly over time
    const recentEmotionCounts: Record<AIAvatarState, number> = {
      happy: 0,
      thinking: 0,
      listening: 0,
      speaking: 0,
      confused: 0,
      surprised: 0,
      idle: 0,
    };

    for (const state of profile.recentEmotions) {
      if (recentEmotionCounts[state] !== undefined) {
        recentEmotionCounts[state]++;
      }
    }

    // If mood has persisted, use it to blend
    if (profile.moodDuration > 0 && profile.currentMood !== 'idle') {
      // Gently blend: if current mood differs from base, pull toward current mood
      const moodWeight = Math.min(0.3, profile.moodDuration / profile.maxMoodDuration);
      const moodStates: AIAvatarState[] = ['happy', 'thinking', 'listening', 'speaking', 'confused', 'surprised', 'idle'];
      const currentMoodIndex = moodStates.indexOf(profile.currentMood);
      const baseIndex = moodStates.indexOf(influencedState);

      if (currentMoodIndex >= 0 && baseIndex >= 0) {
        // Move one step toward current mood
        const direction = currentMoodIndex - baseIndex;
        const newIndex = baseIndex + Math.sign(direction) * Math.floor(moodWeight * 2);
        const clampedIndex = Math.max(0, Math.min(moodStates.length - 1, newIndex));
        influencedState = moodStates[clampedIndex];
      }
    }

    // Apply gentle positive feedback after successes
    if (profile.recentEmotions.some((s) => s === 'happy') && Math.random() < 0.1) {
      // Small chance to add encouraging context
      influencedState = 'happy';
    }

    return influencedState;
  }

  public static buildMockResponse(request: AIConversationRequest, userId?: string): AIResponse {
    const mode = request.mode;
    const intent = request.interactionType ?? this.inferIntent(request.userInput);
    const shortPrompt = request.userInput.trim() || 'the current lesson';
    const modeIntro =
      mode === 'Teacher'
        ? 'I’ll teach this clearly and check the key idea first.'
        : mode === 'Companion'
          ? 'Let’s make this feel natural and supportive while we work through it.'
          : 'Here’s a practical next step we can act on together.';

    const responseTexts: string[] = [
      `${modeIntro}`,
      `For “${shortPrompt.slice(0, 120)}”, the best next step is to focus on the core idea before the detail.`,
      'I’d break this into one clear explanation, one example, and one quick check for understanding.',
      'If you want, I can turn this into a short practice prompt, a hint, or a worked example.',
    ];

    // Select a gentle positive feedback if the user just had a success
    const hasRecentSuccess = userId
      ? TutorEngine.getEmotionProfile(userId).recentEmotions.some(
          (s) => s === 'happy'
        )
      : false;
    const positiveFeedback = hasRecentSuccess
      ? GENTLE_POSITIVE_FEEDBACK[Math.floor(Math.random() * GENTLE_POSITIVE_FEEDBACK.length)]
      : '';

    // Intent-specific follow-up text
    const intentFollowUp: Record<AITutorIntent, string> = {
      explain: '',
      solve: ' I can walk through the solution step by step if youd like.',
      hint: ' I can give you a nudge in the right direction.',
      practice: ' Would you like a short practice prompt to try?',
      quiz: ' Great work! Ready for the next question?',
      summarize: ' Would you like me to recap the key points?',
      review: ' Shall we go over the main concepts again?',
      translate: " I can help you translate this into another language.",
      grammar: " I can help you correct and improve the sentence structure.",
      vocabulary: ' I can help you learn new words from this text.',
      writing: ' I can help you outline or draft your response.',
      reading: ' Would you like to read a short passage together?',
      speaking: ' I can practice conversation with you.',
      concept-check: ' I can help clarify any points youre unsure about.',
      summarize: ' Would you like me to wrap up the key ideas?',
    };

    const followUpText = intentFollowUp[intent] || '';
    const responseText = [
      ...responseTexts,
      positiveFeedback ? ` ${positiveFeedback}` : '',
      followUpText,
    ]
      .filter(Boolean)
      .join(' ');

    // Determine suggested avatar state with emotion profile tracking
    const suggestedAvatarState = userId
      ? this.getSuggestedAvatarState(intent, mode, userId)
      : intent === 'practice' || intent === 'quiz'
        ? 'happy'
        : intent === 'concept-check'
          ? 'confused'
          : intent === 'explain' || intent === 'solve' || intent === 'summarize' || intent === 'review'
            ? 'thinking'
            : intent === 'translate' || intent === 'reading'
              ? 'listening'
              : 'speaking';

    // Update emotion profile for next frame
    if (userId) {
      this.updateEmotionProfile(userId, suggestedAvatarState);
    }

    return {
      text: responseText,
      language: request.language || 'en-US',
      educationalIntent: intent,
      suggestedAvatarState,
      suggestedAction: 'Continue with a follow-up prompt',
      provider: 'mock',
      mock: true,
    };
  }
}
