/**
 * Centralized API Configuration & Server Health Heartbeat
 * Uses relative same-origin `/api/*` routes on standalone VPS Node.js server
 * (or custom VITE_API_BASE_URL if explicitly set).
 */

export const RENDER_BACKEND_URL = '';

/**
 * Resolves full API URL for a given endpoint.
 * Defaults to same-origin relative path so custom VPS domains and IPs work seamlessly.
 */
export const getApiUrl = (endpoint: string): string => {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  const envBase =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
      ? String(import.meta.env.VITE_API_BASE_URL).trim().replace(/\/+$/, '')
      : '';

  if (envBase) {
    return `${envBase}${cleanEndpoint}`;
  }

  return cleanEndpoint;
};

/**
 * Background Health Heartbeat Manager
 * Sends periodic background ping requests to verify standalone server availability.
 */
class ServerHealthManager {
  private intervalId: any = null;
  private isWarmedUp: boolean = false;
  private pingIntervalMs: number = 8 * 60 * 1000;

  public start() {
    if (typeof window === 'undefined') return;

    this.ping();

    if (!this.intervalId) {
      this.intervalId = setInterval(() => {
        this.ping();
      }, this.pingIntervalMs);
    }
  }

  public async ping(): Promise<boolean> {
    try {
      const pingUrl = getApiUrl('/api/health');
      const response = await fetch(pingUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
      });
      if (response.ok) {
        this.isWarmedUp = true;
        return true;
      }
    } catch {
      // Background ping silently absorbs transient network hiccups
    }
    return false;
  }

  public stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  public getStatus() {
    return {
      isWarmedUp: this.isWarmedUp,
      backendUrl: typeof window !== 'undefined' ? window.location.origin : '',
    };
  }
}

export const renderKeepAlive = new ServerHealthManager();
