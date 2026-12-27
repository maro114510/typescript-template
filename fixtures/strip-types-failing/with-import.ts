import { join } from "node:path";

function decorate(_target: unknown, _context: ClassDecoratorContext): void {}

@decorate
export class Decorated {
  readonly path: string = join("a", "b");
}
