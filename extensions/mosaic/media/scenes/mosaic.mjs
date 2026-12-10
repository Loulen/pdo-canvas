// Scene « Four terminals side by side » (the hero and the first row). Mosaic
// is opened from the top bar, and four live terminals of two Runs are added
// one by one until the 2×2 grid shows.
//
//   a — the first terminal is found by typing in the search (the published one).
//   b — every terminal is picked straight from the list.

import { STORAGE, VIEWPORT, addTerminal, sleep, waitForTerminals } from "./_demo.mjs";

const title = (run, node) => `${run.name} › ${node}`;

async function play(ctx, { search }) {
  const { page } = ctx;
  const [first, second] = ctx.instance.demo.runs;
  await ctx.goto("/");
  await page.getByRole("button", { name: "Mosaic", exact: true }).waitFor({ timeout: 30_000 });
  await ctx.hold(600);
  await ctx.keep(async () => {
    await ctx.click(page.getByRole("button", { name: "Mosaic", exact: true }));
    await page.getByText("No terminal in the mosaic yet.").waitFor();
    await sleep(400);
  });
  // Each addition is kept; the beat a terminal takes to connect is cut.
  const additions = [
    [title(first, "Implementer"), search ? { query: "impl" } : {}],
    [title(first, "Tests"), {}],
    [title(second, "Implementer"), {}],
    [title(second, "Reviewer"), {}],
  ];
  for (const [index, [name, options]] of additions.entries()) {
    await ctx.keep(async () => {
      await addTerminal(ctx, name, options);
      await page.locator(".mosaic__pane").nth(index).waitFor();
      await sleep(250);
    });
    await waitForTerminals(page, index + 1);
    await ctx.hold(300);
  }
  ctx.mark("four-panes", { before: 0, after: 0 });
  await ctx.moveTo({ x: VIEWPORT.width * 0.5, y: VIEWPORT.height * 0.62 }, { duration: 500 });
  await ctx.hold(2400);
}

export default {
  name: "mosaic",
  title: "Four terminals side by side",
  live: [],
  variants: [
    {
      id: "a",
      label: "Top bar, search, then four terminals of two Runs",
      viewport: VIEWPORT,
      localStorage: STORAGE,
      markers: ["four-panes"],
      play: (ctx) => play(ctx, { search: true }),
    },
    {
      id: "b",
      label: "Top bar, then four terminals picked from the list",
      viewport: VIEWPORT,
      localStorage: STORAGE,
      markers: ["four-panes"],
      play: (ctx) => play(ctx, { search: false }),
    },
  ],
};
