import { it, expect } from "vitest";
import { definition } from "./index";
it("validates pinoy-henyo modes and timer limits", () => {
  expect(
    definition.configSchema.safeParse({ mode: "pairs", timer: 30 }).success,
  ).toBe(true);
  expect(
    definition.configSchema.safeParse({ mode: "unsupported-mode" }).success,
  ).toBe(false);
  expect(
    definition.configSchema.safeParse({ mode: "pairs", timer: -1 }).success,
  ).toBe(false);
});
