#!/usr/bin/env node
// Builds, packages and publishes the extensions of this repository.
//
//   node scripts/pack.mjs ui [--only <id>]                 build each extension's screen (pnpm, in extensions/<id>/ui)
//   node scripts/pack.mjs stage                            dist/<id>/ from target/release/, installable from a file
//   node scripts/pack.mjs check-tag <tag>                  the extension a tag <id>-v<version> publishes, or a failure
//   node scripts/pack.mjs collect --target <T> --only <id> release/<id>-<T> from target/<T>/release/
//   node scripts/pack.mjs entry --only <id> --tag <tag> --repo <owner/name>
//                                                          release/<id>-ui.js and release/<id>.version.json
//   node scripts/pack.mjs index --repo <owner/name>        pdo-index.json, regenerated from the published Releases
//   node scripts/pack.mjs plan [--write]                   what a merge on main publishes; --write raises the versions
//
// An extension is a folder `extensions/<id>/` with an `extension.json` (see README.md).
import { execFileSync } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  TARGETS,
  buildIndex,
  checkTag,
  entryAsset,
  parseTag,
  planReleases,
  readExtensions,
  serializeIndex,
  versionEntry,
  withCrateVersion,
  withLockVersion,
} from "./publish.mjs";

const RELEASE = "release";
const INDEX = "pdo-index.json";

const arg = (name) => {
  const at = process.argv.indexOf(name);
  return at < 0 ? undefined : process.argv[at + 1];
};
const required = (name) => {
  const value = arg(name);
  if (!value) throw new Error(`${name} is required`);
  return value;
};

const extensions = readExtensions(".");
const only = () => {
  const id = arg("--only");
  if (!id) return extensions;
  const found = extensions.filter((ext) => ext.id === id);
  if (found.length === 0) throw new Error(`no extension "${id}" in extensions/`);
  return found;
};

// GitHub's API, with the workflow's token when there is one.
async function github(path) {
  const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`https://api.github.com${path}`, { headers });
  if (!response.ok) throw new Error(`GET ${path}: ${response.status} ${await response.text()}`);
  return response.json();
}

