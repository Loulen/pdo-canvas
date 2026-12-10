// The two reads of the core the screen makes, same-origin: the Runs, and one
// Run's detail. An answer that is not a success throws with its status.
import type { RunDetail, RunListEntry } from "./model/liveSessions";

export class HttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new HttpError(response.status);
  return (await response.json()) as T;
}

export function fetchRuns(): Promise<RunListEntry[]> {
  return getJson<RunListEntry[]>("/runs");
}

export function fetchRun(runId: string): Promise<RunDetail> {
  return getJson<RunDetail>(`/runs/${encodeURIComponent(runId)}`);
}
