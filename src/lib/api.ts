import { File, UploadType } from "expo-file-system";
import * as SecureStore from "expo-secure-store";

const BASE = process.env.EXPO_PUBLIC_API_URL ?? "";
const REFRESH_KEY = "fw_refresh_token";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly retryAfterSeconds?: number,
    readonly fields?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Envelope<T> = { data?: T; error?: { code: string; message: string; fields?: { path: string; message: string }[] } };

/** Session state lives here (memory) so the API client works outside React. */
let accessToken: string | null = null;
let onSignedOut: (() => void) | null = null;
let inflightRefresh: Promise<boolean> | null = null;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};
export const bindSignedOut = (handler: () => void) => {
  onSignedOut = handler;
};

export const saveRefreshToken = (token: string) => SecureStore.setItemAsync(REFRESH_KEY, token);
export const readRefreshToken = () => SecureStore.getItemAsync(REFRESH_KEY);
export const clearRefreshToken = () => SecureStore.deleteItemAsync(REFRESH_KEY);

/** A request that gets no answer for this long is reported as a network problem instead of waiting for the OS. */
const REQUEST_TIMEOUT_MS = 15_000;
/** Photo checks run an AI model on the server and may legitimately take a couple of minutes. */
const UPLOAD_TIMEOUT_MS = 130_000;

/** `fetch` with a deadline. An expired deadline rejects, like any dropped connection. */
async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Every request says it comes from the app; the server accepts that in place of a browser Origin. */
const baseHeaders = { "Content-Type": "application/json", "X-Fernwood-Client": "app" } as const;

async function parse<T>(response: Response): Promise<T> {
  const text = await response.text();
  // 202/204 answers carry no body: success without data.
  if (response.ok && text === "") return undefined as T;
  let body: Envelope<T> | null = null;
  try {
    body = JSON.parse(text) as Envelope<T>;
  } catch {
    body = null;
  }
  if (!response.ok || !body || body.data === undefined) {
    const retry = Number(response.headers.get("retry-after")) || undefined;
    throw new ApiError(
      response.status,
      body?.error?.code ?? "request_failed",
      body?.error?.message ?? "Something went wrong. Please try again.",
      retry,
      body?.error?.fields,
    );
  }
  return body.data;
}

/** Calls that need no session (sign-in steps, forgot password). */
export async function publicRequest<T>(path: string, method: "GET" | "POST", json?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetchWithTimeout(`${BASE}${path}`, {
      method,
      headers: baseHeaders,
      ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
    });
  } catch {
    throw new ApiError(0, "network_error", "Network problem. Check your connection and try again.");
  }
  return parse<T>(response);
}

/** Exchanges the stored refresh token for a new access token (single flight, so parallel calls share one). */
export function refreshAccessToken(): Promise<boolean> {
  inflightRefresh ??= (async () => {
    try {
      const token = await readRefreshToken();
      if (!token) return false;
      const result = await publicRequest<{ accessToken: string; refreshToken?: string }>(
        "/api/mobile/auth/refresh",
        "POST",
        { refreshToken: token },
      );
      accessToken = result.accessToken;
      if (result.refreshToken) await saveRefreshToken(result.refreshToken);
      return true;
    } catch (error) {
      // Only a rejected token ends the session; a dropped connection must not sign anyone out.
      if (error instanceof ApiError && error.status === 401) {
        accessToken = null;
        await clearRefreshToken();
        onSignedOut?.();
      }
      return false;
    } finally {
      inflightRefresh = null;
    }
  })();
  return inflightRefresh;
}

/** Authenticated call: Bearer on every request; on 401 refresh once and retry. */
export async function apiRequest<T>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; json?: unknown; form?: FormData } = {},
): Promise<T> {
  const attempt = async () => {
    // A multipart upload sets its own Content-Type (with the boundary), so only the app marker is sent then.
    const base = options.form ? { "X-Fernwood-Client": "app" } : baseHeaders;
    return fetchWithTimeout(
      `${BASE}${path}`,
      {
        method: options.method ?? "GET",
        headers: { ...base, ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
        ...(options.json !== undefined ? { body: JSON.stringify(options.json) } : {}),
        ...(options.form ? { body: options.form } : {}),
      },
      options.form ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS,
    );
  };
  // Android sometimes drops the first request on a connection the server already closed. Reads and photo uploads
  // (which the server limits per person anyway) are tried once more before a network problem is reported.
  const retryable = (options.method ?? "GET") === "GET" || Boolean(options.form);
  const send = async () => {
    try {
      return await attempt();
    } catch {
      if (!retryable) throw new ApiError(0, "network_error", "Network problem. Check your connection and try again.");
      await new Promise((resolve) => setTimeout(resolve, 700));
      try {
        return await attempt();
      } catch {
        throw new ApiError(0, "network_error", "Network problem. Check your connection and try again.");
      }
    }
  };
  if (!accessToken && !(await refreshAccessToken())) {
    throw new ApiError(401, "unauthorized", "Please sign in.");
  }
  let response = await send();
  if (response.status === 401 && (await refreshAccessToken())) response = await send();
  return parse<T>(response);
}

/**
 * Uploads a local file as multipart through the phone's native networking. React Native's FormData file parts can
 * fail with "Network request failed" on Android before a single byte reaches the server; this does not.
 * Same session rules as `apiRequest`: Bearer token, one refresh-and-retry on 401, one retry on a dropped connection.
 */
export async function apiUpload<T>(
  path: string,
  fileUri: string,
  options: { fieldName: string; mimeType: string; parameters?: Record<string, string> },
): Promise<T> {
  const attempt = async (): Promise<Response> => {
    try {
      const result = await new File(fileUri).upload(`${BASE}${path}`, {
        httpMethod: "POST",
        uploadType: UploadType.MULTIPART,
        fieldName: options.fieldName,
        mimeType: options.mimeType,
        parameters: options.parameters ?? {},
        headers: { "X-Fernwood-Client": "app", ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      });
      return new Response(result.body, { status: result.status });
    } catch {
      throw new ApiError(0, "network_error", "Network problem. Check your connection and try again.");
    }
  };
  const send = async () => {
    try {
      return await attempt();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 700));
      return attempt();
    }
  };
  if (!accessToken && !(await refreshAccessToken())) {
    throw new ApiError(401, "unauthorized", "Please sign in.");
  }
  let response = await send();
  if (response.status === 401 && (await refreshAccessToken())) response = await send();
  return parse<T>(response);
}
