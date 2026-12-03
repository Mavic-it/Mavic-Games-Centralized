import { it, expect } from "vitest";
import { definition } from "./index";
it("validates sing-it-guess-it modes and timer limits", () => {
  expect(
    definition.configSchema.safeParse({ mode: "sing", timer: 30 }).success,
  ).toBe(true);
  expect(
    definition.configSchema.safeParse({ mode: "unsupported-mode" }).success,
  ).toBe(false);
  expect(
    definition.configSchema.safeParse({ mode: "sing", timer: -1 }).success,
  ).toBe(false);
});
