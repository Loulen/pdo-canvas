// What the Runs of the panes on screen have live, kept current: read when a
// Run joins the mosaic, again at each of its events on `/ws` (a node that
// ends, a new iteration), at each reconnection, and every 30 s as a net.
import { openProbedSocket } from "@pdo/extension-ui";
import { useCallback, useEffect, useRef, useState } from "react";

import { HttpError, fetchRun } from "./api";
import { liveSessionsOfRun } from "./model/liveSessions";
import type { TerminalRef } from "./model/mosaic";

/** Per Run: its live terminals, once known. A Run that is gone has none. */
export type LiveByRun = Record<string, TerminalRef[]>;

const EVENT_DELAY_MS = 400;
const NET_MS = 30_000;

export function useLiveRuns(runIds: string[]): LiveByRun {
  const [live, setLive] = useState<LiveByRun>({});
  const key = [...new Set(runIds)].sort().join("\n");
  const shown = useRef<Set<string>>(new Set());
  shown.current = new Set(key ? key.split("\n") : []);

  const refresh = useCallback((runId: string) => {
    fetchRun(runId).then(
      (run) => setLive((prev) => ({ ...prev, [runId]: liveSessionsOfRun(run) })),
      (error: unknown) => {
        // A Run that no longer exists has no session; any other failure
        // (offline, a refusal) says nothing: keep what was known.
        if (error instanceof HttpError && error.status === 404) setLive((prev) => ({ ...prev, [runId]: [] }));
      },
    );
  }, []);

  // A Run that joins the mosaic is read at once.
  useEffect(() => {
    for (const runId of shown.current) refresh(runId);
  }, [key, refresh]);

  useEffect(() => {
    const timers = new Map<string, number>();
    const refreshAll = () => {
      for (const runId of shown.current) refresh(runId);
    };
    const later = (runId: string) => {
      if (timers.has(runId)) return;
      timers.set(
        runId,
        window.setTimeout(() => {
          timers.delete(runId);
          refresh(runId);
        }, EVENT_DELAY_MS),
      );
    };

    const socket = openProbedSocket("/ws", { reconnect: "after-drop" });
    const offMessage = socket.onMessage((data) => {
      if (typeof data !== "string") return;
      const runId = eventRunId(data);
      if (runId === RESYNC) refreshAll();
      else if (runId && shown.current.has(runId)) later(runId);
    });
    const offState = socket.onState((state) => {
      if (state === "ouvert") refreshAll();
    });
    const net = window.setInterval(refreshAll, NET_MS);

    return () => {
      offMessage();
      offState();
      socket.close();
      window.clearInterval(net);
      for (const timer of timers.values()) window.clearTimeout(timer);
    };
  }, [refresh]);

  return live;
}

const RESYNC = Symbol("resync");

/** The Run a `/ws` frame is about, `RESYNC` for a resync, `null` otherwise. */
function eventRunId(data: string): string | typeof RESYNC | null {
  try {
    const frame = JSON.parse(data) as { type?: unknown; run_id?: unknown; event?: { run_id?: unknown } };
    if (frame.type === "resync") return RESYNC;
    const runId = frame.event?.run_id ?? frame.run_id;
    return typeof runId === "string" ? runId : null;
  } catch {
    return null;
  }
}
