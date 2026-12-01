import { afterEach, describe, expect, it, vi } from "vitest";

import * as api from "./api";
import { mockApi } from "./mockApi.js";

afterEach(() => api.onUnauthorized(null));

describe("api client", () => {
  it("logs in with a form body and returns the token", async () => {
    const calls = mockApi({ "POST /auth/login": { body: { access_token: "abc", token_type: "bearer" } } });

    expect(await api.login("ana@example.com", "secret-pass")).toBe("abc");

    const { init } = calls[0];
    expect(init.body).toBeInstanceOf(URLSearchParams);
    expect(init.body.get("username")).toBe("ana@example.com");
    expect(init.body.get("password")).toBe("secret-pass");
    expect(init.headers["Content-Type"]).toBeUndefined(); // the browser sets it for forms
  });

  it("sends the saved token on protected calls only", async () => {
    localStorage.setItem("fitmatch_token", "test-token");
    const calls = mockApi({
      "GET /auth/me": { body: { id: 1, email: "ana@example.com" } },
      "POST /auth/register": { status: 201, body: { id: 2, email: "ben@example.com" } },
    });

    await api.getMe();
    await api.register("ben@example.com", "secret-pass");

    expect(calls[0].init.headers.Authorization).toBe("Bearer test-token");
    expect(calls[1].init.headers.Authorization).toBeUndefined();
  });

  it("uploads a file as FormData without setting Content-Type", async () => {
    const calls = mockApi({ "POST /charts": { status: 201, body: { id: 7 } } });
    const file = new File(["x"], "chart.png", { type: "image/png" });

    await api.uploadChart(file, "siteA");

    const { init } = calls[0];
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.body.get("file")).toBe(file);
    expect(init.body.get("source_site")).toBe("siteA");
    expect(init.headers["Content-Type"]).toBeUndefined(); // needed for the multipart boundary
  });

  it("turns FastAPI validation errors into one readable message", async () => {
    mockApi({
      "PUT /me/measurements": {
        status: 422,
        body: { detail: [{ loc: ["body", "chest"], msg: "Input should be greater than 20" }] },
      },
    });

    await expect(api.saveMeasurements({ chest: 5 })).rejects.toThrow(
      "chest: Input should be greater than 20",
    );
  });

  it("uses the detail text of plain errors", async () => {
    mockApi({ "GET /auth/me": { status: 500, body: { detail: "Database is down" } } });
    await expect(api.getMe()).rejects.toThrow("Database is down");
  });

  it("logs out on 401 for protected calls but not for a wrong password", async () => {
    const handler = vi.fn();
    api.onUnauthorized(handler);
    mockApi({
      "GET /auth/me": { status: 401, body: { detail: "Invalid or expired token" } },
      "POST /auth/login": { status: 401, body: { detail: "Incorrect email or password" } },
    });

    await expect(api.getMe()).rejects.toThrow();
    expect(handler).toHaveBeenCalledTimes(1);

    await expect(api.login("a@example.com", "wrong-pass")).rejects.toThrow("Incorrect email or password");
    expect(handler).toHaveBeenCalledTimes(1); // unchanged
  });

  it("reports an unreachable server with status 0", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(api.getMe()).rejects.toMatchObject({ status: 0 });
  });

  it("treats 404 on measurements as none saved", async () => {
    mockApi({ "GET /me/measurements": { status: 404, body: { detail: "No measurements saved yet" } } });
    expect(await api.getMeasurements()).toBeNull();
  });
});