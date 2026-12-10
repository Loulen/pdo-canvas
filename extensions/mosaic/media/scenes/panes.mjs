// Scene « Remove a pane, stop nothing » (third row). In a mosaic of four, ✕
// takes a pane out and the grid reflows; then a node's session ends (it is
// killed from the command line, off the screen) and its pane says so, with a
// button to remove it.
//
// Both variants end a node of the third demo Run, which no other scene shows,
// each its own: the instance is shared by the two.
//
//   a — ✕ first, then the session that ends (the published one).
//   b — the session ends first, then its pane is removed.

import { PAGE, STORAGE, VIEWPORT, composeMosaic, pane, sleep, terminal, waitForTerminals } from "./_demo.mjs";

const remove = (page, title) => pane(page, title).getByRole("button", { name: "Remove from the mosaic", exact: true });

async function open(ctx, ending) {
  const { page } = ctx;
  const [first, second, third] = ctx.instance.demo.runs;
  await composeMosaic(ctx, [terminal(first, "implementer"), terminal(first, "tests"), terminal(second, "reviewer"), terminal(third, ending)]);
  await ctx.goto(PAGE);
  await waitForTerminals(page, 4);
  await sleep(1200);
  return { first, second, third };
}

async function endSession(ctx, run, nodeId) {
  await ctx.instance.exec("pdo", ["node", "kill", run.id, nodeId]);
  await ctx.page.getByText("This session ended.").waitFor({ timeout: 20_000 });
}

export default {
  name: "panes",
  title: "Remove a pane, stop nothing",
  live: [],
  variants: [
    {
      id: "a",
      label: "✕ on a pane, then a session that ends",
      viewport: VIEWPORT,
      localStorage: STORAGE,
      markers: ["removed", "ended"],
      async play(ctx) {
        const { page } = ctx;
        const { first, third } = await open(ctx, "reviewer");
        await ctx.hold(1200);
        await ctx.keep(async () => {
          await ctx.click(remove(page, `${first.name} › Tests`));
          await waitForTerminals(page, 3);
        });
        ctx.mark("removed", { before: 0, after: 1600 });
        await sleep(1700);
        await endSession(ctx, third, "reviewer");
        ctx.mark("ended", { before: 500, after: 0 });
        await ctx.keep(async () => {
          await ctx.hover(pane(page, `${third.name} › Reviewer`).getByRole("button", { name: "Remove", exact: true }), { pause: 300 });
        });
        await ctx.hold(2600);
      },
    },
    {
      id: "b",
      label: "A session ends, then its pane is removed",
      viewport: VIEWPORT,
      localStorage: STORAGE,
      markers: ["ended", "removed"],
      async play(ctx) {
        const { page } = ctx;
        const { third } = await open(ctx, "tests");
        await ctx.hold(1200);
        await endSession(ctx, third, "tests");
        ctx.mark("ended", { before: 500, after: 1500 });
        await sleep(1600);
        await ctx.keep(async () => {
          await ctx.click(pane(page, `${third.name} › Tests`).getByRole("button", { name: "Remove", exact: true }));
          await waitForTerminals(page, 3);
        });
        ctx.mark("removed", { before: 0, after: 0 });
        await ctx.moveTo({ x: VIEWPORT.width * 0.5, y: VIEWPORT.height * 0.7 }, { duration: 500 });
        await ctx.hold(2600);
      },
    },
  ],
};
