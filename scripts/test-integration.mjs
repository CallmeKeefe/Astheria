/**
 * Test script for verifying UI integration and session flow.
 * Tests: handleAIResponse, emotion badge, userId persistence, session flow.
 */

// Test the UI integration patterns by checking the code structure
console.log('=== UI Integration Tests ===');

// 1. Verify UI.tsx has handleAIResponse with emotion tracking
import fs from 'fs';
const uiContent = fs.readFileSync(
  './src/components/UI.tsx',
  'utf-8'
);

const checks = [
  { name: 'userId in UIProps', test: uiContent.includes('userId?: string') },
  { name: 'handleAIResponse callback exists', test: uiContent.includes('const handleAIResponse') },
  { name: 'aiService.sendMessage in handleAIResponse', test: uiContent.includes('aiService.sendMessage') },
  { name: 'response.suggestedAvatarState usage', test: uiContent.includes('response.suggestedAvatarState') },
  { name: 'avatar state update from response', test: uiContent.includes('avatarService.avatar?.animationController.setState') },
  { name: 'transcript update from response', test: uiContent.includes('setTranscript(response.text)') },
  { name: 'lastUserInput state tracking', test: uiContent.includes('const [lastUserInput, setLastUserInput]') },
  { name: 'Chat button calls handleAIResponse', test: uiContent.includes('onClick={() => handleAIResponse(lastUserInput || \"\")}') },
  { name: 'emotion badge in renderSession', test: uiContent.includes('session-emotion-badge') },
  { name: 'emotion state derivation', test: uiContent.includes('const emotionState') },
];

let passed = 0;
let failed = 0;

for (const { name, test } of checks) {
  if (test) {
    passed++;
    console.log(`✓ ${name}`);
  } else {
    failed++;
    console.error(`✗ ${name} - MISSING`);
  }
}

// 2. Verify App.tsx passes userId
const appContent = fs.readFileSync('./src/App.tsx', 'utf-8');

const appChecks = [
  { name: 'userId state with localStorage', test: appContent.includes('asteria-user-id') },
  { name: 'userId passed to UI', test: appContent.includes('userId={userId}') },
  { name: 'localStorage persistence', test: appContent.includes('localStorage.getItem(\"asteria-user-id\")') },
];

for (const { name, test } of appChecks) {
  if (test) {
    passed++;
    console.log(`✓ ${name}`);
  } else {
    failed++;
    console.error(`✗ ${name} - MISSING`);
  }
}

// 3. Verify api/ai/chat.ts has buildEnhancedMockResponse
const chatContent = fs.readFileSync('./api/ai/chat.ts', 'utf-8');

const chatChecks = [
  { name: 'buildEnhancedMockResponse exists', test: chatContent.includes('buildEnhancedMockResponse') },
  { name: 'TutorEngine integration', test: chatContent.includes('TutorEngine') },
  { name: 'emotion profile tracking', test: chatContent.includes('getEmotionProfile') },
  { name: 'getSuggestedAvatarState call', test: chatContent.includes('getSuggestedAvatarState') },
  { name: 'updateEmotionProfile call', test: chatContent.includes('updateEmotionProfile') },
  { name: 'gentle positive feedback', test: chatContent.includes('GENTLE_POSITIVE_FEEDBACK') },
  { name: 'provider: openrouter when key exists', test: chatContent.includes("provider: 'openrouter'") },
  { name: 'userId from payload.companionId', test: chatContent.includes('payload.companionId') },
];

for (const { name, test } of chatChecks) {
  if (test) {
    passed++;
    console.log(`✓ ${name}`);
  } else {
    failed++;
    console.error(`✗ ${name} - MISSING`);
  }
}

// 4. Verify server/ai-server.mjs fixes
const serverContent = fs.readFileSync('./server/ai-server.mjs', 'utf-8');

const serverChecks = [
  { name: 'MAX_SYSTEM_PROMPT_LENGTH defined', test: serverContent.includes('MAX_SYSTEM_PROMPT_LENGTH') },
  { name: 'generateSystemPrompt defined', test: serverContent.includes('const generateSystemPrompt') },
  { name: 'ALLOWED_MESSAGE_ROLES defined', test: serverContent.includes('ALLOWED_MESSAGE_ROLES') },
  { name: 'abortController removed from handleOpenRouterProvider', test: !serverContent.includes('abortController') },
  { name: 'handleOpenRouterProvider has correct signature', test: serverContent.includes('const handleOpenRouterProvider = async (payload)') },
  { name: 'nested handleOpenRouterProvider fixed', test: !serverContent.includes('const handleOpenRouterProvider = async (payload, abortController) => {') },
];

for (const { name, test } of serverChecks) {
  if (test) {
    passed++;
    console.log(`✓ ${name}`);
  } else {
    failed++;
    console.error(`✗ ${name} - MISSING`);
  }
}

console.log(`\n=== Integration Test Summary ===`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`${failed === 0 ? '✓ All integration checks passed!' : '✗ Some checks failed - review above'}`);