import { expect, test } from "vitest";
import { greet } from "./index.ts";

test("greet returns a greeting that contains a typical name", () => {
  expect(greet("world")).toBe("Hello, world!");
});

test("greet accepts a one-character name, the shortest it allows", () => {
  expect(greet("A")).toBe("Hello, A!");
});

test("greet throws when the name is empty", () => {
  expect(() => greet("")).toThrow("name must not be empty");
});
