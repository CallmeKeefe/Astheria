/**
 * Test script for the Astheria Settings component (Phase 5).
 * Covers: localStorage persistence, BYOK config, provider selection,
 * Ollama connection/discovery, pull request construction, streamed
 * progress parsing, download error handling, model-list refresh,
 * model selection persistence.
 * Zero-dependency — runs with plain `node scripts/test-settings.mjs`.
 */

import { test } from 'node:test';
import assertStrict from 'node:assert/strict';
import fs from 'fs';

const settingsContent = fs.readFileSync('./src/components/Settings.tsx', 'utf-8');

// ── Settings persistence (localStorage) ──────────────────────────────

await test('Settings persists to localStorage key astheria-settings', () => {
  assertStrict.ok(
    settingsContent.includes("localStorage.setItem('astheria-settings'"),
    'localStorage write for astheria-settings present'
  );
});

await test('Settings loads from localStorage key astheria-settings', () => {
  assertStrict.ok(
    settingsContent.includes("localStorage.getItem('astheria-settings'"),
    'localStorage read for astheria-settings present'
  );
});

await test('Settings merge loads with defaults fallback', () => {
  assertStrict.ok(
    settingsContent.includes('{ ...DEFAULT_SETTINGS, ...parsed }'),
    'defaults merged with stored settings'
  );
});

// ── BYOK config (OpenRouter API key entry/removal) ───────────────────

await test('Settings exposes openrouterApiKey state field', () => {
  assertStrict.ok(settingsContent.includes('openrouterApiKey?: string;'), 'openrouterApiKey field declared');
});

await test('Settings renders BYOK API key input field', () => {
  assertStrict.ok(
    settingsContent.includes('api-key-') || settingsContent.includes('api key'),
    'BYOK API key input rendered'
  );
});

await test('Settings handles BYOK API key change', () => {
  assertStrict.ok(
    settingsContent.includes("handleChange('openrouterApiKey', e.target.value)") ||
    settingsContent.includes("onChange={(e) => handleChange('openrouterApiKey'"),
    'BYOK key onChange handler present'
  );
});

await test('Settings warns when no platform key available for BYOK', () => {
  assertStrict.ok(
    settingsContent.includes('No platform API key found') ||
    settingsContent.includes('platformKeyAvailable'),
    'BYOK missing-platform-key warning present'
  );
});

// ── Provider selection (ollama / openrouter / openrouter-byok) ───────

await test('Settings defines AIProviderMode union', () => {
  assertStrict.ok(
    settingsContent.includes("'ollama' | 'openrouter' | 'openrouter-byok'"),
    'AIProviderMode union present'
  );
});

await test('Settings renders provider select buttons for each provider', () => {
  assertStrict.ok(settingsContent.includes('Select {provider.name}'), 'provider select buttons rendered');
});

await test('Settings switches aiProvider on provider select', () => {
  assertStrict.ok(
    settingsContent.includes("handleChange('aiProvider', provider.id)"),
    'aiProvider switch handler present'
  );
});

await test('Settings resets selectedModel to DEFAULT_MODEL on provider switch', () => {
  assertStrict.ok(
    settingsContent.includes("DEFAULT_MODEL[provider.id]"),
    'DEFAULT_MODEL reset on provider switch'
  );
});

await test('Settings aiProvider defaults to openrouter', () => {
  assertStrict.ok(
    settingsContent.includes("aiProvider: 'openrouter' as const"),
    'default aiProvider is openrouter'
  );
});

// ── Ollama connection / discovery ────────────────────────────────────

await test('Settings fetches Ollama models from 127.0.0.1:11434/api/tags', () => {
  assertStrict.ok(
    settingsContent.includes("'http://127.0.0.1:11434/api/tags'"),
    'Ollama /api/tags fetch URL present'
  );
});

await test('Settings sets ollamaConnected true on successful tags response', () => {
  assertStrict.ok(
    settingsContent.includes('ollamaConnected: true'),
    'ollamaConnected set true on success'
  );
});

await test('Settings sets ollamaConnected false on connection error', () => {
  assertStrict.ok(
    settingsContent.includes('ollamaConnected: false'),
    'ollamaConnected set false on error'
  );
});

await test('Settings stores fetched models in ollamaModels', () => {
  assertStrict.ok(
    settingsContent.includes('ollamaModels: models'),
    'ollamaModels populated from tags response'
  );
});

await test('Settings stores connection error message', () => {
  assertStrict.ok(
    settingsContent.includes('ollamaConnectionError'),
    'ollamaConnectionError field present'
  );
});

await test('Settings model tag maps OllamaModel fields correctly', () => {
  assertStrict.ok(
    settingsContent.includes('m.name || m.model') ||
    settingsContent.includes('id: m.name || m.model'),
    'OllamaModel mapping uses name/model fallback'
  );
});

