# The animations of the Mosaic README

The GIFs and posters of [`../README.md`](../README.md) (`../docs/assets/readme/<scene>.gif` and
`.jpg`) are filmed by the core's own tool, `make readme-media`, called from a checkout of
[PDO](https://github.com/Loulen/prompt-driven-orchestrator) with this folder's config
(`scripts/readme-media/README.md` there, « From another repo »). Nothing of the tool is copied here.

```
media/
  media.config.mjs    the binary, the scenes, the fixture, the seed
  scenes/             one file per scene, two variants each (`_demo.mjs` is their helper)
  selection.txt       which variant of each scene is published
  fixture/
    storefront/       the repository the demo Runs work in
    pipelines/        the demo pipeline, `ship-feature`: three nodes started together
    demo-agent        the stand-in harness
    descriptors.yaml  its declaration (`~/.pdo/harnesses/descriptors.yaml` of the demo HOME)
```

## No agent is played

The nodes of the demo pipeline are pinned to `demo-agent`, a shell script declared as a harness on
the demo instance only. It is no agent: it prints, line by line and for ever, the kind of output a
node's terminal shows (edits, a test run, a review pass, by node), so the filmed terminals are live.
No account, no token, and the scenes declare `live: []`: no credential is copied.

The seed installs Mosaic from the build (`dist/mosaic`), creates the Project « Storefront » and
launches three Runs, nine live terminals, before anything is filmed.

## Record

Prerequisites: those of the tool (Node.js 22.13+, `ffmpeg` with `ffprobe`, `tmux`, `git`,
Playwright's Chromium in the core checkout), a `pdo` binary of the PDO you film on, and a build of
the extension.

```bash
# once: the extension, and the tool
make build                                    # at the root of this repository: dist/mosaic/
git clone --depth 1 --branch v<tag> https://github.com/Loulen/prompt-driven-orchestrator ../pdo-core
(cd ../pdo-core/frontend && pnpm install && pnpm exec playwright install chromium)

# record both variants of every scene into extensions/mosaic/.readme-media/ (not versioned)
export PDO_BINARY=/absolute/path/to/pdo
make -C ../pdo-core readme-media CONFIG=$PWD/extensions/mosaic/media/media.config.mjs
make -C ../pdo-core readme-media CONFIG=$PWD/extensions/mosaic/media/media.config.mjs SCENE=panes   # one scene

# pick a variant per scene in selection.txt, then publish into extensions/mosaic/docs/assets/readme/
make -C ../pdo-core readme-media-publish CONFIG=$PWD/extensions/mosaic/media/media.config.mjs
```

| Variable | What | Default |
|---|---|---|
| `PDO_BINARY` | the PDO binary the demo instance runs | a `pdo` put or linked in this folder (`media/pdo`, not versioned) |
| `MOSAIC_DIST` | the built extension the demo instance installs, relative to this folder or absolute | `../../../dist/mosaic` |

The executable in `dist/mosaic` embeds the screen: rebuild (`make build`) after a change to the
screen, or the film shows the old one.

## The scenes

| Scene | What it films | Published |
|---|---|---|
| `mosaic` | Mosaic opened from the top bar, then four terminals of two Runs added until the 2×2 grid shows. a: the first one found by typing in the search; b: all picked from the list | a |
| `from-a-node` | a Run's canvas with a running node selected: the picture zooms (×2.3, in the page: a scale of `<body>`) on the toolbar of the node's detail, **Open in Mosaic** is clicked, and it zooms back out on the mosaic, where the terminal joins two others. a: the node is already selected; b: it is selected on camera first | a |
| `panes` | a mosaic of four: ✕ on a pane, and a node's session that ends (`pdo node kill`, off the screen). a: ✕ first; b: the session ends first, then its pane is removed | a |

Every scene films at 1280×720 with the interface at 100 % (`pdo.ui.scale`), published at 960×600.
A zoom repaints the whole picture at each frame, so `from-a-node` is the heaviest GIF for its length:
keep it short.
