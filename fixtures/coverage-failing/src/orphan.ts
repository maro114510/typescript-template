export function orphan(value: number): string {
  if (value < 0) {
    return "negative";
  }
  return "not negative";
}
