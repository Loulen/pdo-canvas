/**
 * The mosaic: up to four panes, each showing one live terminal of any Run.
 *
 * The pane rules live here, free of React: the dedupe, the cap, the layout and
 * what this browser remembers. The page only renders them.
 *
 * - Adding a session already shown **focuses** its pane instead of opening it
 *   twice: two panes on one session would fight over its tmux size.
 * - The composition belongs to the browser (`localStorage`): several people
 *   share an instance, and one person's mosaic never shows up for another.
 */

/** Four panes: two side by side, three in columns, four in a 2×2 grid. */
export const MAX_PANES = 4;

export type TerminalKind = "node" | "manager";

/** A terminal one can show in a pane: which tmux session, and what it is. */
export interface TerminalRef {
  session: string;
  kind: TerminalKind;
  runId: string;
  runName: string | null;
  /** The node's name, or « Manager ». */
  subject: string;
  /** The node and its iteration, for a node's terminal. */
  nodeId?: string;
  iter?: number;
}

export const IDENTITY_SEPARATOR = " › ";

/** « Run › subject », the identity every pane shows; the subject alone for a nameless Run. */
export function paneTitle(ref: TerminalRef): string {
  const run = ref.runName?.trim();
  return run ? `${run}${IDENTITY_SEPARATOR}${ref.subject}` : ref.subject;
}

export interface AddOutcome {
  /** The panes after the gesture (unchanged when nothing was added). */
  panes: TerminalRef[];
  /** The session whose pane gets the keyboard, or `null` when refused. */
  focus: string | null;
  added: boolean;
}

/**
 * Adds `ref` as a pane. A session already shown is not opened again: its pane
 * is focused. Past {@link MAX_PANES} nothing is added.
 */
export function addPane(panes: TerminalRef[], ref: TerminalRef): AddOutcome {
  if (panes.some((p) => p.session === ref.session)) return { panes, focus: ref.session, added: false };
  if (!canAddPane(panes)) return { panes, focus: null, added: false };
  return { panes: [...panes, ref], focus: ref.session, added: true };
}

/** The ✕ of a pane: out of the view. Nothing is stopped, the session runs on. */
export function removePane(panes: TerminalRef[], session: string): TerminalRef[] {
  return panes.filter((p) => p.session !== session);
}

/** Can one more pane join? */
export function canAddPane(panes: TerminalRef[]): boolean {
  return panes.length < MAX_PANES;
}

/** The rows of the grid: one row up to three panes, two rows of two at four. */
export function mosaicRows<T>(panes: T[]): T[][] {
  if (panes.length <= 3) return [panes];
  return [panes.slice(0, 2), panes.slice(2, MAX_PANES)];
}

/**
 * The panes with the fresh identity of those `live` still knows (a Run renamed
 * since). A pane `live` does not know keeps what it showed.
 */
export function refreshPanes(panes: TerminalRef[], live: TerminalRef[]): TerminalRef[] {
  const bySession = new Map(live.map((r) => [r.session, r]));
  return panes.map((p) => bySession.get(p.session) ?? p);
}

// --- what this browser remembers ---------------------------------------------

export const LAYOUT_KEY = "mosaic.layout";

function defaultStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isTerminalRef(v: unknown): v is TerminalRef {
  if (typeof v !== "object" || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.session === "string" &&
    o.session !== "" &&
    (o.kind === "node" || o.kind === "manager") &&
    typeof o.runId === "string" &&
    (o.runName === null || typeof o.runName === "string") &&
    typeof o.subject === "string" &&
    (o.nodeId === undefined || typeof o.nodeId === "string") &&
    (o.iter === undefined || typeof o.iter === "number")
  );
}

/**
 * Remembers `panes` as this browser's mosaic, an empty one included. Storage
 * unavailable (private mode, quota): nothing remembered, never a throw.
 */
export function saveLayout(panes: TerminalRef[], storage: Storage | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(LAYOUT_KEY, JSON.stringify(panes.slice(0, MAX_PANES)));
  } catch {
    // Not remembered: the mosaic itself still works.
  }
}

/** This browser's mosaic; empty when there is none or it cannot be read. */
export function loadLayout(storage: Storage | null = defaultStorage()): TerminalRef[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(LAYOUT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const panes: TerminalRef[] = [];
    for (const ref of parsed.filter(isTerminalRef)) {
      if (panes.length < MAX_PANES && !panes.some((p) => p.session === ref.session)) panes.push(ref);
    }
    return panes;
  } catch {
    return [];
  }
}
