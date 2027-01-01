import type { ExerciseInfo, SessionState, SourceMode } from "../types/workout";

async function parseError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    return data.detail || data.error || `Server error (${res.status})`;
  } catch {
    return `Server error (${res.status})`;
  }
}

export async function probeServerExercises(timeoutMs = 1200): Promise<ExerciseInfo[] | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch("/api/exercises", { signal: controller.signal });
    const contentType = res.headers.get("content-type") || "";
    if (!res.ok || !contentType.includes("application/json")) return null;
    const data = await res.json();
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchSessionState(): Promise<SessionState> {
  const res = await fetch("/api/session/state");
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function startWorkout(exercise: string, source: SourceMode): Promise<void> {
  const res = await fetch("/api/session/start", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ exercise, source }),
  });
  if (!res.ok) throw new Error(await parseError(res));
}

export async function stopWorkout(): Promise<void> {
  const res = await fetch("/api/session/stop", { method: "POST" });
  if (!res.ok) throw new Error(await parseError(res));
}

export async function resetWorkout(): Promise<void> {
  const res = await fetch("/api/session/reset", { method: "POST" });
  if (!res.ok) throw new Error(await parseError(res));
}

export function getStateWebSocketUrl(): string {
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws/state`;
}

export function getVideoStreamUrl(streamKey: number): string {
  return `/api/video/stream?k=${streamKey}`;
}
