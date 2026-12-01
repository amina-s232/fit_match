import { vi } from "vitest";

function respond(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

// Replaces fetch with a tiny fake server. Routes are keyed like "GET /auth/me".
// A route is { status, body } or a function that returns one.
// Returns the list of calls made, so tests can check what was sent.
export function mockApi(routes) {
  const calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, init = {}) => {
      const { pathname } = new URL(url);
      const key = `${(init.method || "GET").toUpperCase()} ${pathname}`;
      calls.push({ key, url, init });
      const handler = routes[key];
      const reply = typeof handler === "function" ? handler({ url, init }) : handler;
      if (!reply) return respond(404, { detail: `Unexpected request: ${key}` });
      return respond(reply.status ?? 200, reply.body ?? null);
    }),
  );
  return calls;
}