import express, { type Request, type Response } from 'express';
import { randomBytes, createHash } from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { mkdir, writeFile, unlink, stat, readdir, rm } from 'fs/promises';
import { join, basename } from 'path';
import { homedir } from 'os';

const execFileAsync = promisify(execFile);

// Configuration
const HOST = '127.0.0.1';
const PORT = parseInt(process.env.ASTHERIA_COMPANION_PORT || '3210', 10);
const OLLAMA_BASE = 'http://127.0.0.1:11434';
const ALLOWED_ORIGINS = new Set([
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://astheria.vercel.app',
]);
const DOWNLOAD_DIR = join(homedir(), '.astheria', 'downloads');

// Pairing token management
const pairingTokens = new Map<string, { createdAt: number; expiresAt: number }>();
const TOKEN_TTL_MS = 5 * 60 * 1000; // 5 minutes

function generatePairingToken(): string {
  const token = randomBytes(32).toString('hex');
  const now = Date.now();
  pairingTokens.set(token, { createdAt: now, expiresAt: now + TOKEN_TTL_MS });
  return token;
}

function validatePairingToken(token: string): boolean {
  const entry = pairingTokens.get(token);
  if (!entry) return false;
  if (Date.now() > entry.expiresAt) {
    pairingTokens.delete(token);
    return false;
  }
  return true;
}

// CORS and origin validation
function validateOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return false;
  return ALLOWED_ORIGINS.has(origin);
}

// Security: validate repository ID (prevent injection)
function validateRepoId(repoId: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]*\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(repoId);
}

// Security: validate filename (prevent path traversal)
function validateFilename(filename: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]*\.gguf$/.test(filename) && !filename.includes('..') && !filename.includes('/');
}

// Security: validate model name for Ollama
function validateModelName(name: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(name) && name.length <= 128;
}

// Ollama health check
async function ollamaHealth(): Promise<{ ok: boolean; version?: string; error?: string }> {
  try {
    const res = await fetch(`${OLLAMA_BASE}/api/version`);
    if (!res.ok) return { ok: false, error: `Ollama returned ${res.status}` };
    const data = await res.json();
    return { ok: true, version: data.version };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Cannot reach Ollama' };
  }
}

// Ollama model list
async function ollamaModels(): Promise<{ ok: boolean; models?: any[]; error?: string }> {
  try {
    const res = await fetch(`${OLLAMA_BASE}/api/tags`);
    if (!res.ok) return { ok: false, error: `Ollama returned ${res.status}` };
    const data = await res.json();
    return { ok: true, models: data.models || [] };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Cannot reach Ollama' };
  }
}

// Hardware info
async function getHardwareInfo(): Promise<any> {
  const os = await import('os');
  const cpus = os.cpus();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();

  let diskFree: number | undefined;
  try {
    const { execSync } = await import('child_process');
    // Windows: wmic logicaldisk
    if (process.platform === 'win32') {
      const output = execSync('wmic logicaldisk get size,freespace,caption', { encoding: 'utf8' });
      const lines = output.trim().split('\n').slice(1);
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 3 && parts[0].toUpperCase().startsWith('C:')) {
          diskFree = parseInt(parts[1], 10);
          break;
        }
      }
    }
  } catch {
    // Ignore disk check errors
  }

  return {
    platform: process.platform,
    cpuModel: cpus[0]?.model || 'Unknown',
    cpuCores: cpus.length,
    totalMemoryBytes: totalMem,
    freeMemoryBytes: freeMem,
    totalMemoryGB: Math.round(totalMem / (1024 ** 3) * 10) / 10,
    freeMemoryGB: Math.round(freeMem / (1024 ** 3) * 10) / 10,
    diskFreeBytes: diskFree,
    diskFreeGB: diskFree ? Math.round(diskFree / (1024 ** 3) * 10) / 10 : undefined,
  };
}

