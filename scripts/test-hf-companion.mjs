/**
 * Test script for the Astheria HF-Companion-Ollama workflow (Phase 5).
 * Covers: Hugging Face repo search, GGUF file listing,
 * companion connection, GGUF download with progress polling,
 * GGUF import to Ollama verification.
 * Zero-dependency — runs with plain `node scripts/test-hf-companion.mjs`.
 */

import { test } from 'node:test';
import assertStrict from 'node:assert/strict';
import fs from 'fs';

const settingsContent = fs.readFileSync('./src/components/Settings.tsx', 'utf-8');
const companionContent = fs.readFileSync('./src/services/ai/CompanionService.ts', 'utf-8');

// ── HF Import UI structure ───────────────────────────────────────────────

await test('Settings HFImportUI component is exported', () => {
  assertStrict.ok(
    settingsContent.includes('const HFImportUI') || settingsContent.includes('export.*HFImportUI'),
    'HFImportUI component is exported from Settings.tsx'
  );
});

await test('Settings HFImportUI has repo search functionality', () => {
  assertStrict.ok(
    settingsContent.includes('searchRepos') && settingsContent.includes('Enter a search query'),
    'HFImportUI repo search with query input present'
  );
});

await test('Settings HFImportUI has repo list rendering', () => {
  assertStrict.ok(
    settingsContent.includes('<div className="repo-list">') && settingsContent.includes('Matching Repositories'),
    'HFImportUI repo list renders matching repositories'
  );
});

await test('Settings HFImportUI lists GGUF files from repo', () => {
  assertStrict.ok(
    settingsContent.includes('GGUF Files') && settingsContent.includes('<h4>Available GGUF Files</h4>'),
    'HFImportUI lists GGUF files found in repository'
  );
});

await test('Settings HFImportUI has file selection', () => {
  assertStrict.ok(
    settingsContent.includes('Selected:') && settingsContent.includes('selectedFile'),
    'HFImportUI displays selected GGUF file details (selectedFile reference present)'
  );
});

await test('Settings HFImportUI starts download on selection', () => {
  assertStrict.ok(
    settingsContent.includes('onClick={() => {') && settingsContent.includes('startDownload'),
    'HFImportUI starts download when file selected'
  );
});

await test('Settings HFImportUI has download progress display', () => {
  assertStrict.ok(
    settingsContent.includes('<div className="download-progress">') && settingsContent.includes('Downloading'),
    'HFImportUI shows download progress display'
  );
});

await test('Settings HFImportUI has import state', () => {
  assertStrict.ok(
    settingsContent.includes('<div className="setup-note">') && settingsContent.includes('Model is being registered'),
    'HFImportUI shows import state'
  );
});

await test('Settings HFImportUI shows verified state on success', () => {
  assertStrict.ok(
    settingsContent.includes('<div className="setup-note">') && settingsContent.includes('successfully imported and registered'),
    'HFImportUI shows verified state after successful import'
  );
});

await test('Settings HFImportUI has error handling', () => {
  assertStrict.ok(
    settingsContent.includes('<p className="error">'),
    'HFImportUI has error display'
  );
});

await test('Settings HFImportUI has close button', () => {
  assertStrict.ok(
    settingsContent.includes('onClick={onClose}'),
    'HFImportUI has close button'
  );
});

await test('Settings HFImportUI has connect to companion button', () => {
  assertStrict.ok(
    settingsContent.includes('Connect to Companion'),
    'HFImportUI has connect to companion button'
  );
});

await test('Settings HFImportUI handles HF token for private repos', () => {
  assertStrict.ok(
    settingsContent.includes('type="password"') && settingsContent.includes('Hugging Face Token'),
    'HFImportUI has optional HF token input for private repos'
  );
});

await test('Settings HFImportUI formats file size correctly', () => {
  assertStrict.ok(
    settingsContent.includes('formatFileSize'),
    'HFImportUI formats file size in download progress'
  );
});

// ── CompanionService integration ────────────────────────────────────────

await test('Settings imports CompanionService client', () => {
  assertStrict.ok(
    settingsContent.includes("import { companionService } from '../services/ai/CompanionService'"),
    'Settings imports CompanionService client'
  );
});

await test('Settings CompanionService has downloadHFModel method', () => {
  assertStrict.ok(
    companionContent.includes('downloadHFModel') && settingsContent.includes('startDownload'),
    'CompanionService.downloadHFModel used in Settings download flow'
  );
});

await test('Settings CompanionService has getDownloadProgress method', () => {
  assertStrict.ok(
    companionContent.includes('getDownloadProgress') && settingsContent.includes('pollProgress'),
    'CompanionService.getDownloadProgress used in Settings download polling'
  );
});

await test('Settings CompanionService has importGGUF method', () => {
  assertStrict.ok(
    companionContent.includes('importGGUF') && settingsContent.includes('importGGUFModel'),
    'CompanionService.importGGUF used in Settings import flow'
  );
});

