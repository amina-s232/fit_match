import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { mockApi } from "../mockApi.js";
import { SIGNED_IN_ROUTES, renderApp, signedIn } from "../testUtils.jsx";

const MEASUREMENTS = { "GET /me/measurements": { body: { chest: 98, waist: 84, hip: null } } };
const NONE_SAVED = { "GET /me/measurements": { status: 404, body: { detail: "No measurements saved yet" } } };

const CHART = {
  id: 7,
  source_site: "siteA",
  created_at: "2026-11-30T10:00:00Z",
  chart: {
    garment_type: "shirt",
    unit: "cm",
    measurement_basis: "body",
    fit_type: "unknown",
    sizes: [
      { label: "S", measurements: { chest: 92, waist: 78 } },
      { label: "M", measurements: { chest: 98, waist: 84 } },
    ],
  },
};

const RECOMMENDATION = {
  id: 1,
  chart_id: 7,
  recommended_size: "M",
  confidence: "high",
  reasons: ["Chest: the chart lists 98 cm for M and you measure 98 cm."],
  created_at: "2026-11-30T10:01:00Z",
};

const pngFile = () => new File(["x"], "chart.png", { type: "image/png" });

beforeEach(signedIn);

describe("find my size page", () => {
  it("warns when no measurements are saved and blocks the recommendation", async () => {
    mockApi({ ...SIGNED_IN_ROUTES, ...NONE_SAVED, "POST /charts": { status: 201, body: CHART } });
    renderApp("/");
    const user = userEvent.setup();

    expect(await screen.findByText(/have not saved your measurements/)).toBeInTheDocument();

    await user.upload(screen.getByLabelText("Size chart image"), pngFile());
    await user.click(screen.getByRole("button", { name: "Read the chart" }));

    expect(await screen.findByRole("button", { name: "Get my size" })).toBeDisabled();
  });

  it("reads a chart, shows it for checking, then recommends a size", async () => {
    const calls = mockApi({
      ...SIGNED_IN_ROUTES,
      ...MEASUREMENTS,
      "POST /charts": { status: 201, body: CHART },
      "POST /charts/7/recommend": { status: 201, body: RECOMMENDATION },
    });
    renderApp("/");
    const user = userEvent.setup();

    const file = pngFile();
    await user.upload(await screen.findByLabelText("Size chart image"), file);
    expect(screen.getByAltText("Preview of the chosen size chart")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Shop name (optional)"), "siteA");
    await user.click(screen.getByRole("button", { name: "Read the chart" }));

    // The extracted chart is shown so the user can verify it.
    const table = await screen.findByRole("table");
    expect(table).toHaveTextContent("shirt · cm · body measurements");
    expect(table).toHaveTextContent("98");

    const upload = calls.find((call) => call.key === "POST /charts");
    expect(upload.init.body.get("file")).toBe(file);
    expect(upload.init.body.get("source_site")).toBe("siteA");

    await user.click(screen.getByRole("button", { name: "Get my size" }));

    expect(await screen.findByRole("heading", { name: "Order size M" })).toBeInTheDocument();
    expect(screen.getByText("High confidence")).toBeInTheDocument();
    expect(screen.getByText(/the chart lists 98 cm for M/)).toBeInTheDocument();
  });

  it("asks for a file before reading", async () => {
    mockApi({ ...SIGNED_IN_ROUTES, ...MEASUREMENTS });
    renderApp("/");

    await userEvent.setup().click(await screen.findByRole("button", { name: "Read the chart" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a size chart image first");
  });

  it("rejects a non-image file in the browser", async () => {
    const calls = mockApi({ ...SIGNED_IN_ROUTES, ...MEASUREMENTS });
    renderApp("/");
    // applyAccept: false lets the test pick a file the file dialog would normally hide.
    const user = userEvent.setup({ applyAccept: false });

    await user.upload(await screen.findByLabelText("Size chart image"), new File(["hi"], "notes.txt", { type: "text/plain" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a PNG, JPEG or WebP image");
    expect(calls.some((call) => call.key === "POST /charts")).toBe(false);
  });

  it("rejects an oversized image in the browser", async () => {
    mockApi({ ...SIGNED_IN_ROUTES, ...MEASUREMENTS });
    renderApp("/");
    const big = pngFile();
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });

    await userEvent.setup().upload(await screen.findByLabelText("Size chart image"), big);

    expect(await screen.findByRole("alert")).toHaveTextContent("larger than 5 MB");
  });

  it("shows the server's message when the chart cannot be read", async () => {
    mockApi({
      ...SIGNED_IN_ROUTES,
      ...MEASUREMENTS,
      "POST /charts": { status: 422, body: { detail: "Could not read a size chart from that image" } },
    });
    renderApp("/");
    const user = userEvent.setup();

    await user.upload(await screen.findByLabelText("Size chart image"), pngFile());
    await user.click(screen.getByRole("button", { name: "Read the chart" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not read a size chart");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows a cautious headline for a low-confidence result", async () => {
    mockApi({
      ...SIGNED_IN_ROUTES,
      ...MEASUREMENTS,
      "POST /charts": { status: 201, body: CHART },
      "POST /charts/7/recommend": {
        status: 201,
        body: { ...RECOMMENDATION, confidence: "low", reasons: ["No size fits well. L is the closest."] },
      },
    });
    renderApp("/");
    const user = userEvent.setup();

    await user.upload(await screen.findByLabelText("Size chart image"), pngFile());
    await user.click(screen.getByRole("button", { name: "Read the chart" }));
    await user.click(await screen.findByRole("button", { name: "Get my size" }));

    expect(await screen.findByRole("heading", { name: /Read the reasons before you order/ })).toBeInTheDocument();
    expect(screen.getByText("Low confidence")).toBeInTheDocument();
  });
});
