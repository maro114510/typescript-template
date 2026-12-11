import { expectTypeOf, test } from "vitest";

test("a broken type expectation fails the type test gate", () => {
  expectTypeOf<string>().toEqualTypeOf<number>();
});
