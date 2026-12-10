<h1 align="center">Mosaic for PDO</h1>

<p align="center">
  <a href="https://github.com/Loulen/pdo-extensions/releases?q=mosaic-v&amp;expanded=true"><img src="https://img.shields.io/github/v/release/Loulen/pdo-extensions?filter=mosaic-v*&amp;style=flat&amp;label=release&amp;color=10b981" alt="Latest release" /></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-Apache%202.0-10b981?style=flat" alt="License: Apache 2.0" /></a>
  <img src="https://img.shields.io/badge/macOS%20%7C%20Linux-10b981?style=flat-square" alt="Supported platforms: macOS and Linux" />
</p>

<p align="center">
  <strong>Up to four live terminals side by side, from any Run.</strong><br/>
  An extension for <a href="https://github.com/Loulen/prompt-driven-orchestrator">PDO</a>, installed from this repository without restarting PDO.
</p>

<h3 align="center"><a href="#install"><ins>Install Mosaic</ins></a></h3>

<!-- Media slots: each scene is docs/assets/readme/<scene>.gif with its poster docs/assets/readme/<scene>.jpg
     (scenes: mosaic, from-a-node, panes), filmed on a demo PDO with Mosaic installed from a build and a
     stand-in harness in place of real agents (media/README.md).
     In each <picture>: the reduced-motion <source> takes the poster, the other <source> the GIF
     (type="image/gif"), the <img> the poster. -->
<p align="center">
  <a href="#features"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/mosaic.jpg"><source srcset="docs/assets/readme/mosaic.gif" type="image/gif"><img src="docs/assets/readme/mosaic.jpg" alt="Opening Mosaic from the top bar, searching a terminal, then adding four live terminals of two Runs until they fill a two by two grid" width="960" /></picture></a>
</p>

Follow several agents at once without going from node to node. Mosaic is a full-window page that
shows up to four of PDO's own session terminals, picked among the live terminals of every live Run:
the nodes that are running or waiting for you, and the Managers. It adds no hook and keeps nothing on
the daemon; what you compose stays in your browser.

## Features

<table>
<tr>
<td width="50%" valign="middle">

### Four terminals side by side

The Mosaic icon of the top bar opens the page. **Add a terminal** lists every live terminal of every live Run, searched by the Run's name or the node's. Two terminals sit side by side, three in columns, four in a 2×2 grid, each named « Run › node ».

