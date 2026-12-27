import { expect, test } from "vitest";
import { covered } from "./index.ts";

test("covered returns its text", () => {
  expect(covered()).toBe("a test calls this function");
});