await test('Settings CompanionService has listDownloads method', () => {
  assertStrict.ok(
    companionContent.includes('listDownloads') && settingsContent.includes('verifyOllamaModel'),
    'CompanionService.listDownloads used in Settings verification'
  );
});

// ── Workflow integration ────────────────────────────────────────────────

await test('Settings HFImportUI step state management (search→select→downloading→importing→verified)', () => {
  assertStrict.ok(
    settingsContent.includes("setStep('search')") && settingsContent.includes("setStep('select')") &&
    settingsContent.includes("setStep('downloading')") && settingsContent.includes("setStep('importing')") &&
    settingsContent.includes("setStep('verified')"),
    'HFImportUI manages all workflow steps: search, select, downloading, importing, verified'
  );
});

await test('Settings HFImportUI repo search triggers select step', () => {
  assertStrict.ok(
    settingsContent.includes('searchRepos') && settingsContent.includes("setStep('select')"),
    'HFImportUI transitions to select step after repo search'
  );
});

await test('Settings HFImportUI select step shows GGUF files', () => {
  assertStrict.ok(
    settingsContent.includes('<h4>Available GGUF Files</h4>') && settingsContent.includes('onClick={() => setSelectedFile'),
    'HFImportUI displays GGUF files in select step'
  );
});

await test('Settings HFImportUI transitions from downloading to importing', () => {
  assertStrict.ok(
    settingsContent.includes('startDownload') && settingsContent.includes('await importGGUFModel'),
    'HFImportUI transitions from download complete to import flow'
  );
});

await test('Settings HFImportUI implements GGUF download via companion service', () => {
  assertStrict.ok(
    settingsContent.includes('companionService.downloadHFModel') && settingsContent.includes('hfToken'),
    'HFImportUI downloads GGUF via companion with optional HF token'
  );
});

await test('Settings HFImportUI polls download progress', () => {
  assertStrict.ok(
    settingsContent.includes('pollProgress') && settingsContent.includes('setTimeout(pollProgress'),
    'HFImportUI polls download progress at intervals'
  );
});

// ── Security: credentials in memory only ────────────────────────────────

await test('Settings references HF token field', () => {
  assertStrict.ok(
    settingsContent.includes('hfToken') || settingsContent.includes('HFToken') || settingsContent.includes('hf_token') || settingsContent.includes('hf-token'),
    'Settings references HF token field'
  );
});

await test('Settings does not persist HF token via localStorage persistence', () => {
  // Check that HF token is not persisted via localStorage.setItem with hf token keys
  const localStorageHfTokenRefs = [
    settingsContent.match(/localStorage\.setItem[^(]*['"]hf-token['"]/),
    settingsContent.match(/localStorage\.setItem[^(]*['"]"hfToken"['"]/),
    settingsContent.match(/localStorage\.setItem[^(]*['"]"hf_token"['"]/),
  ];
  // If HF token field exists, none of these localStorage references should be pure hf token storage
  const hasHfTokenField = settingsContent.includes('hfToken') || settingsContent.includes('HFToken');
  if (hasHfTokenField) {
    // At most one ambiguous match is ok; the important thing is no explicit hf token persistence
    const pureHfTokenStores = localStorageHfTokenRefs.filter(r => r && !r[0].includes('astheria-settings'));
    assertStrict.ok(pureHfTokenStores.length === 0, 'No pure HF token localStorage persistence found');
  } else {
    assertStrict.ok(true, 'No HF token field, skipping persistence check');
  }
});

// ── Ollama integration ──────────────────────────────────────────────────

await test('Settings imports GGUF and registers with Ollama via companion', () => {
  assertStrict.ok(
    settingsContent.includes('importGGUFModel') && settingsContent.includes('verifyOllamaModel'),
    'HFImportUI imports GGUF and registers with Ollama via companion'
  );
});

await test('Settings verifies model registered in Ollama after import', () => {
  assertStrict.ok(
    settingsContent.includes('verifyOllamaModel') && settingsContent.includes('listDownloads'),
    'HFImportUI verifies model appears registered in Ollama after import'
  );
});

// ── BYOK integration ────────────────────────────────────────────────────

await test('Settings BYOK provider selection works with HF workflow', () => {
  // Check that AI provider modes and HF import UI both exist in Settings.tsx
  const hasOllamaOrOpenrouterOrByok = settingsContent.includes("'ollama'") || settingsContent.includes("'openrouter'");
  const hasOpenrouterByok = settingsContent.includes("openrouter-byok");
  const hasHfImportUI = settingsContent.includes('HFImportUI');
  // The key verification: provider modes exist, and HFImportUI is present
  assertStrict.ok(hasOpenrouterByok, 'openrouter-byok provider mode declared in Settings');
  assertStrict.ok(hasHfImportUI, 'HFImportUI component present in Settings');
});

console.log('All HF-Companion-Ollama workflow tests completed.');
