import { describe, expect, it } from "vitest";

import {
  addPath,
  collectLiveSessions,
  isLiveRun,
  liveSessionsOfRun,
  parseAddPath,
  requestedSession,
  searchSessions,
  type RunDetail,
} from "./liveSessions";

const run: RunDetail = {
  run_id: "20261209-172541-ab7e56b",
  name: " Facturation été ",
  has_manager: true,
  node_defs: [
    { id: "plan", name: "Plan" },
    { id: "build", name: null },
    { id: "review", name: "Review" },
  ],
  nodes: {
    review: { node_id: "review", status: "awaiting_user", iter: 2 },
    plan: { node_id: "plan", status: "completed", iter: 1 },
    build: { node_id: "build", status: "running", iter: 1 },
  },
};

describe("liveSessionsOfRun", () => {
  it("lists the Manager first, then the nodes whose session is up, in graph order", () => {
    expect(liveSessionsOfRun(run)).toEqual([
      {
        session: "pdo-mgr-20261209-172541-ab7e56b",
        kind: "manager",
        runId: run.run_id,
        runName: "Facturation été",
        subject: "Manager",
      },
      {
        session: "pdo-20261209-172541-ab7e56b-build-iter-1",
        kind: "node",
        runId: run.run_id,
        runName: "Facturation été",
        subject: "build",
        nodeId: "build",
        iter: 1,
      },
      {
        session: "pdo-20261209-172541-ab7e56b-review-iter-2",
        kind: "node",
        runId: run.run_id,
        runName: "Facturation été",
        subject: "Review",
        nodeId: "review",
        iter: 2,
      },
    ]);
  });

  it("lists nothing for a Run with no Manager and no live node", () => {
    expect(liveSessionsOfRun({ run_id: "r", nodes: { a: { node_id: "a", status: "completed", iter: 1 } } })).toEqual(
      [],
    );
  });
});

describe("collectLiveSessions", () => {
  it("reads the live Runs only and leaves out a Run whose detail cannot be read", async () => {
    const asked: string[] = [];
    const refs = await collectLiveSessions({
      fetchRuns: async () => [
        { run_id: run.run_id, status: "running" },
        { run_id: "done", status: "completed" },
        { run_id: "broken", status: "awaiting_user" },
      ],
      fetchRun: async (id) => {
        asked.push(id);
        if (id === "broken") throw new Error("403");
        return run;
      },
    });
    expect(asked).toEqual([run.run_id, "broken"]);
    expect(refs).toHaveLength(3);
  });

  it("throws when the list itself cannot be read", async () => {
    await expect(
      collectLiveSessions({
        fetchRuns: async () => {
          throw new Error("offline");
        },
        fetchRun: async () => run,
      }),
    ).rejects.toThrow("offline");
  });
});

describe("isLiveRun", () => {
  it("holds for a Run that may have a session up", () => {
    expect(["running", "awaiting_user", "paused", "preparing"].every(isLiveRun)).toBe(true);
    expect(["completed", "failed", "archived"].some(isLiveRun)).toBe(false);
  });
});

describe("searchSessions", () => {
  const refs = liveSessionsOfRun(run);

  it("returns everything for an empty query", () => {
    expect(searchSessions(refs, "  ")).toBe(refs);
  });

  it("matches every word, in the Run's name or the subject, without case or accents", () => {
    expect(searchSessions(refs, "ETE review").map((r) => r.subject)).toEqual(["Review"]);
    expect(searchSessions(refs, "facturation").length).toBe(3);
    expect(searchSessions(refs, "facturation hiver")).toEqual([]);
  });

  it("matches a node's id", () => {
    expect(searchSessions(refs, "build").map((r) => r.nodeId)).toEqual(["build"]);
  });
});

describe("the add request of a deep link", () => {
  it("round-trips a node and a Manager", () => {
    const node = { runId: run.run_id, kind: "node", nodeId: "a/b c" } as const;
    expect(parseAddPath(addPath(node))).toEqual(node);
    const manager = { runId: run.run_id, kind: "manager" } as const;
    expect(parseAddPath(addPath(manager))).toEqual(manager);
  });

  it("is null for any other path", () => {
    expect(parseAddPath("")).toBeNull();
    expect(parseAddPath("add")).toBeNull();
    expect(parseAddPath("add/run/node")).toBeNull();
    expect(parseAddPath("other/run/manager")).toBeNull();
  });

  it("finds the terminal it names when its session is up", () => {
    expect(requestedSession(run, { runId: run.run_id, kind: "manager" })?.kind).toBe("manager");
    expect(requestedSession(run, { runId: run.run_id, kind: "node", nodeId: "review" })?.iter).toBe(2);
    expect(requestedSession(run, { runId: run.run_id, kind: "node", nodeId: "plan" })).toBeNull();
  });
});
