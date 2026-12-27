async function load(): Promise<string> {
  return "loaded";
}

export async function reload(): Promise<string> {
  return await load();
}
