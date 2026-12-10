/**
 * The live terminals « Add a terminal » offers: every session one can show in
 * a pane, from any Run.
 *
 * The daemon has no list of tmux sessions (`GET /sessions` answers counts), so
 * the list is read off the Runs: each live Run's detail names its nodes whose
 * current iteration is running or awaiting the user, and says whether its
 * Manager session exists (`has_manager`). A Run's shell is not listed: nothing
 * says whether it is open, and opening it to find out would create it.
 *
 * The shapes below are the fields this reads of `GET /runs` and
 * `GET /runs/<id>`, nothing more.
 */

import type { TerminalRef } from "./mosaic";

export interface RunListEntry {
  run_id: string;
  status: string;
}

export interface RunNode {
  node_id: string;
  status: string;
  iter: number;
}

export interface RunDetail {
  run_id: string;
  name?: string | null;
  has_manager?: boolean;
  node_defs?: { id: string; name?: string | null }[];
  nodes?: Record<string, RunNode>;
}

/** A Run in these states may have a session up. */
const LIVE_RUN_STATUSES: ReadonlySet<string> = new Set([
  "running",
  "awaiting_user",
  "paused",
  "waiting_for_runner",
  "preparing",
]);

/** A node in these states has its session up. */
const LIVE_NODE_STATUSES: ReadonlySet<string> = new Set(["running", "awaiting_user"]);

export function isLiveRun(status: string): boolean {
  return LIVE_RUN_STATUSES.has(status);
}

export function nodeSessionName(runId: string, nodeId: string, iter: number): string {
  return `pdo-${runId}-${nodeId}-iter-${iter}`;
}

export function managerSessionName(runId: string): string {
  return `pdo-mgr-${runId}`;
}

/** The live terminals of one Run: its Manager first, then its nodes, in graph order. */
export function liveSessionsOfRun(run: RunDetail): TerminalRef[] {
  const runName = run.name?.trim() || null;
  const refs: TerminalRef[] = [];
  if (run.has_manager) {
    refs.push({
      session: managerSessionName(run.run_id),
      kind: "manager",
      runId: run.run_id,
      runName,
      subject: "Manager",
    });
  }
  const order = new Map((run.node_defs ?? []).map((d, i) => [d.id, i]));
  const nodes = Object.values(run.nodes ?? {})
    .filter((n) => LIVE_NODE_STATUSES.has(n.status))
    .sort(
      (a, b) =>
        (order.get(a.node_id) ?? Number.MAX_SAFE_INTEGER) -
          (order.get(b.node_id) ?? Number.MAX_SAFE_INTEGER) || a.node_id.localeCompare(b.node_id),
    );
  for (const node of nodes) {
    const name = run.node_defs?.find((d) => d.id === node.node_id)?.name;
    refs.push({
      session: nodeSessionName(run.run_id, node.node_id, node.iter),
      kind: "node",
      runId: run.run_id,
      runName,
      subject: name?.trim() || node.node_id,
      nodeId: node.node_id,
      iter: node.iter,
    });
  }
  return refs;
}

export interface LiveSessionSources {
  fetchRuns: () => Promise<RunListEntry[]>;
  fetchRun: (runId: string) => Promise<RunDetail>;
}

/**
 * Every live terminal of every live Run. A Run whose detail cannot be read is
 * left out rather than failing the whole list; the list itself failing throws.
 */
export async function collectLiveSessions(sources: LiveSessionSources): Promise<TerminalRef[]> {
  const runs = (await sources.fetchRuns()).filter((r) => isLiveRun(r.status));
  const details = await Promise.allSettled(runs.map((r) => sources.fetchRun(r.run_id)));
  return details.flatMap((d) => (d.status === "fulfilled" ? liveSessionsOfRun(d.value) : []));
}

/**
 * The search of the picker: every word of the query must appear in the Run's
 * name, the subject (node name, « Manager ») or the node's id, case- and
 * accent-insensitive.
 */
export function searchSessions(refs: TerminalRef[], query: string): TerminalRef[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return refs;
  return refs.filter((r) => {
    const haystack = fold(`${r.runName ?? ""} ${r.subject} ${r.nodeId ?? ""}`);
    return words.every((w) => haystack.includes(w));
  });
}

function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * What a deep link asks the page to add: `add/<run>/node/<node>` or
 * `add/<run>/manager`. `null` for any other path.
 */
export type AddRequest = { runId: string; kind: "manager" } | { runId: string; kind: "node"; nodeId: string };

export function addPath(request: AddRequest): string {
  const run = encodeURIComponent(request.runId);
  return request.kind === "manager"
    ? `add/${run}/manager`
    : `add/${run}/node/${encodeURIComponent(request.nodeId)}`;
}

export function parseAddPath(path: string): AddRequest | null {
  const parts = path.split("/").filter(Boolean).map(safeDecode);
  if (parts[0] !== "add" || !parts[1]) return null;
  if (parts.length === 3 && parts[2] === "manager") return { runId: parts[1], kind: "manager" };
  if (parts.length === 4 && parts[2] === "node" && parts[3]) {
    return { runId: parts[1], kind: "node", nodeId: parts[3] };
  }
  return null;
}

function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

/** The terminal of `run` an {@link AddRequest} names, when its session is up. */
export function requestedSession(run: RunDetail, request: AddRequest): TerminalRef | null {
  const live = liveSessionsOfRun(run);
  return (
    live.find((r) =>
      request.kind === "manager" ? r.kind === "manager" : r.kind === "node" && r.nodeId === request.nodeId,
    ) ?? null
  );
}
