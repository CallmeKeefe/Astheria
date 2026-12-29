// Astheria Companion Service Client
// Communicates with the local Astheria companion service running on 127.0.0.1:3210

export interface CompanionHealth {
  ok: boolean;
  service: string;
  version: string;
  ollama: {
    connected: boolean;
    version?: string;
    error?: string;
  };
  downloadDir: string;
}

export interface HardwareInfo {
  platform: string;
  cpuModel: string;
  cpuCores: number;
  totalMemoryBytes: number;
  freeMemoryBytes: number;
  totalMemoryGB: number;
  freeMemoryGB: number;
  diskFreeBytes?: number;
  diskFreeGB?: number;
}

export interface DownloadedFile {
  name: string;
  path: string;
  size: number;
}

export interface DownloadProgress {
  status: string;
  downloaded: number;
  total: number;
}

export class CompanionService {
  private baseUrl = 'http://127.0.0.1:3210';
  private pairingToken: string | null = null;

  constructor(baseUrl?: string) {
    if (baseUrl) {
      this.baseUrl = baseUrl;
    }
  }

  // Set pairing token
  public setPairingToken(token: string): void {
    this.pairingToken = token;
  }

  // Check if companion service is running
  public async checkHealth(): Promise<CompanionHealth | null> {
    try {
      const res = await fetch(`${this.baseUrl}/health`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  // Pair with local companion service to get a token
  public async pair(): Promise<{ ok: boolean; token?: string; error?: string }> {
    try {
      const res = await fetch(`${this.baseUrl}/pair`, {
        method: 'POST',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: false, error: data.error || `HTTP ${res.status}` };
      }
      const data = await res.json();
      if (data.ok && data.token) {
        this.pairingToken = data.token;
        return { ok: true, token: data.token };
      }
      return { ok: false, error: 'Invalid response from companion' };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Pairing failed' };
    }
  }

  // Helper: get headers including pairing token if available
  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (this.pairingToken) {
      headers['X-Astheria-Pairing-Token'] = this.pairingToken;
    }
    return headers;
  }

  // Get hardware information
  public async getHardware(): Promise<{ ok: boolean; hardware?: HardwareInfo; error?: string }> {
    try {
      const res = await fetch(`${this.baseUrl}/hardware`, {
        method: 'GET',
        headers: this.getHeaders(),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: false, error: data.error || `HTTP ${res.status}` };
      }
      return await res.json();
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Failed to fetch hardware info' };
    }
  }

  // Download GGUF from Hugging Face via companion
  public async downloadHFModel(
    repoId: string,
    filename: string,
    hfToken?: string
  ): Promise<{ ok: boolean; downloadId?: string; filePath?: string; alreadyExists?: boolean; error?: string }> {
    try {
      const res = await fetch(`${this.baseUrl}/hf/download`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ repoId, filename, hfToken }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: false, error: data.error || `HTTP ${res.status}` };
      }
      return await res.json();
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Download request failed' };
    }
  }

  // Get download progress
  public async getDownloadProgress(downloadId: string): Promise<{ ok: boolean; status?: string; downloaded?: number; total?: number; error?: string }> {
    try {
      const res = await fetch(`${this.baseUrl}/hf/download/${downloadId}/progress`, {
        method: 'GET',
        headers: this.getHeaders(),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: false, error: data.error || `HTTP ${res.status}` };
      }
      return await res.json();
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Progress check failed' };
    }
  }

  // Cancel download
  public async cancelDownload(downloadId: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(`${this.baseUrl}/hf/download/${downloadId}/cancel`, {
        method: 'POST',
        headers: this.getHeaders(),
      });
      if (!res.ok) return { ok: false };
      return await res.json();
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Cancel failed' };
    }
  }

  // Import GGUF file into Ollama
  public async importGGUF(
    filePath: string,
    modelName: string
  ): Promise<{ ok: boolean; modelName?: string; installed?: boolean; error?: string }> {
    try {
      const res = await fetch(`${this.baseUrl}/ollama/import-gguf`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ filePath, modelName }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: false, error: data.error || `HTTP ${res.status}` };
      }
      return await res.json();
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Import failed' };
    }
  }

  // List downloaded files in companion directory
  public async listDownloads(): Promise<{ ok: boolean; files?: DownloadedFile[]; error?: string }> {
    try {
      const res = await fetch(`${this.baseUrl}/hf/downloads`, {
        method: 'GET',
        headers: this.getHeaders(),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: false, error: data.error || `HTTP ${res.status}` };
      }
      return await res.json();
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Failed to list downloads' };
    }
  }
}

export const companionService = new CompanionService();
