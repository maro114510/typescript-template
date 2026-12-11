export function greet(name: string): string {
  if (name === "") {
    throw new Error("name must not be empty");
  }
  return `Hello, ${name}!`;
}
