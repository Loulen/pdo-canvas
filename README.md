# PDO extensions

Open source extensions for [PDO](https://github.com/Loulen/prompt-driven-orchestrator), the
Prompt-Driven Orchestrator. A PDO instance installs them from its Marketplace while it runs, with no
restart and no rebuild of PDO.

This repository is a **Source d'extensions**: it publishes [`pdo-index.json`](pdo-index.json), the
index PDO reads to list the extensions, their versions and the files to download.

## Extensions

| Extension | What it does | Published |
| --- | --- | --- |
| [Canvas](extensions/canvas/README.md) | Infinite Excalidraw canvases, listed by Project, with live collaboration and agent or terminal nodes. | yes |
| [Mosaic](extensions/mosaic/README.md) | Up to four live terminals side by side, from any Run: node sessions and Managers. | yes |
| [Example](extensions/example/README.md) | A minimal extension to start from: one hook, one route, one screen. | never: a starting point |

Each extension lives in its own folder, `extensions/<id>/`, with its own README and **its own
version** (in its `Cargo.toml`): there is no version of the repository.

## Install one

In PDO, open the Marketplace, add the Source `Loulen/pdo-extensions`, pick an extension and install
it. From the command line:

```sh
pdo ext source add Loulen/pdo-extensions
pdo ext available
pdo ext install canvas --accept-capabilities
```

An installed extension runs with the rights of PDO on its machine, unconfined: install only what you
trust.

## Write your own

Start from [the example](extensions/example/README.md): its README gives the steps to take it out
into a repository of your own. The guide is in the PDO repository:
[`docs/reference/extension-development.md`](https://github.com/Loulen/prompt-driven-orchestrator/blob/main/docs/reference/extension-development.md).

## Build and test

Node.js 22+, pnpm 10 or later, Rust (stable). Linux or macOS (PDO does not run installed
extensions on Windows).

```sh
make lint    # the screens' typecheck, rustfmt, clippy
make test    # the publication tooling's tests, the screens' tests, the crates' tests
make build   # every screen, every executable, dist/<id>/ for `pdo ext install --file dist/<id>`
```

The kit, `pdo-extension-kit`, is the only piece of PDO an extension depends on. It is pinned once,
in the workspace [`Cargo.toml`](Cargo.toml): by git `rev` until a release of PDO carries the current
kit, by `tag` after.

## Publish an extension

A merge on `main` publishes what it changed, once [`ci`](.github/workflows/ci.yml) is green on it
([`publish-on-merge`](.github/workflows/publish-on-merge.yml) workflow):

- an extension whose folder changed since its newest tag gets **the next patch** (`0.1.0` to
  `0.1.1`): the workflow raises `version` in its `Cargo.toml` and in `Cargo.lock`, and commits it on
  `main`;
- a **new extension**, or a version **raised by hand** in the pull request above its newest tag (a
  minor or a major), is published at the version of its `Cargo.toml`;
- an extension whose folder did not change, or with `"publish": false`, is not published.

Each publication gets its tag `<id>-v<version>`, pushed with the raised versions in one atomic push,
then the [`release`](.github/workflows/release.yml) workflow runs for each tag. Only an extension's
folder counts: a change of the workspace alone (the kit's pin in [`Cargo.toml`](Cargo.toml), the
tooling) publishes nothing; raise the versions concerned by hand in that pull request.

By hand, push the tag of the version in `Cargo.toml`, for instance
`git tag canvas-v0.2.0 && git push origin canvas-v0.2.0`, or run `publish-on-merge` from the Actions
tab: it publishes what `main` holds and no tag covers yet. `node scripts/pack.mjs plan` prints what a
merge would publish, without writing anything.

For each tag, the `release` workflow:

1. **checks the tag** before building anything: the extension exists, it is published, and the tag's
   version is the one of its `Cargo.toml`. A tag that differs fails here;
2. **builds that extension only**, for the four platforms PDO runs on (`x86_64-unknown-linux-gnu`,
   `aarch64-unknown-linux-gnu`, `x86_64-apple-darwin`, `aarch64-apple-darwin`);
3. **publishes an immutable Release**: a draft first, every file attached (`<id>-<platform>`,
   `<id>-ui.js`, and `<id>.version.json`, the version's index entry), then published. Immutable
   Releases are on for this repository: a published file never changes;
4. **regenerates the index** from the published Releases and commits `pdo-index.json` on `main`
   ([`index`](.github/workflows/index.yml) workflow). Publications run one at a time, since each
   rewrites the same file. Run that workflow by hand to rebuild the index.

`extension.json` holds what the index says of an extension besides its files:

| Field | Meaning |
| --- | --- |
| `id`, `name` | Equal to the extension's `manifest()`; a test of each extension checks it. |
| `description` | One sentence, shown in the Marketplace. |
| `bin`, `ui` | The executable's name and the screen's entry in `ui/dist/`. |
| `readme` | The extension's README, relative to its folder. The index gives its address at the tag, so its images show in the Marketplace. |
| `contract` | The Version de contrat of the kit it is built with (`1.0`); a test checks it. |
| `hooks` | The hooks of the `Extension` trait it overrides; PDO calls no other. A test checks them against `#[extension]`. |
| `adds` | What it adds by name: `screens`, `settings_pages`, `commands`, `web_addresses`, `skills`. PDO writes the powers it shows before an install from `hooks` and `adds`. |
| `publish` | `false` for an extension that is never published (the example). Absent: published by its tags. |

The layout of the index is in the PDO repository:
[`docs/reference/extension-release.md`](https://github.com/Loulen/prompt-driven-orchestrator/blob/main/docs/reference/extension-release.md).
The Releases `v0.1.0` and `v0.1.1` predate the index (canvas alone, read by an older PDO): they stay,
and the index does not list them.

## License

Apache License 2.0, see [LICENSE](LICENSE).
