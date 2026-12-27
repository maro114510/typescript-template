import { expect, test } from "vitest";

test("a failing test outside src that no run reaches", () => {
  expect(1).toBe(2);
});
