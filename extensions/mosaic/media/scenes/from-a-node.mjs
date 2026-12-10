// Scene « From a node » (second row). On a Run's canvas, a running node is
// selected; the picture zooms on the toolbar of its detail, where « Open in
// Mosaic » is clicked, then zooms back out as the mosaic opens with the node's
// terminal next to the two this browser already kept there.
//
// The zoom is made in the filmed page: a scale of `<body>`, eased, anchored on
// the window's top right corner (where the node's detail and its toolbar are).
// The tool's cursor is drawn outside `<body>`, so it stays on the real pointer.
// The scale is removed before the final hold: the mosaic is laid out and
// measured unzoomed.
//
// A zoom repaints the whole picture at each frame, which weighs on a GIF: the
// scene is kept short, and ends on a brief hold (the tool freezes the last
// frame up to its 8 s).
//
//   a — the node is already selected when the scene starts (the published one).
//   b — the node is selected on camera first.

import { STORAGE, VIEWPORT, composeMosaic, sleep, terminal, waitForTerminals } from "./_demo.mjs";

const ZOOM_MS = 420;

/** Scale `<body>` to `scale` around the top right corner, eased; `1` zooms back out. */
async function zoom(page, scale) {
  await page.evaluate(
    ({ scale, ms }) => {
      const style = document.body.style;
      style.transformOrigin = "100% 0";
      style.transition = `transform ${ms}ms cubic-bezier(0.4, 0, 0.2, 1)`;
      style.transform = scale === 1 ? "none" : `scale(${scale})`;
    },
    { scale, ms: ZOOM_MS },
  );
  await sleep(ZOOM_MS + 120);
}

/** Leave nothing of the zoom on the page. */
async function clearZoom(page) {
  await page.evaluate(() => {
    for (const property of ["transform", "transition", "transform-origin"]) document.body.style.removeProperty(property);
    window.dispatchEvent(new Event("resize"));
  });
}

const SCALE = 2.3;

async function play(ctx, { selectOnCamera }) {
  const { page } = ctx;
  const [first, second] = ctx.instance.demo.runs;
  await composeMosaic(ctx, [terminal(first, "implementer"), terminal(first, "tests")]);
  await ctx.goto(`/#/runs/${second.id}`);
  const node = page.locator(".react-flow__node").filter({ hasText: "Tests" }).first();
  const open = page.getByRole("button", { name: "Open in Mosaic", exact: true });
  await node.waitFor({ timeout: 30_000 });
  await sleep(1500);
  if (selectOnCamera) {
    await ctx.hold(500);
    await ctx.keep(async () => {
      await ctx.click(node);
      await open.waitFor({ timeout: 15_000 });
      await sleep(600);
    });
  } else {
    await ctx.click(node);
    await open.waitFor({ timeout: 15_000 });
    await sleep(1200);
    await ctx.hold(900);
  }
  await ctx.keep(async () => {
    await zoom(page, SCALE);
    // The button's box is read after the zoom: the pointer lands on it as drawn.
    await ctx.hover(open, { duration: 650, pause: 800 });
    await ctx.click(open, { duration: 1 });
    await sleep(180);
    await zoom(page, 1);
    await clearZoom(page);
    await waitForTerminals(page, 3);
  });
  ctx.mark("node-in-mosaic", { before: 0, after: 0 });
  await ctx.moveTo({ x: VIEWPORT.width * 0.5, y: VIEWPORT.height * 0.7 }, { duration: 450 });
  await ctx.hold(1000);
}

export default {
  name: "from-a-node",
  title: "From a node",
  live: [],
  variants: [
    {
      id: "a",
      label: "A selected node: zoom on its toolbar, click, zoom out on the mosaic",
      viewport: VIEWPORT,
      localStorage: STORAGE,
      markers: ["node-in-mosaic"],
      play: (ctx) => play(ctx, { selectOnCamera: false }),
    },
    {
      id: "b",
      label: "The node is selected on camera, then the same zoom",
      viewport: VIEWPORT,
      localStorage: STORAGE,
      markers: ["node-in-mosaic"],
      play: (ctx) => play(ctx, { selectOnCamera: true }),
    },
  ],
};
