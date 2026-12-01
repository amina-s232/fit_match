// Every call to the backend goes through this file.

const BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");
const TOKEN_KEY = "fitmatch_token";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 0 means the server could not be reached
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be blocked by browser settings. The user just has to log in again.
  }
}

let unauthorizedHandler = null;

// The auth provider registers a function here that logs the user out.
export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
}

// FastAPI sends errors as { detail: "text" } or, for validation errors,
// { detail: [{ loc: [...], msg: "..." }] }. Turn both into one readable string.
function messageFrom(detail, status) {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc.filter((p) => p !== "body").join(".") : "";
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .join("; ");
  }
  return `Request failed (${status})`;
}

async function request(path, { method = "GET", body, form, auth = true } = {}) {
  const headers = {};
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (form) {
    // URLSearchParams and FormData: the browser sets the right Content-Type itself.
    payload = form;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Is the API running?");
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Empty or non-JSON body.
  }

  if (!response.ok) {
    // A 401 on a protected call means the token is bad or expired.
    if (response.status === 401 && auth && unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(response.status, messageFrom(data?.detail, response.status));
  }
  return data;
}

export const register = (email, password) =>
  request("/auth/register", { method: "POST", body: { email, password }, auth: false });

export async function login(email, password) {
  // The OAuth2 login endpoint expects a form, and calls the email field "username".
  const form = new URLSearchParams({ username: email, password });
  const data = await request("/auth/login", { method: "POST", form, auth: false });
  return data.access_token;
}

export const getMe = () => request("/auth/me");

export async function getMeasurements() {
  try {
    return await request("/me/measurements");
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null; // none saved yet
    throw error;
  }
}

export const saveMeasurements = (measurements) =>
  request("/me/measurements", { method: "PUT", body: measurements });

export function uploadChart(file, sourceSite) {
  const form = new FormData();
  form.append("file", file);
  if (sourceSite) form.append("source_site", sourceSite);
  return request("/charts", { method: "POST", form });
}

export const recommend = (chartId) => request(`/charts/${chartId}/recommend`, { method: "POST" });

export const listRecommendations = (limit = 10, offset = 0) =>
  request(`/recommendations?limit=${limit}&offset=${offset}`);
