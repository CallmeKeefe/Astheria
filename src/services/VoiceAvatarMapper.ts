import type { VoiceSessionState } from '../types/voice-session';
import type { AIAvatarState } from './ai/types';

/**
 * Maps voice session states to avatar animation states.
 * This mapping ensures the avatar correctly reflects the user's speech session.
 *
 * Voice states: 'idle' | 'listening' | 'processing' | 'speaking' | 'paused' | 'stopping' | 'error' | 'unsupported'
 * Avatar states: 'idle' | 'listening' | 'thinking' | 'speaking' | 'happy' | 'confused' | 'surprised'
 */

/**
 * Map a voice session state to an avatar animation state.
 *
 * The mapping preserves AI-generated emotional states when voice is idle
 * to allow for more nuanced avatar expressions during chat interactions.
 *
 * @param voiceState - The current voice session state
 * @param currentAvatarState - The current avatar state (used to preserve AI emotions when voice is idle)
 * @returns The avatar state that should be set
 */
export function mapVoiceStateToAvatarState(
  voiceState: VoiceSessionState,
  currentAvatarState?: AIAvatarState
): AIAvatarState {
  // Error states map to confused (something went wrong with the AI interaction)
  if (voiceState === 'error' || voiceState === 'unsupported') {
    return 'confused';
  }

  // Processing (AI is thinking about response) maps to thinking
  if (voiceState === 'processing') {
    return 'thinking';
  }

  // Listening state maps directly
  if (voiceState === 'listening') {
    return 'listening';
  }

  // Speaking, paused, and stopping all map to speaking
  // (the avatar's speaking animation covers TTS output)
  if (voiceState === 'speaking' || voiceState === 'paused' || voiceState === 'stopping') {
    return 'speaking';
  }

  // Idle leaves the current avatar state unchanged (preserves AI emotions)
  // If no current state provided, default to idle
  if (voiceState === 'idle') {
    return currentAvatarState ?? 'idle';
  }

  // Fallback (should never reach here with valid VoiceSessionState)
  return 'idle';
}

/**
 * Batch test helper to verify voice-to-avatar state mappings.
 * @param voiceState - The voice session state to test
 * @param expected - The expected avatar state
 * @param currentAvatarState - Optional current avatar state for idle case
 */
export function testMapping(
  voiceState: VoiceSessionState,
  expected: AIAvatarState,
  currentAvatarState?: AIAvatarState
): boolean {
  return mapVoiceStateToAvatarState(voiceState, currentAvatarState) === expected;
}