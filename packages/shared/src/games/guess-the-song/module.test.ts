import { it, expect } from "vitest";
import { definition } from "./index";
it("validates guess-the-song modes and timer limits", () => {
  expect(
    definition.configSchema.safeParse({ mode: "title", timer: 30 }).success,
  ).toBe(true);
  expect(
    definition.configSchema.safeParse({ mode: "unsupported-mode" }).success,
  ).toBe(false);
  expect(
    definition.configSchema.safeParse({ mode: "title", timer: -1 }).success,
  ).toBe(false);
});
