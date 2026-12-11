import { expectTypeOf, test } from "vitest";
import { greet } from "./index.ts";

test("greet takes one string name", () => {
  expectTypeOf(greet).parameters.toEqualTypeOf<[name: string]>();
});

test("greet returns a string", () => {
  expectTypeOf(greet).returns.toEqualTypeOf<string>();
});

test("greet rejects a name that is not a string", () => {
  // @ts-expect-error a number is not a name
  greet(42);
});
