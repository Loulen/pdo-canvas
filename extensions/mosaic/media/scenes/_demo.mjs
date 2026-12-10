// Helpers of the Mosaic scenes. Not a scene: the `_` prefix keeps it out of
// scene discovery. The demo Runs come from the seed (media.config.mjs).

import { NODES } from "../media.config.mjs";

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 1280×720 at 100 % of the UI scale: four panes of ~80 columns, 960×600 once published (the window chrome included). */
export const VIEWPORT = { width: 1280, height: 720 };
export const STORAGE = { "pdo.ui.scale": "100" };
export const PAGE = "/#/ext/mosaic/topbar/end/";

/** The terminal of node `nodeId` of the demo Run `run`, as the screen keeps it (`mosaic.layout`). */
export function terminal(run, nodeId) {
  const node = NODES.find((n) => n.id === nodeId);
  return {
    session: `pdo-${run.id}-${nodeId}-iter-1`,
    kind: "node",
    runId: run.id,
    runName: run.name,
    subject: node.name,
    nodeId,
    iter: 1,
  };
}

/** Off camera: this browser's mosaic holds `panes` before the scene opens the page. */
export async function composeMosaic(ctx, panes) {
  await ctx.goto("/");
  await ctx.page.evaluate((value) => localStorage.setItem("mosaic.layout", value), JSON.stringify(panes));
}

export const panes = (page) => page.locator(".mosaic__pane");
export const pane = (page, title) => page.locator(`.mosaic__pane[aria-label="${title}"]`);

/** Every pane on screen draws its terminal and has printed something. */
export async function waitForTerminals(page, count) {
  await page.waitForFunction(
    (n) => {
      const all = [...document.querySelectorAll(".mosaic__pane")];
      return all.length === n && all.every((p) => p.querySelector(".xterm-rows")?.textContent?.trim());
    },
    count,
    { timeout: 30_000 },
  );
}

/** « Add a terminal », then the row of `title` (« Run › Node »), typing `query` first when given. */
export async function addTerminal(ctx, title, { query } = {}) {
  const { page } = ctx;
  await ctx.click(page.getByRole("button", { name: "Add a terminal", exact: true }).first(), { duration: 450 });
  const row = page.locator(".mosaic-row").filter({ hasText: title });
  await row.waitFor({ timeout: 15_000 });
  if (query) {
    await sleep(200);
    await page.keyboard.type(query, { delay: 90 });
    await sleep(400);
  }
  await ctx.click(row, { duration: 400 });
}