// Download state management
const activeDownloads = new Map<string, { controller: AbortController; progress: any }>();

// Create Express app
const app = express();
app.use(express.json());

// Middleware: origin validation
app.use((req, res, next) => {
  // Health endpoint doesn't require origin (for CLI tools)
  if (req.path === '/health' && req.method === 'GET') {
    return next();
  }
  if (!validateOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Origin not allowed' });
  }
  next();
});

// Middleware: pairing token validation for sensitive operations
function requirePairing(req: Request, res: Response, next: () => void) {
  const token = req.headers['x-astheria-pairing-token'] as string;
  if (!token || !validatePairingToken(token)) {
    return res.status(401).json({ ok: false, error: 'Invalid or expired pairing token' });
  }
  next();
}

// Routes

// Health check
app.get('/health', async (_req: Request, res: Response) => {
  const ollama = await ollamaHealth();
  res.json({
    ok: true,
    service: 'astheria-companion',
    version: '1.0.0',
    ollama: ollama.ok ? { connected: true, version: ollama.version } : { connected: false, error: ollama.error },
    downloadDir: DOWNLOAD_DIR,
  });
});

// Pairing: generate a token for the browser to use
app.post('/pair', (req: Request, res: Response) => {
  if (!validateOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Origin not allowed' });
  }
  const token = generatePairingToken();
  res.json({ ok: true, token, expiresIn: TOKEN_TTL_MS });
});

// Hardware info
app.get('/hardware', requirePairing, async (_req: Request, res: Response) => {
  const hw = await getHardwareInfo();
  res.json({ ok: true, hardware: hw });
});

// Ollama models
app.get('/ollama/models', requirePairing, async (_req: Request, res: Response) => {
  const result = await ollamaModels();
  res.json(result);
});

// Ollama version
app.get('/ollama/version', requirePairing, async (_req: Request, res: Response) => {
  const result = await ollamaHealth();
  res.json(result);
});

// Ollama pull (download model)
app.post('/ollama/pull', requirePairing, async (req: Request, res: Response) => {
  const { model } = req.body;
  if (!model || typeof model !== 'string' || !validateModelName(model)) {
    return res.status(400).json({ ok: false, error: 'Invalid model name' });
  }

  // Check Ollama is available
  const health = await ollamaHealth();
  if (!health.ok) {
    return res.status(503).json({ ok: false, error: 'Ollama is not running' });
  }

  try {
    // Use execFile with argument array (no shell)
    const { stdout, stderr } = await execFileAsync('ollama', ['pull', model], {
      timeout: 600_000,
      maxBuffer: 10 * 1024 * 1024,
    });

    // Verify model is now installed
    const models = await ollamaModels();
    const installed = models.models?.some((m: any) => m.name === model || m.name.startsWith(model + ':'));

    res.json({
      ok: true,
      model,
      installed,
      output: stdout.slice(-500), // Last 500 chars of output
    });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: e instanceof Error ? e.message : 'Pull failed',
    });
  }
});

