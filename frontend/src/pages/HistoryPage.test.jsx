import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { mockApi } from "../mockApi.js";
import { SIGNED_IN_ROUTES, renderApp, signedIn } from "../testUtils.jsx";

const item = (id) => ({
  id,
  chart_id: id + 100,
  recommended_size: "M",
  confidence: "high",
  reasons: [`Reason for item ${id}`],
  created_at: "2026-11-30T10:00:00Z",
});

beforeEach(signedIn);

describe("history page", () => {
  it("shows an empty state with a link back", async () => {
    mockApi({ ...SIGNED_IN_ROUTES, "GET /recommendations": { body: [] } });
    renderApp("/history");

    expect(await screen.findByText(/Nothing here yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Check a size chart" })).toBeInTheDocument();
  });

  it("lists recommendations and loads more pages", async () => {
    const firstPage = Array.from({ length: 10 }, (_, index) => item(index + 1));
    const secondPage = [item(11), item(12)];
    const calls = mockApi({
      ...SIGNED_IN_ROUTES,
      "GET /recommendations": ({ url }) => ({
        body: new URL(url).searchParams.get("offset") === "0" ? firstPage : secondPage,
      }),
    });
    renderApp("/history");
    const user = userEvent.setup();

    expect(await screen.findAllByText(/Chart #/)).toHaveLength(10);
    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findAllByText(/Chart #/)).toHaveLength(12);
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();

    const offsets = calls.filter((c) => c.key === "GET /recommendations").map((c) => new URL(c.url).searchParams.get("offset"));
    expect(offsets).toEqual(["0", "10"]);
  });

  it("shows an error when loading fails", async () => {
    mockApi({ ...SIGNED_IN_ROUTES, "GET /recommendations": { status: 500, body: { detail: "Database is down" } } });
    renderApp("/history");

    expect(await screen.findByRole("alert")).toHaveTextContent("Database is down");
  });
});