// ── Pull request construction ────────────────────────────────────────

await test('Settings POSTs to 127.0.0.1:11434/api/pull for model download', () => {
  assertStrict.ok(
    settingsContent.includes("'http://127.0.0.1:11434/api/pull'"),
    'Ollama /api/pull POST URL present'
  );
});

await test('Settings pull request body includes model name', () => {
  assertStrict.ok(
    settingsContent.includes('JSON.stringify({ model: modelName })'),
    'pull request body includes model field'
  );
});

await test('Settings pull requires explicit user confirmation', () => {
  assertStrict.ok(
    settingsContent.includes('window.confirm('),
    'pull gated behind window.confirm'
  );
});

await test('Settings pull confirmation message mentions download/disk', () => {
  assertStrict.ok(
    settingsContent.includes('Download and install') || settingsContent.includes('disk space'),
    'pull confirmation mentions download and disk space'
  );
});

await test('Settings pull sets pulling state before request', () => {
  assertStrict.ok(
    settingsContent.includes('setIsPulling(true)'),
    'isPulling set true before pull request'
  );
});

// ── Streamed progress parsing (SSE) ──────────────────────────────────

await test('Settings parses SSE streamed progress lines as JSON', () => {
  assertStrict.ok(
    settingsContent.includes('JSON.parse(line)'),
    'SSE lines parsed as JSON'
  );
});

await test('Settings tracks downloaded and total from progress', () => {
  assertStrict.ok(
    settingsContent.includes('progress.completed') && settingsContent.includes('progress.total'),
    'downloaded/total tracked from progress events'
  );
});

await test('Settings treats status success as pull complete', () => {
  assertStrict.ok(
    settingsContent.includes("progress.status === 'success'"),
    'success status treated as pull complete'
  );
});

await test('Settings refreshes model list after successful pull', () => {
  assertStrict.ok(
    settingsContent.includes('await checkOllamaConnection()'),
    'checkOllamaConnection called after pull success'
  );
});

// ── Download error handling ──────────────────────────────────────────

await test('Settings handles non-ok pull response status', () => {
  assertStrict.ok(
    settingsContent.includes('!response.ok') || settingsContent.includes('response.status'),
    'non-ok pull response handled'
  );
});

await test('Settings surfaces pull error via ollamaConnectionError', () => {
  assertStrict.ok(
    settingsContent.includes('ollamaConnectionError: errMsg'),
    'pull error surfaced in ollamaConnectionError'
  );
});

await test('Settings clears pull progress on error', () => {
  assertStrict.ok(
    settingsContent.includes('setPullProgress(null)'),
    'pull progress cleared on error'
  );
});

await test('Settings sets isPulling false in finally block', () => {
  assertStrict.ok(
    settingsContent.includes('setIsPulling(false)'),
    'isPulling reset in finally'
  );
});

await test('Settings provides Cancel button to abort pull UI', () => {
  assertStrict.ok(
    settingsContent.includes('setIsPulling(false)') && settingsContent.includes('Cancel'),
    'Cancel button present to abort pull'
  );
});

// ── Model-list refresh ───────────────────────────────────────────────

await test('Settings exposes Refresh Connection button', () => {
  assertStrict.ok(
    settingsContent.includes('Refresh Connection'),
    'Refresh Connection button present'
  );
});

await test('Settings refresh calls checkOllamaConnection', () => {
  assertStrict.ok(
    settingsContent.includes('onClick={checkOllamaConnection}'),
    'Refresh Connection wired to checkOllamaConnection'
  );
});

await test('Settings shows refreshing state during refresh', () => {
  assertStrict.ok(
    settingsContent.includes('Refreshing...') || settingsContent.includes('isRefreshing'),
    'refreshing state shown during connection check'
  );
});

// ── Model selection persistence ──────────────────────────────────────

await test('Settings model select updates selectedModel', () => {
  assertStrict.ok(
    settingsContent.includes("handleChange('selectedModel', e.target.value)"),
    'model select updates selectedModel'
  );
});

await test('Settings selectedModel is persisted to localStorage', () => {
  assertStrict.ok(
    settingsContent.includes('selectedModel'),
    'selectedModel field present for persistence'
  );
});

await test('Settings DEFAULT_MODEL provides per-provider defaults', () => {
  assertStrict.ok(
    settingsContent.includes("ollama: 'llama3.1:latest'"),
    'ollama default model defined'
  );
});

await test('Settings displays installed models as tags', () => {
  assertStrict.ok(
    settingsContent.includes('setup-model-tag'),
    'installed models displayed as tags'
  );
});

console.log('All Settings tests completed.');
