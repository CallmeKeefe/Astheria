/**
 * Test script for the AI API endpoints.
 * Tests: buildFallbackResponse logic (same as chat.ts), mock response behavior.
 * Zero-dependency — runs with plain `node scripts/test-ai-api.mjs`.
 */

import { test } from 'node:test';
import assertStrict from 'node:assert/strict';
import { TutorEngine } from '../src/services/ai/TutorEngine.ts';

// Simulate buildFallbackResponse logic (same as chat.ts - uses TutorEngine.buildMockResponse)
const buildFallbackResponse = (payload) =>
  TutorEngine.buildMockResponse(payload, payload.userId);

const basePayload = {
  userId: 'user-api-1',
  companionId: 'nova',
  companionName: 'Nova',
  mode: 'Teacher',
  language: 'en-US',
  learningLanguage: 'en-US',
  userInput: 'explain what is gravity',
  messages: [],
};

await test('buildFallbackResponse returns a valid AIResponse', () => {
  const response = buildFallbackResponse(basePayload);
  assertStrict.equal(typeof response.text, 'string');
  assertStrict.ok(response.text.length > 0);
  assertStrict.equal(response.language, 'en-US');
  assertStrict.equal(response.provider, 'mock');
  assertStrict.equal(response.mock, true);
  assertStrict.equal(response.suggestedAction, 'Continue with a follow-up prompt');
});

await test('buildFallbackResponse includes userId-driven avatar state', () => {
  const response = buildFallbackResponse({
    ...basePayload,
    userInput: 'practice this',
    userId: 'user-api-2',
  });
  assertStrict.equal(response.suggestedAvatarState, 'happy');
});

await test('buildFallbackResponse with Coach mode returns happy state', () => {
  TutorEngine.updateEmotionProfile('user-coach-test', 'happy');
  const response = buildFallbackResponse({
    ...basePayload,
    userId: 'user-coach-test',
    userInput: 'solve this',
    mode: 'Coach',
  });
  assertStrict.equal(response.suggestedAvatarState, 'happy');
});

await test('buildFallbackResponse with Companion mode returns listening', () => {
  const response = buildFallbackResponse({
    ...basePayload,
    userId: 'user-companion-test',
    userInput: 'translate this',
    mode: 'Companion',
  });
  assertStrict.equal(response.suggestedAvatarState, 'listening');
});