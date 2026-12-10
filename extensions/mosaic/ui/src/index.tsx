// The screen of the mosaic extension: the page, and the two commands that add
// a terminal to it. `react` and `@pdo/extension-ui` are PDO's own, shared
// through an import map: they are left out of the bundle (see build.mjs).
import {
  Button,
  EmptyState,
  IconButton,
  SessionTerminal,
  nodeLink,
  runLink,
  toast,
  type ExtensionRef,
  type PageShell,
} from "@pdo/extension-ui";
import { useCallback, useEffect, useRef, useState } from "react";

import { AddTerminal } from "./Picker";
import { fetchRun } from "./api";
import { CloseIcon, GridIcon, OpenIcon, TerminalIcon } from "./icons";
import { parseAddPath, requestedSession } from "./model/liveSessions";
import {
  MAX_PANES,
  addPane,
  loadLayout,
  mosaicRows,
  paneTitle,
  refreshPanes,
  removePane,
  saveLayout,
  type TerminalRef,
} from "./model/mosaic";
import { ensureStyles } from "./styles";
import { useLiveRuns } from "./useLiveRuns";

export { openManagerInMosaic, openNodeInMosaic } from "./commands";

interface PageProps {
  extension: ExtensionRef;
  context: { path: string };
  navigate(path: string): void;
  shell: PageShell;
}

export function MosaicPage({ context, navigate, shell }: PageProps) {
  ensureStyles();
  const [panes, setPanes] = useState<TerminalRef[]>(() => loadLayout());
  const [focus, setFocus] = useState<string | null>(null);
  const current = useRef(panes);
  current.current = panes;
  const root = useRef<HTMLDivElement>(null);

  const live = useLiveRuns(panes.map((p) => p.runId));

  const change = useCallback((next: TerminalRef[]) => {
    current.current = next;
    setPanes(next);
    saveLayout(next);
  }, []);

  const add = useCallback(
    (ref: TerminalRef) => {
      const outcome = addPane(current.current, ref);
      if (outcome.focus === null) {
        toast(`The mosaic holds ${MAX_PANES} terminals: remove one first.`, "warning");
        return;
      }
      if (outcome.added) change(outcome.panes);
      setFocus(outcome.focus);
    },
    [change],
  );

  // A Run renamed since: the panes take the fresh identity of what is live.
  useEffect(() => {
    const fresh = refreshPanes(current.current, Object.values(live).flat());
    if (fresh.some((p, i) => paneTitle(p) !== paneTitle(current.current[i]))) change(fresh);
  }, [live, change]);

  // A deep link `add/<run>/…` (the actions on a node and on a Run's canvas):
  // add that terminal, then clear the path so the same link works again.
  const path = context.path;
  const handling = useRef<string | null>(null);
  useEffect(() => {
    const request = parseAddPath(path);
    if (!request || handling.current === path) return;
    handling.current = path;
    fetchRun(request.runId)
      .then((run) => {
        const ref = requestedSession(run, request);
        if (ref) add(ref);
        else toast("That terminal's session is not running.", "warning");
      })
      .catch(() => toast("The Run could not be read.", "error"))
      .finally(() => {
        handling.current = null;
        navigate("");
      });
  }, [path, add, navigate]);

  // The keyboard goes to the pane just added or picked again.
  useEffect(() => {
    if (!focus) return;
    const pane = root.current?.querySelector<HTMLElement>(`[data-session="${CSS.escape(focus)}"]`);
    pane?.querySelector<HTMLElement>("textarea")?.focus();
    setFocus(null);
  }, [focus, panes]);

  useEffect(() => {
    shell.setActions(panes.length > 0 ? <AddTerminal panes={panes} onPick={add} /> : null);
  }, [shell, panes, add]);
  useEffect(() => () => shell.setActions(null), [shell]);

  if (panes.length === 0) {
    return (
      <div className="mosaic__empty">
        <EmptyState icon={GridIcon} action={<AddTerminal panes={panes} onPick={add} tone="primary" align="start" />}>
          No terminal in the mosaic yet.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="mosaic" ref={root}>
      {mosaicRows(panes).map((row) => (
        <div className="mosaic__row" key={row.map((p) => p.session).join("|")}>
          {row.map((pane) => (
            <Pane
              key={pane.session}
              pane={pane}
              ended={hasEnded(pane, live[pane.runId])}
              onRemove={() => change(removePane(current.current, pane.session))}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** A pane's session ended once its Run's live terminals are known and it is not one of them. */
function hasEnded(pane: TerminalRef, liveOfRun: TerminalRef[] | undefined): boolean {
  return liveOfRun !== undefined && !liveOfRun.some((r) => r.session === pane.session);
}

function Pane(props: { pane: TerminalRef; ended: boolean; onRemove: () => void }) {
  const { pane } = props;
  const title = paneTitle(pane);
  const identity = (
    <span className="mosaic__identity" title={`${title}\ntmux session: ${pane.session}`}>
      {title}
    </span>
  );
  const actions = (
    <>
      <IconButton
        icon={OpenIcon}
        size="sm"
        label={pane.kind === "node" ? "Open the node" : "Open the Run"}
        onClick={() => {
          window.location.hash =
            pane.kind === "node" && pane.nodeId ? nodeLink(pane.runId, pane.nodeId, pane.iter) : runLink(pane.runId);
        }}
      />
      <IconButton
        icon={CloseIcon}
        size="sm"
        label="Remove from the mosaic"
        description="The session keeps running."
        onClick={props.onRemove}
      />
    </>
  );

  return (
    <section className="mosaic__pane" data-session={pane.session} aria-label={title}>
      {props.ended ? (
        <>
          <div className="mosaic__ended-bar">
            {identity}
            <span className="mosaic__spacer" />
            {actions}
          </div>
          <div className="mosaic__ended-body">
            <EmptyState icon={TerminalIcon} action={<Button onClick={props.onRemove}>Remove</Button>}>
              This session ended.
            </EmptyState>
          </div>
        </>
      ) : (
        <SessionTerminal session={pane.session} toolbarIdentity={identity} toolbarActions={actions} />
      )}
    </section>
  );
}
