const KEY = "tablas:recents";
const MAX = 40;

export function getRecents(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string").slice(0, MAX);
  } catch {
    return [];
  }
}

export function rememberTable(id: string): void {
  const next = [id, ...getRecents().filter((item) => item !== id)].slice(0, MAX);
  localStorage.setItem(KEY, JSON.stringify(next));
}

export function forgetTable(id: string): void {
  localStorage.setItem(KEY, JSON.stringify(getRecents().filter((item) => item !== id)));
}
