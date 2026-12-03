import { it, expect } from "vitest";
import { definition } from "./index";
it("validates name-the-tune modes and timer limits", () => {
  expect(
    definition.configSchema.safeParse({ mode: "soundtrack", timer: 30 })
      .success,
  ).toBe(true);
  expect(
    definition.configSchema.safeParse({ mode: "unsupported-mode" }).success,
  ).toBe(false);
  expect(
    definition.configSchema.safeParse({ mode: "soundtrack", timer: -1 })
      .success,
  ).toBe(false);
});
