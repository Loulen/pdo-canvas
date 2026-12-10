import { describe, expect, it } from "vitest";

import {
  LAYOUT_KEY,
  MAX_PANES,
  addPane,
  canAddPane,
  loadLayout,
  mosaicRows,
  paneTitle,
  refreshPanes,
  removePane,
  saveLayout,
  type TerminalRef,
} from "./mosaic";

function node(n: number, runName: string | null = "Billing"): TerminalRef {
  return {
    session: `pdo-run-n${n}-iter-1`,
    kind: "node",
    runId: "run",
    runName,
    subject: `node ${n}`,
    nodeId: `n${n}`,
    iter: 1,
  };
}

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("paneTitle", () => {
  it("names the Run, then what runs inside it", () => {
    expect(paneTitle(node(1))).toBe("Billing › node 1");
  });

  it("falls back to the subject for a nameless Run", () => {
    expect(paneTitle(node(1, null))).toBe("node 1");
    expect(paneTitle(node(1, "  "))).toBe("node 1");
  });
});

describe("addPane", () => {
  it("adds a pane and gives it the keyboard", () => {
    const out = addPane([node(1)], node(2));
    expect(out.added).toBe(true);
    expect(out.panes.map((p) => p.session)).toEqual([node(1).session, node(2).session]);
    expect(out.focus).toBe(node(2).session);
  });

  it("focuses a session already shown instead of opening it twice", () => {
    const panes = [node(1), node(2)];
    const out = addPane(panes, node(1));
    expect(out.added).toBe(false);
    expect(out.panes).toBe(panes);
    expect(out.focus).toBe(node(1).session);
  });

  it("refuses a fifth pane", () => {
    const panes = [node(1), node(2), node(3), node(4)];
    const out = addPane(panes, node(5));
    expect(out).toEqual({ panes, focus: null, added: false });
    expect(canAddPane(panes)).toBe(false);
    expect(canAddPane(panes.slice(1))).toBe(true);
  });
});

describe("removePane", () => {
  it("takes the pane out of the view", () => {
    expect(removePane([node(1), node(2)], node(1).session)).toEqual([node(2)]);
  });
});

describe("mosaicRows", () => {
  it("keeps one row up to three panes", () => {
    expect(mosaicRows([1])).toEqual([[1]]);
    expect(mosaicRows([1, 2, 3])).toEqual([[1, 2, 3]]);
  });

  it("makes two rows of two at four", () => {
    expect(mosaicRows([1, 2, 3, 4])).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });
});

describe("refreshPanes", () => {
  it("takes the fresh identity of a session still live", () => {
    const renamed = { ...node(1), runName: "Billing v2" };
    expect(refreshPanes([node(1), node(2)], [renamed])).toEqual([renamed, node(2)]);
  });
});

describe("the layout this browser remembers", () => {
  it("round-trips, an empty mosaic included", () => {
    const storage = memoryStorage();
    saveLayout([node(1), node(2)], storage);
    expect(loadLayout(storage)).toEqual([node(1), node(2)]);
    saveLayout([], storage);
    expect(loadLayout(storage)).toEqual([]);
  });

  it("is empty without storage, without an entry or with a corrupt one", () => {
    expect(loadLayout(null)).toEqual([]);
    expect(loadLayout(memoryStorage())).toEqual([]);
    expect(loadLayout(memoryStorage({ [LAYOUT_KEY]: "{not json" }))).toEqual([]);
    expect(loadLayout(memoryStorage({ [LAYOUT_KEY]: '{"a":1}' }))).toEqual([]);
  });

  it("drops what is no terminal, a session listed twice and anything past the cap", () => {
    const stored = [node(1), { session: "" }, node(1), node(2), node(3), node(4), node(5)];
    const panes = loadLayout(memoryStorage({ [LAYOUT_KEY]: JSON.stringify(stored) }));
    expect(panes.map((p) => p.nodeId)).toEqual(["n1", "n2", "n3", "n4"]);
    expect(panes).toHaveLength(MAX_PANES);
  });

  it("never throws when storage refuses the write", () => {
    const storage = memoryStorage();
    storage.setItem = () => {
      throw new Error("quota");
    };
    expect(() => saveLayout([node(1)], storage)).not.toThrow();
  });
});