async function releasesOf(repo) {
  const all = [];
  for (let page = 1; ; page += 1) {
    const batch = await github(`/repos/${repo}/releases?per_page=100&page=${page}`);
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}

const commands = {
  ui() {
    for (const ext of only()) {
      const ui = join(ext.dir, "ui");
      execFileSync("pnpm", ["install", "--frozen-lockfile"], { cwd: ui, stdio: "inherit" });
      execFileSync("pnpm", ["run", "build"], { cwd: ui, stdio: "inherit" });
      if (!existsSync(join(ui, "dist", ext.ui))) throw new Error(`${ui}/dist/${ext.ui} was not built`);
      console.log(`ui: ${ui}/dist/${ext.ui}`);
    }
  },

  stage() {
    for (const ext of only()) {
      const out = join("dist", ext.id);
      mkdirSync(out, { recursive: true });
      copyFileSync(join("target/release", ext.bin), join(out, "extension"));
      copyFileSync(join(ext.dir, "ui/dist", ext.ui), join(out, "ui.js"));
      console.log(`stage: ${out}/ (extension, ui.js)`);
    }
  },

  // In a workflow, the lines go to $GITHUB_OUTPUT as well.
  "check-tag"() {
    const ext = checkTag(extensions, process.argv[3]);
    const lines = [`id=${ext.id}`, `crate=${ext.crate}`, `bin=${ext.bin}`, `version=${ext.version}`];
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`);
    console.log(lines.join("\n"));
  },

  collect() {
    const target = arg("--target");
    if (!TARGETS.includes(target)) throw new Error(`--target must be one of ${TARGETS.join(", ")}`);
    mkdirSync(RELEASE, { recursive: true });
    for (const ext of only()) {
      copyFileSync(join("target", target, "release", ext.bin), join(RELEASE, `${ext.id}-${target}`));
    }
  },

  entry() {
    const tag = required("--tag");
    const ext = checkTag(extensions, tag);
    if (arg("--only") && arg("--only") !== ext.id) throw new Error(`${tag} does not publish ${arg("--only")}`);
    mkdirSync(RELEASE, { recursive: true });
    copyFileSync(join(ext.dir, "ui/dist", ext.ui), join(RELEASE, `${ext.id}-ui.js`));
    const entry = versionEntry(ext, { repo: required("--repo"), tag, release: RELEASE });
    writeFileSync(join(RELEASE, entryAsset(ext.id)), `${JSON.stringify(entry, null, 2)}\n`);
    console.log(`entry: ${RELEASE}/${entryAsset(ext.id)} (${ext.id} ${ext.version})`);
  },

  async index() {
    const repo = required("--repo");
    const publications = [];
    for (const release of await releasesOf(repo)) {
      if (release.draft) continue;
      let id;
      try {
        ({ id } = parseTag(release.tag_name));
      } catch {
        continue; // A Release of an older layout (v0.1.0): not in the index.
      }
      const asset = release.assets.find((a) => a.name === entryAsset(id));
      if (!asset) continue;
      const response = await fetch(asset.browser_download_url);
      if (!response.ok) throw new Error(`${asset.browser_download_url}: ${response.status}`);
      publications.push({ tag: release.tag_name, published_at: release.published_at, entry: await response.json() });
    }
    const index = buildIndex(publications);
    writeFileSync(INDEX, serializeIndex(index));
    const summary = index.extensions.map((e) => `${e.id} ${e.versions.map((v) => v.version).join(", ")}`);
    console.log(`index: ${INDEX} (${summary.join("; ") || "no extension"})`);
  },
};

// What a merge on main publishes, against the tags of the clone (fetch them first).
// With --write, the raised versions go into each Cargo.toml and Cargo.lock. In a
// workflow, $GITHUB_OUTPUT gets `tags` (a JSON list), `raised` and `message`.
commands.plan = () => {
  const tags = execFileSync("git", ["tag", "--list"], { encoding: "utf8" }).split("\n").filter(Boolean);
  const changed = (ext, tag) => {
    try {
      execFileSync("git", ["diff", "--quiet", tag, "HEAD", "--", ext.dir]);
      return false;
    } catch (error) {
      if (error.status === 1) return true;
      throw error;
    }
  };
  const plan = planReleases(extensions, tags, changed);
  const raised = plan.filter((p) => p.version !== p.from);
  if (process.argv.includes("--write")) {
    let lock = readFileSync("Cargo.lock", "utf8");
    for (const { id, version } of raised) {
      const ext = extensions.find((e) => e.id === id);
      const path = join(ext.dir, "Cargo.toml");
      writeFileSync(path, withCrateVersion(readFileSync(path, "utf8"), version));
      lock = withLockVersion(lock, ext.crate, version);
    }
    writeFileSync("Cargo.lock", lock);
  }
  const tagsOut = plan.map((p) => `${p.id}-v${p.version}`);
  const message = `Release: ${plan.map((p) => `${p.id} ${p.version}`).join(", ")}`;
  for (const p of plan) console.log(`plan: ${p.id} ${p.from === p.version ? p.version : `${p.from} -> ${p.version}`}`);
  if (plan.length === 0) console.log("plan: nothing to publish");
  if (process.env.GITHUB_OUTPUT) {
    const lines = [`tags=${JSON.stringify(tagsOut)}`, `raised=${raised.length > 0}`, `message=${message}`];
    appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`);
  }
};

const command = commands[process.argv[2]];
if (!command) {
  console.error(`usage: node scripts/pack.mjs ${Object.keys(commands).join("|")}`);
  process.exit(2);
}
try {
  await command();
} catch (error) {
  console.error(`pack: ${error.message}`);
  process.exit(1);
}
