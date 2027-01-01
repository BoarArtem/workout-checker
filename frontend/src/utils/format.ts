export function pluralize(count: number, [singular, plural]: [string, string]): string {
  return count === 1 ? singular : plural;
}

export function formatDuration(seconds: number): string {
  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}
