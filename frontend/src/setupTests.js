import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";

// jsdom has no object URLs, which the upload preview uses.
URL.createObjectURL = vi.fn(() => "blob:test-preview");
URL.revokeObjectURL = vi.fn();

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});
