import { expectTypeOf, test } from "vitest";

test("a broken type expectation fails the typecheck gate", () => {
  expectTypeOf<string>().toEqualTypeOf<number>();
});
