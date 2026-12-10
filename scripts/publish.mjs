// What a publication of this repository writes, and the index PDO reads.
//
// Pure functions: `scripts/pack.mjs` gives them the files and the Releases,
// `scripts/publish.test.mjs` gives them fixtures. The layout of the index is the
// one of the PDO repository's `docs/reference/extension-release.md` (format 1).
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// The platforms PDO publishes binaries for.
export const TARGETS = [
  "x86_64-unknown-linux-gnu",
  "aarch64-unknown-linux-gnu",
  "x86_64-apple-darwin",
  "aarch64-apple-darwin",
];

// The layout of the index this repository writes.
export const INDEX_FORMAT = 1;

// The kinds of things an extension adds that PDO reads, and nothing else.
const ADDS = ["screens", "settings_pages", "commands", "web_addresses", "skills"];

// `<id>-v<version>`: the id is the extension's, the version its crate's.
const TAG = /^([a-z0-9][a-z0-9-]*)-v(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?)$/;

// The file of a Release that carries the index entry of its version.
export const entryAsset = (id) => `${id}.version.json`;

/**
 * The extensions of the repository at `root`: each folder `extensions/<id>/`
 * holding an `extension.json`, with its crate's name and version.
 */
export function readExtensions(root = ".") {
  const folder = join(root, "extensions");
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(folder, entry.name, "extension.json")))
    .map((entry) => {
      const dir = join(folder, entry.name);
      const meta = JSON.parse(readFileSync(join(dir, "extension.json"), "utf8"));
      const cargo = readFileSync(join(dir, "Cargo.toml"), "utf8");
      // The `[package]` table only, wherever it sits in the file.
      const pkg = /^\[package\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/m.exec(cargo)?.[1] ?? "";
      const version = /^version\s*=\s*"([^"]+)"/m.exec(pkg)?.[1];
      if (!version) throw new Error(`${dir}/Cargo.toml has no version of its own: each extension has one`);
      const crate = /^name\s*=\s*"([^"]+)"/m.exec(pkg)?.[1];
      if (meta.id !== entry.name) throw new Error(`${dir}: extension.json's id is "${meta.id}", not the folder's name`);
      return { dir: join("extensions", entry.name), crate, version, publish: meta.publish !== false, ...meta };
    });
}

/** The id and version a tag names, or an error that says what a tag looks like. */
export function parseTag(tag) {
  const found = TAG.exec(tag ?? "");
  if (!found) throw new Error(`"${tag}" is not a publication tag: <id>-v<version>, as in canvas-v0.2.0`);
  return { id: found[1], version: found[2] };
}

/**
 * The extension a tag publishes. Refuses, before anything is built, a tag of an
 * unknown extension, of one that is never published, or whose version is not
 * the crate's.
 */
export function checkTag(extensions, tag) {
  const { id, version } = parseTag(tag);
  const ext = extensions.find((e) => e.id === id);
  if (!ext) throw new Error(`${tag}: no extension "${id}" in extensions/`);
  if (!ext.publish) throw new Error(`${tag}: "${id}" is never published ("publish": false in its extension.json)`);
  if (ext.version !== version) {
    throw new Error(`${tag}: ${ext.dir}/Cargo.toml says version ${ext.version}, not ${version}. Raise the version, commit, then tag ${id}-v${ext.version}`);
  }
  return ext;
}

const fileOf = (path, url) => ({ url, sha256: createHash("sha256").update(readFileSync(path)).digest("hex"), size: statSync(path).size });

/**
 * The index entry of the version `tag` publishes, from the files in `release/`:
 * full addresses on the Release of `repo`, SHA-256 and size of each file.
 */
export function versionEntry(ext, { repo, tag, release }) {
  const download = (asset) => `https://github.com/${repo}/releases/download/${tag}/${asset}`;
  const executables = {};
  for (const target of TARGETS) {
    const asset = `${ext.id}-${target}`;
    const path = join(release, asset);
    if (!existsSync(path)) throw new Error(`${path} is missing: every platform must be built`);
    executables[target] = fileOf(path, download(asset));
  }
  const adds = {};
  for (const [kind, names] of Object.entries(ext.adds ?? {})) {
    if (!ADDS.includes(kind)) throw new Error(`${ext.dir}/extension.json: "adds.${kind}" is not one of ${ADDS.join(", ")}`);
    if (!Array.isArray(names) || !names.every((n) => typeof n === "string" && n.trim() !== "")) {
      throw new Error(`${ext.dir}/extension.json: "adds.${kind}" must be a list of names`);
    }
    adds[kind] = names;
  }
  return {
    id: ext.id,
    name: ext.name,
    description: ext.description,
    // The README at the tag: its relative images resolve against this address.
    readme: ext.readme ? `https://raw.githubusercontent.com/${repo}/${tag}/${ext.dir}/${ext.readme}` : undefined,
    version: ext.version,
    contract: ext.contract,
    hooks: ext.hooks ?? [],
    adds,
    ui: fileOf(join(release, `${ext.id}-ui.js`), download(`${ext.id}-ui.js`)),
    executables,
  };
}