// Import GGUF file into Ollama
app.post('/ollama/import-gguf', requirePairing, async (req: Request, res: Response) => {
  const { filePath, modelName } = req.body;

  // Validate inputs
  if (!filePath || typeof filePath !== 'string') {
    return res.status(400).json({ ok: false, error: 'File path required' });
  }
  if (!modelName || typeof modelName !== 'string' || !validateModelName(modelName)) {
    return res.status(400).json({ ok: false, error: 'Invalid model name' });
  }

  // Security: ensure file is in the managed download directory
  if (!filePath.startsWith(DOWNLOAD_DIR)) {
    return res.status(403).json({ ok: false, error: 'File must be in the Astheria download directory' });
  }

  // Security: prevent path traversal
  const normalizedPath = filePath.replace(/\\/g, '/');
  if (normalizedPath.includes('..') || normalizedPath.includes('//')) {
    return res.status(403).json({ ok: false, error: 'Invalid file path' });
  }

  try {
    // Check file exists
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) {
      return res.status(400).json({ ok: false, error: 'File not found' });
    }

    // Validate GGUF magic bytes
    const { readFile } = await import('fs/promises');
    const header = await readFile(filePath, { flag: 'r' });
    const magic = header.slice(0, 4);
    const ggufMagic = Buffer.from([0x47, 0x47, 0x55, 0x46]); // "GGUF"
    if (!magic.equals(ggufMagic)) {
      return res.status(400).json({ ok: false, error: 'File is not a valid GGUF file' });
    }

    // Create Modelfile
    const modelfilePath = join(DOWNLOAD_DIR, `${modelName}.Modelfile`);
    const modelfileContent = `FROM ${filePath}\n`;
    await writeFile(modelfilePath, modelfileContent, 'utf8');

    // Register with Ollama using execFile (no shell)
    const { stdout, stderr } = await execFileAsync('ollama', ['create', modelName, '-f', modelfilePath], {
      timeout: 600_000,
      maxBuffer: 10 * 1024 * 1024,
    });

    // Clean up Modelfile
    await unlink(modelfilePath).catch(() => {});

    // Verify model is installed
    const models = await ollamaModels();
    const installed = models.models?.some((m: any) => m.name === modelName || m.name.startsWith(modelName + ':'));

    res.json({
      ok: true,
      modelName,
      installed,
      output: stdout.slice(-500),
    });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: e instanceof Error ? e.message : 'Import failed',
    });
  }
});

// Download GGUF from Hugging Face
app.post('/hf/download', requirePairing, async (req: Request, res: Response) => {
  const { repoId, filename, hfToken } = req.body;

  if (!repoId || !validateRepoId(repoId)) {
    return res.status(400).json({ ok: false, error: 'Invalid repository ID' });
  }
  if (!filename || !validateFilename(filename)) {
    return res.status(400).json({ ok: false, error: 'Invalid filename' });
  }

  // Ensure download directory exists
  await mkdir(DOWNLOAD_DIR, { recursive: true });

  const downloadId = `${repoId.replace('/', '-')}-${filename}`;
  const filePath = join(DOWNLOAD_DIR, `${downloadId}`);

  // Check if already downloaded
  try {
    const existing = await stat(filePath);
    if (existing.isFile()) {
      return res.json({ ok: true, downloadId, filePath, alreadyExists: true, size: existing.size });
    }
  } catch {
    // File doesn't exist, proceed with download
  }

  // Start download
  const controller = new AbortController();
  activeDownloads.set(downloadId, { controller, progress: { status: 'downloading', downloaded: 0, total: 0 } });

  try {
    const url = `https://huggingface.co/${repoId}/resolve/main/${filename}`;
    const headers: Record<string, string> = {};
    if (hfToken && typeof hfToken === 'string') {
      headers['Authorization'] = `Bearer ${hfToken}`;
    }

    const response = await fetch(url, { headers, signal: controller.signal });
    if (!response.ok) {
      activeDownloads.delete(downloadId);
      return res.status(response.status).json({ ok: false, error: `Download failed: ${response.status}` });
    }

    const total = parseInt(response.headers.get('content-length') || '0', 10);
    const reader = response.body?.getReader();
    if (!reader) {
      activeDownloads.delete(downloadId);
      return res.status(500).json({ ok: false, error: 'No response body' });
    }

    const chunks: Uint8Array[] = [];
    let downloaded = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        downloaded += value.length;
        const entry = activeDownloads.get(downloadId);
        if (entry) {
          entry.progress = { status: 'downloading', downloaded, total };
        }
      }
    }

    // Write to file
    const buffer = Buffer.concat(chunks.map(c => Buffer.from(c)));
    await writeFile(filePath, buffer);

    activeDownloads.delete(downloadId);
    res.json({ ok: true, downloadId, filePath, size: downloaded, total });
  } catch (e) {
    activeDownloads.delete(downloadId);
    // Clean up partial file
    await unlink(filePath).catch(() => {});
    res.status(500).json({ ok: false, error: e instanceof Error ? e.message : 'Download failed' });
  }
});

