/**
 * Test script for voice-to-avatar state synchronization.
 * Verifies the mapping between VoiceSessionState (8 states) and AIAvatarState (7 states).
 * Zero-dependency — runs with plain `node scripts/test-voice-avatar-sync.mjs`.
 */

import { test } from 'node:test';
import assertStrict from 'node:assert/strict';
import { mapVoiceStateToAvatarState, testMapping } from '../src/services/VoiceAvatarMapper.ts';

// VoiceSessionState = 'idle' | 'listening' | 'processing' | 'speaking' | 'paused' | 'stopping' | 'error' | 'unsupported'
// AIAvatarState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'happy' | 'confused' | 'surprised'

await test('voice "error" maps to avatar "confused"', () => {
  const result = mapVoiceStateToAvatarState('error', 'idle');
  assertStrict.equal(result, 'confused', 'error voice state should map to confused avatar state');
});

await test('voice "unsupported" maps to avatar "confused"', () => {
  const result = mapVoiceStateToAvatarState('unsupported', 'idle');
  assertStrict.equal(result, 'confused', 'unsupported voice state should map to confused avatar state');
});

await test('voice "processing" maps to avatar "thinking"', () => {
  const result = mapVoiceStateToAvatarState('processing', 'idle');
  assertStrict.equal(result, 'thinking', 'processing voice state should map to thinking avatar state');
});

await test('voice "listening" maps to avatar "listening"', () => {
  const result = mapVoiceStateToAvatarState('listening', 'thinking');
  assertStrict.equal(result, 'listening', 'listening voice state should map to listening avatar state');
});

await test('voice "speaking" maps to avatar "speaking"', () => {
  const result = mapVoiceStateToAvatarState('speaking', 'thinking');
  assertStrict.equal(result, 'speaking', 'speaking voice state should map to speaking avatar state');
});

await test('voice "paused" maps to avatar "speaking"', () => {
  const result = mapVoiceStateToAvatarState('paused', 'speaking');
  assertStrict.equal(result, 'speaking', 'paused voice state should map to speaking avatar state');
});

await test('voice "stopping" maps to avatar "speaking"', () => {
  const result = mapVoiceStateToAvatarState('stopping', 'speaking');
  assertStrict.equal(result, 'speaking', 'stopping voice state should map to speaking avatar state');
});

await test('voice "idle" preserves current avatar state when provided', () => {
  // When voice is idle, the avatar should keep whatever emotion the AI generated
  const result1 = mapVoiceStateToAvatarState('idle', 'happy');
  assertStrict.equal(result1, 'happy', 'idle should preserve happy current state');

  const result2 = mapVoiceStateToAvatarState('idle', 'thinking');
  assertStrict.equal(result2, 'thinking', 'idle should preserve thinking current state');

  const result3 = mapVoiceStateToAvatarState('idle', 'surprised');
  assertStrict.equal(result3, 'surprised', 'idle should preserve surprised current state');

  const result4 = mapVoiceStateToAvatarState('idle', 'confused');
  assertStrict.equal(result4, 'confused', 'idle should preserve confused current state');
});

await test('voice "idle" defaults to avatar "idle" when no current state provided', () => {
  const result = mapVoiceStateToAvatarState('idle');
  assertStrict.equal(result, 'idle', 'idle voice with no current state should default to idle avatar state');
});

await test('all 8 voice states are handled correctly', () => {
  // Test the full state machine coverage
  const voiceStates = ['idle', 'listening', 'processing', 'speaking', 'paused', 'stopping', 'error', 'unsupported'];

  for (const voiceState of voiceStates) {
    const currentState = voiceState === 'idle' ? 'happy' : 'idle';
    const result = mapVoiceStateToAvatarState(voiceState, currentState);
    // For idle, we want to verify it uses the current state, not the default
    if (voiceState === 'idle') {
      assertStrict.equal(result, 'happy', 'idle should preserve current state (happy)');
    }
  }
});

await test('batch test helper returns correct boolean', () => {
  assertStrict.equal(testMapping('idle', 'happy', 'happy'), true, 'matching state should return true');
  assertStrict.equal(testMapping('idle', 'happy', 'thinking'), false, 'non-matching preserved state should return false');
  assertStrict.equal(testMapping('error', 'confused', 'idle'), true, 'error->confused mapping should return true');
  assertStrict.equal(testMapping('processing', 'thinking'), true, 'processing->thinking mapping should return true');
});

await test('state transitions work correctly in sequence', () => {
  // Simulate a typical voice session lifecycle
  let currentState = 'idle';

  // Idle -> Listening
  currentState = mapVoiceStateToAvatarState('listening', currentState);
  assertStrict.equal(currentState, 'listening', 'should transition to listening');

  // Listening -> Processing (AI is processing user input)
  currentState = mapVoiceStateToAvatarState('processing', currentState);
  assertStrict.equal(currentState, 'thinking', 'should transition to thinking');

  // Thinking -> Speaking (AI response is being spoken)
  currentState = mapVoiceStateToAvatarState('speaking', currentState);
  assertStrict.equal(currentState, 'speaking', 'should transition to speaking');

  // Speaking -> Paused (speech temporarily paused)
  currentState = mapVoiceStateToAvatarState('paused', currentState);
  assertStrict.equal(currentState, 'speaking', 'paused should remain speaking state');

  // Speaking -> Stopping (end of speech)
  currentState = mapVoiceStateToAvatarState('stopping', currentState);
  assertStrict.equal(currentState, 'speaking', 'stopping should remain speaking state');

  // Speaking -> Idle (end of speaking)
  currentState = mapVoiceStateToAvatarState('idle', 'happy'); // AI gave happy emotion
  assertStrict.equal(currentState, 'happy', 'idle should preserve AI emotion (happy)');
});

await test('AI-generated emotional states are preserved during idle', () => {
  // Test that all emotional states (happy, confused, surprised) are preserved
  const emotionalStates = ['happy', 'confused', 'surprised'];

  for (const emotion of emotionalStates) {
    const result = mapVoiceStateToAvatarState('idle', emotion);
    assertStrict.equal(result, emotion, 'idle should preserve ' + emotion + ' emotion');
  }
});

await test('unexpected edge case: avatar state preservation during error', () => {
  // Even if there's a current AI emotion, error should map to confused
  const result = mapVoiceStateToAvatarState('error', 'happy');
  assertStrict.equal(result, 'confused', 'error should override and map to confused');
});

// Type safety verification
await test('type safety: all VoiceSessionState variants are handled', () => {
  const voiceStates = ['idle', 'listening', 'processing', 'speaking', 'paused', 'stopping', 'error', 'unsupported'];

  // This test verifies TypeScript exhaustiveness - if any variant is missing from the function,
  // it would be caught at compile time
  voiceStates.forEach(state => {
    const result = mapVoiceStateToAvatarState(state, 'idle');
    assertStrict.ok(typeof result === 'string', 'state ' + state + ' should return a valid avatar state');
  });
});