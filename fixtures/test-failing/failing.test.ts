import { expect, test } from "vitest";

test("a failing assertion fails the test gate", () => {
  expect(1).toBe(2);
});
