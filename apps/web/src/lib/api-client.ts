// NEXT_PUBLIC_* values are inlined at BUILD time. If NEXT_PUBLIC_API_URL is not
// set in the Vercel project, a production build would otherwise bake in
// "http://localhost:3001" and every API call from the deployed site fails
// (looks like "the app doesn't work"). So in production fall back to the real
// Render URL; only local dev falls back to localhost.
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://gharka-api.onrender.com"
    : "http://localhost:3001");

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type SessionEndedHandler = (reason: "expired" | "suspended") => void;

class ApiClient {
  private baseUrl: string;
  private refreshPromise: Promise<boolean> | null = null;
  private onSessionEnded: SessionEndedHandler | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  // The auth store registers this so a dead session clears app state (user,
  // query cache, socket) instead of just wiping tokens behind its back.
  setSessionEndedHandler(handler: SessionEndedHandler) {
    this.onSessionEnded = handler;
  }

  private getToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("gharka_token");
  }

  private setToken(token: string) {
    localStorage.setItem("gharka_token", token);
  }

  private clearToken() {
    localStorage.removeItem("gharka_token");
    localStorage.removeItem("gharka_refresh");
  }

  private endSession(reason: "expired" | "suspended") {
    this.clearToken();
    if (this.onSessionEnded) {
      this.onSessionEnded(reason);
    } else if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
  }

  private buildUrl(
    path: string,
    params?: Record<string, string | number | boolean | undefined>
  ): string {
    const url = new URL(`${this.baseUrl}${path}`);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      });
    }
    return url.toString();
  }

  private async readError(response: Response): Promise<ApiError> {
    const errorData = await response.json().catch(() => ({
      error: { message: response.statusText },
    }));
    return new ApiError(
      errorData.error?.message || `Request failed: ${response.status}`,
      response.status,
      errorData.error?.code
    );
  }

  private async handleResponse<T>(response: Response, canRetry: boolean): Promise<T> {
    if (response.status === 401 && this.getToken()) {
      if (canRetry && (await this.refreshToken())) {
        throw new Error("RETRY");
      }
      this.endSession("expired");
      throw new ApiError("Your session has expired. Please log in again.", 401);
    }

    if (!response.ok) {
      const error = await this.readError(response);
      if (error.code === "ACCOUNT_SUSPENDED") {
        this.endSession("suspended");
      }
      throw error;
    }

    return response.json();
  }

  private async refreshToken(): Promise<boolean> {
    // Dedupe concurrent refreshes. If several requests 401 at the same time
    // (e.g. a page firing multiple calls after the access token expired), they
    // must share ONE refresh call — otherwise each sends the same refresh
    // token, the server rotates (invalidates) it on the first call, and the
    // rest fail and force a logout.
    if (!this.refreshPromise) {
      this.refreshPromise = this.doRefresh().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }

  private async doRefresh(): Promise<boolean> {
    const refreshToken = localStorage.getItem("gharka_refresh");
    if (!refreshToken) return false;

    try {
      const response = await this.fetchWithTimeout(
        `${this.baseUrl}/api/auth/refresh`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        }
      );

      if (!response.ok) return false;

      const data = await response.json();
      if (data.data?.accessToken) {
        this.setToken(data.data.accessToken);
        if (data.data.refreshToken) {
          localStorage.setItem("gharka_refresh", data.data.refreshToken);
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  private async fetchWithTimeout(
    url: string,
    options: RequestInit,
    timeoutMs = 70000
  ): Promise<Response> {
    // Render's free tier sleeps after ~15 min idle; the first request then
    // waits ~30-60s for a cold start. Allow for that, but never hang forever.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  private normalizeError(error: unknown): Error {
    if (
      error &&
      typeof error === "object" &&
      "name" in error &&
      (error as { name?: string }).name === "AbortError"
    ) {
      return new Error(
        "The server is taking too long to respond — it may be waking up. Please try again in a moment."
      );
    }
    // fetch() throws a TypeError when the host is unreachable (asleep / offline / CORS).
    if (error instanceof TypeError) {
      return new Error(
        "Couldn't reach the server. It may be waking up — please try again in a moment."
      );
    }
    if (error instanceof Error) return error;
    return new Error("Something went wrong. Please try again.");
  }

  private buildHeaders(options: RequestOptions): Record<string, string> {
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string> | undefined),
    };
    // Only declare JSON when there is a body: Fastify rejects an empty body
    // sent with Content-Type: application/json (broke DELETE and the
    // body-less PATCH endpoints such as /toggle and /read).
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    const token = this.getToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    return headers;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { params, ...fetchOptions } = options;
    const url = this.buildUrl(path, params);

    try {
      const response = await this.fetchWithTimeout(url, {
        ...fetchOptions,
        headers: this.buildHeaders(options),
      });

      return await this.handleResponse<T>(response, true);
    } catch (error) {
      if (error instanceof Error && error.message === "RETRY") {
        try {
          const retryResponse = await this.fetchWithTimeout(url, {
            ...fetchOptions,
            headers: this.buildHeaders(options),
          });
          return await this.handleResponse<T>(retryResponse, false);
        } catch (retryError) {
          throw this.normalizeError(retryError);
        }
      }
      throw this.normalizeError(error);
    }
  }

  async get<T>(
    path: string,
    params?: Record<string, string | number | boolean | undefined>
  ): Promise<T> {
    return this.request<T>(path, { method: "GET", params });
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  async patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "PATCH",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  async delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: "DELETE" });
  }

  setAuthTokens(accessToken: string, refreshToken?: string) {
    this.setToken(accessToken);
    if (refreshToken) {
      localStorage.setItem("gharka_refresh", refreshToken);
    }
  }

  getRefreshToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("gharka_refresh");
  }

  logout() {
    this.clearToken();
  }
}

export const api = new ApiClient(API_BASE_URL);
