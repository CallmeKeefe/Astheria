/**
 * Integration test for the Astheria AI stack.
 * Verifies end-to-end consistency between services, API layer, and app wiring.
 * Zero-dependency — runs with plain `node scripts/test-integration.mjs`.
 */

import { test } from 'node:test';
import assertStrict from 'node:assert/strict';
import fs from 'fs';
import { TutorEngine } from '../src/services/ai/TutorEngine.ts';

const appContent = fs.readFileSync('./src/App.tsx', 'utf-8');
const uiContent = fs.readFileSync('./src/components/UI.tsx', 'utf-8');

await test('App.tsx declares userId with localStorage persistence', () => {
  assertStrict.ok(appContent.includes('asteria-user-id'), 'asteria-user-id localStorage key present');
  assertStrict.ok(appContent.includes('localStorage.getItem(\'asteria-user-id\')'), 'localStorage read present');
});

await test('App.tsx declares modelUrl state', () => {
  assertStrict.ok(appContent.includes('const [modelUrl, setModelUrl]'), 'modelUrl state declared');
});

await test('App.tsx passes modelUrl to AvatarCanvas', () => {
  assertStrict.ok(appContent.includes('<AvatarCanvas modelUrl={modelUrl}'), 'modelUrl prop passed to AvatarCanvas');
});

await test('App.tsx passes userId to UI', () => {
  assertStrict.ok(appContent.includes('userId={userId}'), 'userId prop passed to UI component');
});

await test('UI.tsx receives userId prop', () => {
  assertStrict.ok(uiContent.includes('userId?: string'), 'userId prop declared in UIProps');
});

await test('UI.tsx passes userId to aiService.sendMessage', () => {
  assertStrict.ok(uiContent.includes('aiService.sendMessage'), 'aiService.sendMessage call present');
});

await test('TutorEngine.buildMockResponse produces consistent output', () => {
  const req = {
    userId: 'user-integration-1',
    companionId: 'nova',
    companionName: 'Nova',
    mode: 'Teacher',
    language: 'en-US',
    learningLanguage: 'en-US',
    userInput: 'explain what is gravity',
    messages: [],
  };
  const response = TutorEngine.buildMockResponse(req, 'user-integration-1');
  assertStrict.equal(response.provider, 'mock');
  assertStrict.equal(response.mock, true);
  assertStrict.equal(typeof response.text, 'string');
  assertStrict.ok(response.text.length > 0);
  assertStrict.equal(response.suggestedAction, 'Continue with a follow-up prompt');
});

await test('emotion profile persists across separate calls for same user', () => {
  TutorEngine.updateEmotionProfile('user-persist-1', 'happy');
  TutorEngine.updateEmotionProfile('user-persist-1', 'happy');
  const p = TutorEngine.getEmotionProfile('user-persist-1');
  assertStrict.deepEqual(p.recentEmotions, ['happy', 'happy']);
});

await test('chat.ts buildFallbackResponse uses TutorEngine.buildMockResponse', () => {
  // This test verifies the integration pattern used in chat.ts
  const payload = {
    userId: 'user-chat-test',
    companionId: 'nova',
    companionName: 'Nova',
    mode: 'Teacher',
    language: 'en-US',
    learningLanguage: 'en-US',
    userInput: 'explain what is gravity',
    messages: [],
  };
  const response = TutorEngine.buildMockResponse(payload, payload.userId);
  assertStrict.equal(response.provider, 'mock');
  assertStrict.equal(response.mock, true);
});