[Docs →](#how-it-works)

</td>
<td width="50%">
  <!-- scene: mosaic -->
  <a href="#how-it-works"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/mosaic.jpg"><source srcset="docs/assets/readme/mosaic.gif" type="image/gif"><img src="docs/assets/readme/mosaic.jpg" alt="Adding four live terminals of two Runs from the list of Add a terminal, until they fill a two by two grid" width="100%" /></picture></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### From a node

On a node whose session is up, **Open in Mosaic**, in the toolbar of the node's detail, adds its terminal to the mosaic and opens the page. On a Run's canvas, **Open the Manager in Mosaic** does the same for the Run's Manager.

[Docs →](#what-it-declares)

</td>
<td width="50%">
  <!-- scene: from-a-node -->
  <a href="#what-it-declares"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/from-a-node.jpg"><source srcset="docs/assets/readme/from-a-node.gif" type="image/gif"><img src="docs/assets/readme/from-a-node.jpg" alt="A Run's canvas with the Tests node selected: the picture zooms on the toolbar of the node's detail, Open in Mosaic is clicked, and it zooms back out on the mosaic, where the node's terminal has joined the two already there" width="100%" /></picture></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Remove a pane, stop nothing

✕ takes a pane out of the view: the session keeps running. A pane whose session ended says so and offers to remove it. The grid reflows each time.

[Docs →](#limits)

</td>
<td width="50%">
  <!-- scene: panes -->
  <a href="#limits"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/readme/panes.jpg"><source srcset="docs/assets/readme/panes.gif" type="image/gif"><img src="docs/assets/readme/panes.jpg" alt="Removing one of four panes with its cross, the three left reflowing into columns, then a node's session ending and its pane reading This session ended with a Remove button" width="100%" /></picture></a>
</td>
</tr>
</table>

**Also in the box:**

- **PDO's own terminals**: each pane is the core's session terminal (`SessionTerminal` of `@pdo/extension-ui`). Typing, copy and paste, reconnection, the pilot and the spectators work as in a node's panel.
- **Never the same session twice**: adding a session already shown gives the keyboard to its pane instead of opening a second one.
- **A way back**: each pane has a button that opens its node (or its Run, for a Manager) in the Workbench.
- **Kept per browser**: the composition is still there after a reload, and never shows up for someone else on a shared instance.
- **Follows the Runs it shows**: the page listens to their events to know when a pane's session ends.

---

## Install

### Install from the Marketplace

Mosaic is an **installed extension**: a process the PDO daemon starts and watches, installed from
this repository, without restarting PDO. It runs on PDO 2.122 and later (Extension API 1.0).

1. In the Marketplace, add the Source `Loulen/pdo-extensions` (the repository of PDO's open source
   extensions, this one included), or from the command line:

   ```bash
   pdo ext source add Loulen/pdo-extensions
   ```

2. Install `mosaic`: the Marketplace lists its Capabilities (the powers it declares) and asks for
   a confirmation; or:

   ```bash
   pdo ext install mosaic --accept-capabilities
   ```

**Mosaic** appears in the top bar without a reload.

From a folder, for a build you made yourself: `make build` at the root of the repository, then
`pdo ext install --file dist/mosaic`.

### Nothing to keep, nothing to migrate

Mosaic stores nothing on the daemon. Removing it (`pdo ext remove mosaic`) leaves only the
composition each browser kept for itself (`mosaic.layout` in its `localStorage`).

---

## How it works

### What it reads

The executable has no hook: PDO sends it nothing. It declares the screen and serves its bundle and
its icon. Everything else happens in the browser, with the rights of the person looking:

| Read | Why |
|---|---|
| `GET /runs` | the live Runs, when **Add a terminal** opens |
| `GET /runs/<id>` | a Run's live terminals: its nodes that are running or waiting, and whether its Manager is up; also to know when a pane's session ended |
| `/ws` | the events of the Runs on screen: at each one, that Run is read again (and every 30 s as a net) |

These are routes of the core's own interface, not part of the extension contract: Mosaic types only
the fields it reads ([`ui/src/model/liveSessions.ts`](ui/src/model/liveSessions.ts)).

A Run's shell is never listed: nothing says whether it is open, and opening it to find out would
create it.

### Rights

Mosaic adds no Resource and no right. With an extension of rights, the list holds the Runs the
person may read and nothing else, and each terminal follows the core's rules: someone who may read a
session but not attach to it watches it, read-only. Between two browsers on one terminal, one
pilots and the others watch, as in a node's panel.

### What it stores

Only the composition, in the browser (`localStorage`, key `mosaic.layout`): the panes, in order, each
with its Run, its node and its tmux session's name. Nothing is sent to the daemon.

---

## Limits

- **Four panes at most.** The button is greyed past four, and says why.
- **No completion gesture in a pane.** Approving a waiting node (or releasing its completion) is
  done from the node's panel: open it from the pane. `@pdo/extension-ui` has no brick for it.
- **No last screen of a session that ended.** The pane says « This session ended. »; open the node
  from the pane to see what the core kept of it.
- **One session, one place per browser.** Do not keep a session open in the mosaic and in its
  node's panel in the same browser: both would set the terminal's size in turn.
- **The current iteration.** **Open in Mosaic** adds the node's terminal at its current iteration; a
  new iteration is a new session, to add again.
- **Linux and macOS**, like every installed extension. Built and tried on Linux x86_64.

---

## Developing

Node.js 22+, pnpm 10, Rust. From the root of the repository:

```bash
make lint    # typecheck of the screen, rustfmt, clippy
make test    # vitest of the screen's model, then the crate's tests
make build   # the screen, the executable, dist/mosaic/
```

```
extensions/mosaic/
  extension.json     what a publication writes into the index
  src/lib.rs         the Extension: manifest, the routes of the bundle and the icon, the screen
  ui/src/model/      the pane rules and the list of live terminals, free of React, with their tests
  ui/src/            the page, the picker, the commands of the two actions
  media/             the scenes of this README's animations (media/README.md)
  docs/assets/       the published animations
```

### What it declares

[`extension.json`](extension.json) is what a publication writes into the index: no hook, what
mosaic adds (its screen, its web addresses under `/ext/mosaic/`), and the Version de contrat the
extension is built for (Extension API 1.0). Tests in [`src/lib.rs`](src/lib.rs) keep it equal to
what the code does.

The screen is three contributions ([`src/lib.rs`](src/lib.rs)):

| Location | Contribution |
|---|---|
| `topbar/end` | the page **Mosaic** |
| `node/toolbar` | the action **Open in Mosaic**, while the node is `running` or `awaiting_user` |
| `run/toolbar` | the action **Open the Manager in Mosaic** |

Each action follows a deep link to the page (`#/ext/mosaic/topbar/end/add/<run>/node/<node>`, or
`…/add/<run>/manager`); the page reads the Run, adds the terminal if its session is up, and clears
the path so the same link works again.

### The screen

`build.rs` requires the built screen (`ui/dist/ui.js`, made by `make ui`) and the executable embeds
it. React and `@pdo/extension-ui` come from PDO's import map and are never bundled
([`ui/build.mjs`](ui/build.mjs)); the types of the shared module are copied from the core pinned in
the root `Cargo.toml` ([`ui/src/pdo-extension-ui.d.ts`](ui/src/pdo-extension-ui.d.ts)).

### The animations of this README

They are filmed by the core's own tool on a demo PDO, with a stand-in harness that prints work-like
lines in place of real agents: no account, no token. [`media/README.md`](media/README.md) gives the
commands.

### Publish a version

Raise `version` in [`Cargo.toml`](Cargo.toml) (mosaic's own), commit, then push the tag
`mosaic-v<version>`. The rest is the repository's
[publishing workflow](../../README.md#publish-an-extension).

## License

Mosaic is free and open source under the [Apache License 2.0](../../LICENSE).
