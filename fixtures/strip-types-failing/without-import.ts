function decorate(_target: unknown, _context: ClassDecoratorContext): void {}

@decorate
class Decorated {
  readonly path: string = "a/b";
}
