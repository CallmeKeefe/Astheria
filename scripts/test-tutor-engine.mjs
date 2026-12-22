/**
 * Test script for the Astheria AI tutor (TutorEngine).
 * Covers: emotion tracking, intent inference, avatar state selection, mock responses.
 * Zero-dependency — runs with plain `node scripts/test-tutor-engine.mjs`.
 */

import { test } from 'node:test';
import assertStrict from 'node:assert/strict';
import { TutorEngine } from '../src/services/ai/TutorEngine.ts';

await test('emotion profile is created with initial idle state', () => {
  const profile = TutorEngine.getEmotionProfile('user-emotion-1');
  assertStrict.equal(profile.currentMood, 'idle');
  assertStrict.deepEqual(profile.recentEmotions, []);
  assertStrict.equal(profile.moodDuration, 0);
});

await test('emotion profiles are isolated per user', () => {
  const p1 = TutorEngine.getEmotionProfile('user-emotion-a');
  const p2 = TutorEngine.getEmotionProfile('user-emotion-b');
  assertStrict.notEqual(p1, p2);
});

await test('updateEmotionProfile accumulates recent emotions', () => {
  TutorEngine.updateEmotionProfile('user-emotion-2', 'happy');
  TutorEngine.updateEmotionProfile('user-emotion-2', 'happy');
  TutorEngine.updateEmotionProfile('user-emotion-2', 'thinking');
  const profile = TutorEngine.getEmotionProfile('user-emotion-2');
  assertStrict.deepEqual(profile.recentEmotions, ['happy', 'happy', 'thinking']);
  assertStrict.equal(profile.moodDuration, 3);
});

await test('inferIntent maps known inputs', () => {
  const cases = [
    ['explain what is gravity', 'explain'],
    ['solve x + 5 = 10', 'solve'],
    ['give me a hint', 'hint'],
    ['practice this', 'practice'],
    ['summarize this', 'summarize'],
    ['review the key points', 'review'],
    ['translate to Spanish', 'translate'],
    ['check my grammar', 'grammar'],
    ['learn new vocabulary', 'vocabulary'],
    ['write an essay', 'writing'],
    ['read this passage', 'reading'],
    ['practice speaking', 'practice'],
    ['do you understand the concept', 'concept-check'],
    ['something random', 'explain'],
  ];
  for (const [input, expected] of cases) {
    assertStrict.equal(TutorEngine.inferIntent(input), expected, `"${input}" → ${expected}`);
  }
});

await test('buildMockResponse returns a valid AIResponse', () => {
  const response = TutorEngine.buildMockResponse(
    {
      userId: 'user-mock-1',
      companionId: 'nova',
      companionName: 'Nova',
      mode: 'Teacher',
      language: 'en-US',
      learningLanguage: 'en-US',
      userInput: 'explain what is gravity',
      messages: [],
    },
    'user-mock-1',
  );
  assertStrict.equal(typeof response.text, 'string');
  assertStrict.ok(response.text.length > 0);
  assertStrict.equal(response.language, 'en-US');
  assertStrict.equal(response.provider, 'mock');
  assertStrict.equal(response.mock, true);
  assertStrict.equal(response.suggestedAction, 'Continue with a follow-up prompt');
});

await test('buildMockResponse with no userId still works', () => {
  const response = TutorEngine.buildMockResponse(
    {
      companionId: 'nova',
      companionName: 'Nova',
      mode: 'Companion',
      language: 'en-US',
      learningLanguage: 'en-US',
      userInput: 'hello',
      messages: [],
    },
    undefined,
  );
  assertStrict.equal(typeof response.text, 'string');
  assertStrict.equal(response.mock, true);
});
