import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { mockApi } from "../mockApi.js";
import { SIGNED_IN_ROUTES, renderApp, signedIn } from "../testUtils.jsx";

const NONE_SAVED = { status: 404, body: { detail: "No measurements saved yet" } };

beforeEach(signedIn);

describe("measurements page", () => {
  it("fills the form with saved measurements", async () => {
    mockApi({
      ...SIGNED_IN_ROUTES,
      "GET /me/measurements": { body: { chest: 96, waist: 84, hip: null } },
    });
    renderApp("/profile");

    expect(await screen.findByLabelText("Chest (cm)")).toHaveValue("96");
    expect(screen.getByLabelText("Waist (cm)")).toHaveValue("84");
    expect(screen.getByLabelText("Hip (cm)")).toHaveValue("");
  });

  it("rejects out-of-range numbers without calling the API", async () => {
    const calls = mockApi({ ...SIGNED_IN_ROUTES, "GET /me/measurements": NONE_SAVED });
    renderApp("/profile");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Chest (cm)"), "9");
    await user.click(screen.getByRole("button", { name: "Save measurements" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Chest must be a number between 20 and 250");
    expect(calls.some((call) => call.key === "PUT /me/measurements")).toBe(false);
  });

  it("requires at least one measurement", async () => {
    mockApi({ ...SIGNED_IN_ROUTES, "GET /me/measurements": NONE_SAVED });
    renderApp("/profile");

    await userEvent.setup().click(await screen.findByRole("button", { name: "Save measurements" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter at least one measurement");
  });

  it("saves parsed numbers and confirms", async () => {
    const calls = mockApi({
      ...SIGNED_IN_ROUTES,
      "GET /me/measurements": NONE_SAVED,
      "PUT /me/measurements": ({ init }) => ({ body: JSON.parse(init.body) }),
    });
    renderApp("/profile");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Chest (cm)"), "96,5"); // a comma decimal is accepted
    await user.type(screen.getByLabelText("Waist (cm)"), "84");
    await user.click(screen.getByRole("button", { name: "Save measurements" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    const put = calls.find((call) => call.key === "PUT /me/measurements");
    expect(JSON.parse(put.init.body)).toEqual({ chest: 96.5, waist: 84, hip: null });
  });

  it("shows an error from the server", async () => {
    mockApi({
      ...SIGNED_IN_ROUTES,
      "GET /me/measurements": NONE_SAVED,
      "PUT /me/measurements": { status: 500, body: { detail: "Database is down" } },
    });
    renderApp("/profile");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Chest (cm)"), "96");
    await user.click(screen.getByRole("button", { name: "Save measurements" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Database is down");
  });
});
