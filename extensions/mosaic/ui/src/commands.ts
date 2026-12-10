// The commands behind the two actions: each follows a deep link to the page,
// which reads the terminal to add off its path (model/liveSessions.ts).
import { addPath, type AddRequest } from "./model/liveSessions";

interface CommandContext {
  run?: { id: string } | null;
  entity?: { kind: string; id: string } | null;
}

interface CommandHost {
  notify(message: string, kind?: "info" | "error"): void;
  open(link: string): void;
}

const PAGE = "#/ext/mosaic/topbar/end/";

function open(host: CommandHost, request: AddRequest): void {
  host.open(PAGE + addPath(request));
}

/** `node/toolbar`: the terminal of the node on screen, at its current iteration. */
export function openNodeInMosaic(context: CommandContext, host: CommandHost): void {
  if (!context.run || context.entity?.kind !== "node") {
    host.notify("No node to open in Mosaic.", "error");
    return;
  }
  open(host, { runId: context.run.id, kind: "node", nodeId: context.entity.id });
}

/** `run/toolbar`: the Manager's terminal of the Run on the canvas. */
export function openManagerInMosaic(context: CommandContext, host: CommandHost): void {
  if (!context.run) {
    host.notify("No Run to open in Mosaic.", "error");
    return;
  }
  open(host, { runId: context.run.id, kind: "manager" });
}
