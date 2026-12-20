const configured = new URL(import.meta.env.VITE_API_BASE_URL === "same-origin"
  ? window.location.origin
  : import.meta.env.VITE_API_BASE_URL || "http://localhost:8000");
const local = ["localhost", "127.0.0.1"];
const localPage = local.includes(window.location.hostname);
const secureApi = configured.protocol === "https:" && !local.includes(configured.hostname);
if (local.includes(configured.hostname) && local.includes(window.location.hostname)) {
  configured.hostname = window.location.hostname;
}
const RAW_BASE_URL = configured.href;
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, status = 0, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

async function parseResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json().catch(() => null) : await response.text().catch(() => null);

  if (!response.ok) {
    const detail =
      (payload && typeof payload === "object" && (payload.detail || payload.message)) ||
      (typeof payload === "string" && payload) ||
      `Request failed with status ${response.status}`;
    const wait = Number(response.headers.get("Retry-After"));
    const message = response.status === 429 && wait > 0
      ? `${detail} Retry in ${wait} seconds.` : detail;
    throw new ApiError(message, response.status, payload);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new ApiError("Invalid response from Eye Vision API.", response.status);
  }
  return payload;
}

async function send(path, options = {}, binary = false) {
  if (!localPage && (window.location.protocol !== "https:" || !secureApi)) {
    throw new ApiError("Eye Vision requires an HTTPS site and a configured HTTPS API.");
  }
  const url = `${API_BASE_URL}${path}`;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(path.startsWith("/analyse/") ? 330000 : 20000),
      ...options,
    });
    if (binary && response.ok) return await response.blob();
    return await parseResponse(response);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error.name === "TimeoutError") throw new ApiError("Request timed out. Check history before resubmitting.", 504);
    throw new ApiError(
      "Unable to reach the Eye Vision backend server. Please verify the API is running.",
      0,
      null
    );
  }
}

let session = null;
let revision = 0;
let renewing;
const listeners = new Set();
export const getUser = () => session?.user ?? null;
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function update(next) {
  revision++;
  session = next;
  listeners.forEach(fn => fn());
}

const events = typeof window !== "undefined" && window.BroadcastChannel
  ? new BroadcastChannel("eye-session") : null;
if (events) events.onmessage = () => update(null);

function auth(action, body) {
  return send("/auth/" + action, {
    method: "POST", credentials: "include",
    headers: { "X-Eye-Request": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const exclusive = fn => navigator.locks ? navigator.locks.request("eye-auth", fn) : fn();

export function signIn({ email, password, full_name }) {
  return exclusive(async () => {
    if (full_name) await auth("register", { email, password, full_name });
    const result = await auth("login", { email, password });
    update(result);
    events?.postMessage("changed");
  });
}

export function signOut() {
  return exclusive(async () => {
    await auth("logout");
    update(null);
    events?.postMessage("changed");
  });
}

export function restore() {
  if (renewing) return renewing;
  const version = revision;
  const previous = getUser();
  renewing = exclusive(async () => {
    if (version !== revision) return;
    try {
      const next = await auth("refresh");
      if (version !== revision) return;
      if (previous && previous.id !== next.user.id) {
        update(null);
        return;
      }
      update(next);
    } catch (err) {
      if (version === revision) update(null);
      if (err.status !== 401) throw err;
    }
  }).finally(() => { renewing = null; });
  return renewing;
}

async function request(path, options = {}, binary = false) {
  const original = session;
  if (!original) throw new ApiError("Please sign in again.", 401);
  const run = () => send(path, {
    ...options, headers: { Authorization: "Bearer " + session.access_token },
  }, binary);
  try {
    return await run();
  } catch (err) {
    if (err.status !== 401) throw err;
    if (session === original) await restore();
    if (getUser()?.id !== original.user.id) throw err;
    return run();
  }
}

export function fetchImage(path) {
  if (!/^\/uploads\/[a-z0-9]+\.(png|jpg)$/i.test(path)) {
    return Promise.reject(new ApiError("Invalid image path."));
  }
  return request(path, {}, true);
}

export async function fetchApiRoot() {
  const root = await send("/", { signal: AbortSignal.timeout(5000) });
  if (root.app !== "eye-vision") throw new ApiError("Unexpected API server.");
  return root;
}

export async function analyseSingleImage(file) {
  const formData = new FormData();
  formData.append("file", file);
  return request("/analyse/", {
    method: "POST",
    body: formData,
  });
}

export async function analyseBatchImages(files) {
  const formData = new FormData();
  files.forEach((file) => {
    formData.append("files", file);
  });
  return request("/analyse/batch", {
    method: "POST",
    body: formData,
  });
}

export async function fetchAnalyses({
  limit = 20,
  offset = 0,
  search = "",
  severity = "",
  sort = "newest",
} = {}) {
  const params = new URLSearchParams();
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  params.set("sort", sort);
  if (search && search.trim()) params.set("search", search.trim());
  if (severity && severity.trim()) params.set("severity", severity.trim());

  return request(`/analyses?${params.toString()}`);
}

export async function fetchAnalysisById(analysisId) {
  if (!analysisId) {
    throw new ApiError("Analysis ID is required.", 400);
  }
  return request(`/analyses/${encodeURIComponent(analysisId)}`);
}
