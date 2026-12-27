async function load(): Promise<string> {
  return "loaded";
}

export async function loadOrDefault(): Promise<string> {
  try {
    return load();
  } catch {
    return "default";
  }
}