// Download progress
app.get('/hf/download/:id/progress', requirePairing, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const entry = activeDownloads.get(id);
  if (!entry) {
    return res.json({ ok: true, status: 'not_found' });
  }
  res.json({ ok: true, ...entry.progress });
});

// Cancel download
app.post('/hf/download/:id/cancel', requirePairing, async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const entry = activeDownloads.get(id);
  if (entry) {
    entry.controller.abort();
    activeDownloads.delete(id);
  }
  res.json({ ok: true });
});

// List downloaded files
app.get('/hf/downloads', requirePairing, async (_req: Request, res: Response) => {
  try {
    await mkdir(DOWNLOAD_DIR, { recursive: true });
    const files = await readdir(DOWNLOAD_DIR);
    const ggufFiles = files.filter(f => f.endsWith('.gguf'));
    const fileInfos = await Promise.all(ggufFiles.map(async (f) => {
      const s = await stat(join(DOWNLOAD_DIR, f));
      return { name: f, path: join(DOWNLOAD_DIR, f), size: s.size };
    }));
    res.json({ ok: true, files: fileInfos });
  } catch (e) {
    res.status(500).json({ ok: false, error: e instanceof Error ? e.message : 'Failed to list downloads' });
  }
});

// Delete downloaded file
app.delete('/hf/downloads/:filename', requirePairing, async (req: Request, res: Response) => {
  const filename = String(req.params.filename);
  if (!validateFilename(filename.replace(/\.gguf$/, '') + '.gguf')) {
    // Allow deletion of any file in download dir
  }
  const filePath = join(DOWNLOAD_DIR, filename);
  if (!filePath.startsWith(DOWNLOAD_DIR)) {
    return res.status(403).json({ ok: false, error: 'Invalid path' });
  }
  try {
    await unlink(filePath);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e instanceof Error ? e.message : 'Delete failed' });
  }
});

// Hugging Face repo metadata (proxy to HF API)
app.get('/hf/repo/:repoId', requirePairing, async (req: Request, res: Response) => {
  const repoId = String(req.params.repoId).replace('--', '/');
  if (!validateRepoId(repoId)) {
    return res.status(400).json({ ok: false, error: 'Invalid repository ID' });
  }

  try {
    const res2 = await fetch(`https://huggingface.co/api/models/${repoId}`);
    if (!res2.ok) {
      return res.status(res2.status).json({ ok: false, error: `HF API returned ${res2.status}` });
    }
    const data = await res2.json();
    res.json({ ok: true, repo: data });
  } catch (e) {
    res.status(500).json({ ok: false, error: e instanceof Error ? e.message : 'Failed to fetch repo' });
  }
});

// Start server
async function main() {
  await mkdir(DOWNLOAD_DIR, { recursive: true });

  app.listen(PORT, HOST, () => {
    console.log(`Astheria Companion Service running on http://${HOST}:${PORT}`);
    console.log(`Download directory: ${DOWNLOAD_DIR}`);
    console.log(`Ollama endpoint: ${OLLAMA_BASE}`);
    console.log('');
    console.log('To pair with Astheria:');
    console.log(`  1. Open Astheria in your browser`);
    console.log(`  2. Go to Settings > Connections`);
    console.log(`  3. Click "Connect to Local Companion"`);
    console.log(`  4. Enter the pairing token shown below`);
    console.log('');
    const token = generatePairingToken();
    console.log(`Pairing token: ${token}`);
    console.log(`(expires in ${TOKEN_TTL_MS / 1000} seconds)`);
  });
}

main().catch((e) => {
  console.error('Failed to start companion service:', e);
  process.exit(1);
});