// Newest first, by number (a pre-release before its release).
function compareVersions(a, b) {
  const parts = (v) => {
    const [core, pre] = v.split(/-(.*)/s);
    return { nums: core.split("+")[0].split(".").map(Number), pre };
  };
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < 3; i += 1) if (x.nums[i] !== y.nums[i]) return y.nums[i] - x.nums[i];
  if (x.pre === y.pre) return 0;
  if (x.pre === undefined) return -1;
  if (y.pre === undefined) return 1;
  return x.pre < y.pre ? 1 : -1;
}

/**
 * The whole index, regenerated from the published Releases. A publication is
 * `{ tag, published_at, entry }`: the entry its Release carries. A Release
 * without an entry (an older layout) or a draft is not given here. An
 * extension's name, description and README are its newest version's.
 */
export function buildIndex(publications) {
  const byId = new Map();
  for (const { tag, published_at: publishedAt, entry } of publications) {
    const { id, version } = parseTag(tag);
    if (entry.id !== id || entry.version !== version) {
      throw new Error(`${tag}: its entry is ${entry.id} ${entry.version}, not what the tag names`);
    }
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push({ ...entry, published_at: publishedAt });
  }
  const extensions = [...byId.keys()].sort().map((id) => {
    const versions = byId.get(id).sort((a, b) => compareVersions(a.version, b.version));
    const newest = versions[0];
    return {
      id,
      name: newest.name,
      description: newest.description,
      ...(newest.readme ? { readme: newest.readme } : {}),
      versions: versions.map((v) => ({
        version: v.version,
        contract: v.contract,
        hooks: v.hooks,
        adds: v.adds,
        ...(v.published_at ? { published_at: v.published_at } : {}),
        ui: v.ui,
        executables: v.executables,
      })),
    };
  });
  return { format: INDEX_FORMAT, extensions };
}

/** The index as it is committed: stable, two-space JSON with a final newline. */
export const serializeIndex = (index) => `${JSON.stringify(index, null, 2)}\n`;

const isNewer = (a, b) => compareVersions(a, b) < 0;

/** The version after `version`: the release of a pre-release, the next patch otherwise. */
export function nextVersion(version) {
  const [core, pre] = version.split("+")[0].split(/-(.*)/s);
  if (pre !== undefined) return core;
  const [major, minor, patch] = core.split(".").map(Number);
  return `${major}.${minor}.${patch + 1}`;
}

/**
 * What a merge on the default branch publishes: `[{ id, version, from }]`, one
 * line per extension to publish, `from` its version before a raise (equal to
 * `version` when the version is published as it is).
 *
 * `tags` are the repository's tags; `changed(ext, tag)` says whether the
 * extension's folder differs from that tag. For each published extension:
 *   - no tag yet, or a version raised by hand above its newest tag: published at
 *     the version of its Cargo.toml (a new extension, a minor or major raise);
 *   - its folder changed since its newest tag, or a version at or below it with
 *     no tag of its own: raised to the patch after its newest tag;
 *   - otherwise nothing.
 */
export function planReleases(extensions, tags, changed) {
  const plan = [];
  for (const ext of extensions.filter((e) => e.publish)) {
    const published = tags
      .flatMap((tag) => {
        try {
          const found = parseTag(tag);
          return found.id === ext.id ? [found.version] : [];
        } catch {
          return []; // Not a publication tag (v0.1.0, an older layout).
        }
      })
      .sort(compareVersions);
    const newest = published[0];
    if (newest === undefined || isNewer(ext.version, newest)) {
      plan.push({ id: ext.id, version: ext.version, from: ext.version });
    } else if (!published.includes(ext.version) || changed(ext, `${ext.id}-v${newest}`)) {
      plan.push({ id: ext.id, version: nextVersion(newest), from: ext.version });
    }
  }
  return plan;
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A Cargo.toml with `version` in its `[package]` table, nothing else changed. */
export function withCrateVersion(cargoToml, version) {
  const pkg = /^\[package\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/m.exec(cargoToml);
  const line = pkg && /^(version\s*=\s*")[^"]+(")/m.exec(pkg[1]);
  if (!line) throw new Error("Cargo.toml has no version in its [package] table");
  const at = pkg.index + pkg[0].length - pkg[1].length + line.index;
  return `${cargoToml.slice(0, at)}${line[1]}${version}${line[2]}${cargoToml.slice(at + line[0].length)}`;
}

/** A Cargo.lock where the workspace crate `crate` is at `version`. */
export function withLockVersion(lock, crate, version) {
  const entry = new RegExp(`(\\[\\[package\\]\\]\\r?\\nname = "${escapeRegExp(crate)}"\\r?\\nversion = ")[^"]+(")`);
  if (!entry.test(lock)) throw new Error(`Cargo.lock has no package "${crate}"`);
  return lock.replace(entry, `$1${version}$2`);
}
