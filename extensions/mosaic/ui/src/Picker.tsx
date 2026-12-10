// « Add a terminal »: every live terminal of every live Run, searched by the
// Run's name or the node's. The list is read each time the panel opens.
import { Button, EmptyState, Popover, TextInput } from "@pdo/extension-ui";
import { useEffect, useState } from "react";

import { fetchRun, fetchRuns } from "./api";
import { PlusIcon, TerminalIcon } from "./icons";
import { collectLiveSessions, searchSessions } from "./model/liveSessions";
import { MAX_PANES, canAddPane, paneTitle, type TerminalRef } from "./model/mosaic";

export function AddTerminal(props: {
  panes: TerminalRef[];
  onPick: (ref: TerminalRef) => void;
  tone?: "default" | "primary";
  /** Which edge of the button the panel hangs from. */
  align?: "start" | "end";
}) {
  const full = !canAddPane(props.panes);
  return (
    <Popover
      label="Add a terminal"
      align={props.align ?? "end"}
      trigger={({ toggle }) => (
        <Button
          icon={PlusIcon}
          tone={props.tone ?? "default"}
          onClick={toggle}
          disabledReason={full ? `The mosaic holds ${MAX_PANES} terminals: remove one first.` : undefined}
        >
          Add a terminal
        </Button>
      )}
    >
      {(close) => (
        <SessionList
          panes={props.panes}
          onPick={(ref) => {
            close();
            props.onPick(ref);
          }}
        />
      )}
    </Popover>
  );
}

type Loaded = { state: "loading" } | { state: "failed" } | { state: "ready"; refs: TerminalRef[] };

function SessionList(props: { panes: TerminalRef[]; onPick: (ref: TerminalRef) => void }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  const [query, setQuery] = useState("");

  useEffect(() => {
    let current = true;
    collectLiveSessions({ fetchRuns, fetchRun }).then(
      (refs) => current && setLoaded({ state: "ready", refs }),
      () => current && setLoaded({ state: "failed" }),
    );
    return () => {
      current = false;
    };
  }, []);

  const shown = new Set(props.panes.map((p) => p.session));
  const matches = loaded.state === "ready" ? searchSessions(loaded.refs, query) : [];

  return (
    <div style={{ width: 340, display: "flex", flexDirection: "column", gap: "var(--g-2)", padding: "var(--g-2)" }}>
      <TextInput
        autoFocus
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search a Run or a node"
        aria-label="Search a Run or a node"
      />
      {loaded.state === "loading" && (
        <EmptyState icon={TerminalIcon} layout="row" spin>
          Reading the live terminals…
        </EmptyState>
      )}
      {loaded.state === "failed" && (
        <EmptyState icon={TerminalIcon} layout="row">
          The Runs could not be read.
        </EmptyState>
      )}
      {loaded.state === "ready" && matches.length === 0 && (
        <EmptyState icon={TerminalIcon} layout="row">
          {loaded.refs.length === 0 ? "No live terminal." : "No terminal matches."}
        </EmptyState>
      )}
      {matches.length > 0 && (
        <ul
          style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 320, overflowY: "auto" }}
          aria-label="Live terminals"
        >
          {matches.map((ref) => (
            <li key={ref.session}>
              <button
                type="button"
                className="mosaic-row"
                title={ref.session}
                onClick={() => props.onPick(ref)}
              >
                <span className="mosaic-row__title">{paneTitle(ref)}</span>
                {shown.has(ref.session) && <span className="mosaic-row__hint">shown</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
