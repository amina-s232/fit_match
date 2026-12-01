import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { mockApi } from "./mockApi.js";
import { ME, SIGNED_IN_ROUTES, renderApp, signedIn } from "./testUtils.jsx";

const MEASUREMENTS = { "GET /me/measurements": { body: { chest: 96, waist: 84, hip: null } } };

async function fillAndSubmit(user, buttonName, email = "ana@example.com", password = "correct-horse-battery") {
  await user.type(await screen.findByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: buttonName }));
}

describe("authentication flow", () => {
  it("sends a visitor to the login page", async () => {
    mockApi({});
    renderApp("/");
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
  });

  it("shows the server's message for a wrong password", async () => {
    mockApi({ "POST /auth/login": { status: 401, body: { detail: "Incorrect email or password" } } });
    renderApp("/login");

    await fillAndSubmit(userEvent.setup(), "Log in", "ana@example.com", "wrong-password");

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password");
  });

  it("logs in, keeps the token and lands on the main page", async () => {
    mockApi({
      "POST /auth/login": { body: { access_token: "abc", token_type: "bearer" } },
      ...SIGNED_IN_ROUTES,
      ...MEASUREMENTS,
    });
    renderApp("/login");

    await fillAndSubmit(userEvent.setup(), "Log in");

    expect(await screen.findByRole("heading", { name: "Find my size" })).toBeInTheDocument();
    expect(localStorage.getItem("fitmatch_token")).toBe("abc");
    expect(screen.getByText(ME.email)).toBeInTheDocument();
  });

  it("creates an account and then logs in", async () => {
    const calls = mockApi({
      "POST /auth/register": { status: 201, body: ME },
      "POST /auth/login": { body: { access_token: "abc", token_type: "bearer" } },
      ...SIGNED_IN_ROUTES,
      ...MEASUREMENTS,
    });
    renderApp("/login");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "I need an account" }));
    await fillAndSubmit(user, "Create account");

    expect(await screen.findByRole("heading", { name: "Find my size" })).toBeInTheDocument();
    const keys = calls.map((call) => call.key);
    expect(keys.indexOf("POST /auth/register")).toBeLessThan(keys.indexOf("POST /auth/login"));
  });

  it("returns the user to the page they first asked for", async () => {
    mockApi({
      "POST /auth/login": { body: { access_token: "abc", token_type: "bearer" } },
      ...SIGNED_IN_ROUTES,
      ...MEASUREMENTS,
    });
    renderApp("/profile");

    await fillAndSubmit(userEvent.setup(), "Log in");

    expect(await screen.findByRole("heading", { name: "My measurements" })).toBeInTheDocument();
  });

  it("restores the session from a saved token", async () => {
    signedIn();
    mockApi({ ...SIGNED_IN_ROUTES, ...MEASUREMENTS });
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Find my size" })).toBeInTheDocument();
    expect(screen.getByText(ME.email)).toBeInTheDocument();
  });

  it("signs the user out when the saved token is rejected", async () => {
    signedIn();
    mockApi({ "GET /auth/me": { status: 401, body: { detail: "Invalid or expired token" } } });
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(localStorage.getItem("fitmatch_token")).toBeNull();
  });

  it("logging out returns to the login page and forgets the token", async () => {
    signedIn();
    mockApi({ ...SIGNED_IN_ROUTES, ...MEASUREMENTS });
    renderApp("/");

    await userEvent.setup().click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(localStorage.getItem("fitmatch_token")).toBeNull();
  });
});
