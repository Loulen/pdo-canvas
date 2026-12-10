// The tooling of a publication, against the fixture repository in
// scripts/fixtures/: `node --test scripts/publish.test.mjs` (or `make test`).
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  buildIndex,
  checkTag,
  nextVersion,
  parseTag,
  planReleases,
  readExtensions,
  serializeIndex,
  versionEntry,
  withCrateVersion,
  withLockVersion,
} from "./publish.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "fixtures/repo");
const release = join(here, "fixtures/release");
const extensions = () => readExtensions(repo);
const hello = () => extensions().find((e) => e.id === "hello");
const sha = (name) => createHash("sha256").update(readFileSync(join(release, name))).digest("hex");

test("each extension has its own version, read from its own Cargo.toml", () => {
  const found = Object.fromEntries(extensions().map((e) => [e.id, [e.version, e.crate, e.publish]]));
  assert.deepEqual(found, { hello: ["0.3.0", "pdo-ext-hello", true], sample: ["0.1.0", "pdo-sample", false] });
});

test("a tag names an extension and a version", () => {
  assert.deepEqual(parseTag("hello-v0.3.0"), { id: "hello", version: "0.3.0" });
  assert.deepEqual(parseTag("my-viewer-v1.2.3-rc.1"), { id: "my-viewer", version: "1.2.3-rc.1" });
  assert.throws(() => parseTag("v0.3.0"), /not a publication tag/);
  assert.throws(() => parseTag("hello-0.3.0"), /not a publication tag/);
});

test("a tag of the extension's version publishes it", () => {
  assert.equal(checkTag(extensions(), "hello-v0.3.0").id, "hello");
});

test("a tag that differs from the extension's version fails before building", () => {
  assert.throws(() => checkTag(extensions(), "hello-v0.4.0"), /says version 0\.3\.0, not 0\.4\.0/);
});

test("a tag of an unknown extension fails", () => {
  assert.throws(() => checkTag(extensions(), "nope-v1.0.0"), /no extension "nope"/);
});

test("a tag of an extension that is never published fails", () => {
  assert.throws(() => checkTag(extensions(), "sample-v0.1.0"), /never published/);
});

test("the entry of a version gives full addresses, SHA-256 and size of each file", () => {
  const entry = versionEntry(hello(), { repo: "acme/tools", tag: "hello-v0.3.0", release });
  const download = "https://github.com/acme/tools/releases/download/hello-v0.3.0";
  assert.equal(entry.readme, "https://raw.githubusercontent.com/acme/tools/hello-v0.3.0/extensions/hello/README.md");
  assert.deepEqual(entry.ui, { url: `${download}/hello-ui.js`, sha256: sha("hello-ui.js"), size: 20 });
  assert.deepEqual(Object.keys(entry.executables), [
    "x86_64-unknown-linux-gnu",
    "aarch64-unknown-linux-gnu",
    "x86_64-apple-darwin",
    "aarch64-apple-darwin",
  ]);
  const linux = entry.executables["x86_64-unknown-linux-gnu"];
  assert.equal(linux.url, `${download}/hello-x86_64-unknown-linux-gnu`);
  assert.equal(linux.sha256, sha("hello-x86_64-unknown-linux-gnu"));
  assert.equal(linux.size, "hello x86_64-unknown-linux-gnu".length);
  assert.deepEqual(entry.adds, { screens: ["Hello"], commands: ["hello"] });
  assert.equal("capabilities" in entry, false);
});

test("an entry refuses a platform that was not built", () => {
  assert.throws(() => versionEntry(hello(), { repo: "acme/tools", tag: "hello-v0.3.0", release: repo }), /every platform/);
});

test("an entry refuses a kind of addition PDO does not read", () => {
  const ext = { ...hello(), adds: { widgets: ["x"] } };
  assert.throws(() => versionEntry(ext, { repo: "acme/tools", tag: "hello-v0.3.0", release }), /adds\.widgets/);
});

test("an entry refuses an addition that is not a list of names", () => {
  const ext = { ...hello(), adds: { screens: "Hello" } };
  assert.throws(() => versionEntry(ext, { repo: "acme/tools", tag: "hello-v0.3.0", release }), /list of names/);
});

test("the version is the [package] table's, not a dependency's", () => {
  const found = readExtensions(join(here, "fixtures/repo")).find((e) => e.id === "hello");
  assert.equal(found.version, "0.3.0");
});

test("the index is regenerated from the published Releases, newest version first", () => {
  const entry = (version, name = "Hello") => ({
    ...versionEntry(hello(), { repo: "acme/tools", tag: `hello-v${version}`, release }),
    version,
    name,
  });
  const index = buildIndex([
    { tag: "hello-v0.2.0", published_at: "2026-12-01T10:00:00Z", entry: entry("0.2.0", "Hello (old)") },
    { tag: "hello-v0.10.0", published_at: "2026-12-07T10:00:00Z", entry: entry("0.10.0") },
    { tag: "hello-v0.3.0", published_at: "2026-12-05T10:00:00Z", entry: entry("0.3.0") },
  ]);
  assert.equal(index.format, 1);
  assert.equal(index.extensions.length, 1);
  const [ext] = index.extensions;
  assert.deepEqual(
    Object.keys(ext),
    ["id", "name", "description", "readme", "versions"],
  );
  assert.equal(ext.name, "Hello");
  assert.equal(ext.readme, "https://raw.githubusercontent.com/acme/tools/hello-v0.10.0/extensions/hello/README.md");
  assert.deepEqual(ext.versions.map((v) => v.version), ["0.10.0", "0.3.0", "0.2.0"]);
  assert.deepEqual(Object.keys(ext.versions[0]), ["version", "contract", "hooks", "adds", "published_at", "ui", "executables"]);
  assert.equal(ext.versions[0].published_at, "2026-12-07T10:00:00Z");
});

test("an index with no publication lists no extension", () => {
  assert.deepEqual(buildIndex([]), { format: 1, extensions: [] });
});

test("a Release whose entry is not the version its tag names breaks the index", () => {
  const entry = versionEntry(hello(), { repo: "acme/tools", tag: "hello-v0.3.0", release });
  assert.throws(() => buildIndex([{ tag: "hello-v0.4.0", entry }]), /not what the tag names/);
});

test("the index is written the same way every time", () => {
  const index = buildIndex([]);
  assert.equal(serializeIndex(index), '{\n  "format": 1,\n  "extensions": []\n}\n');
});

// A merge on main: which extensions it publishes, at which version.
const ext = (id, version, publish = true) => ({ id, version, publish, dir: `extensions/${id}` });
const unchanged = () => false;
const changedAll = () => true;

test("the version after a release is its next patch, after a pre-release its release", () => {
  assert.equal(nextVersion("0.1.0"), "0.1.1");
  assert.equal(nextVersion("0.9.9"), "0.9.10");
  assert.equal(nextVersion("1.2.3-rc.1"), "1.2.3");
});

test("a merge publishes a new extension at the version of its Cargo.toml", () => {
  assert.deepEqual(planReleases([ext("hello", "0.1.0")], ["v0.1.0"], changedAll), [
    { id: "hello", version: "0.1.0", from: "0.1.0" },
  ]);
});

test("a merge raises the patch of an extension whose folder changed since its tag", () => {
  const seen = [];
  const changed = (e, tag) => (seen.push(tag), true);
  assert.deepEqual(planReleases([ext("hello", "0.3.0")], ["hello-v0.2.0", "hello-v0.3.0"], changed), [
    { id: "hello", version: "0.3.1", from: "0.3.0" },
  ]);
  assert.deepEqual(seen, ["hello-v0.3.0"]);
});

test("a merge publishes nothing of an extension unchanged since its tag", () => {
  assert.deepEqual(planReleases([ext("hello", "0.3.0")], ["hello-v0.3.0"], unchanged), []);
});

test("a version raised by hand is published as it is, changed or not", () => {
  assert.deepEqual(planReleases([ext("hello", "1.0.0")], ["hello-v0.3.0"], changedAll), [
    { id: "hello", version: "1.0.0", from: "1.0.0" },
  ]);
});

test("a version at or below the newest tag, with no tag of its own, goes past the newest", () => {
  assert.deepEqual(planReleases([ext("hello", "0.2.5")], ["hello-v0.3.0"], unchanged), [
    { id: "hello", version: "0.3.1", from: "0.2.5" },
  ]);
});

test("a merge never publishes an extension that is never published", () => {
  assert.deepEqual(planReleases([ext("sample", "0.1.0", false)], [], changedAll), []);
});

test("the tags of another extension do not count", () => {
  assert.deepEqual(planReleases([ext("hello", "0.1.0")], ["hello-world-v0.1.0"], unchanged), [
    { id: "hello", version: "0.1.0", from: "0.1.0" },
  ]);
});

test("a raised version goes in the [package] table only", () => {
  const cargo = readFileSync(join(repo, "extensions/hello/Cargo.toml"), "utf8");
  const raised = withCrateVersion(cargo, "0.3.1");
  assert.match(raised, /^version = "0\.3\.1"$/m);
  assert.match(raised, /some-dep = \{ version = "9\.9\.9" \}/);
  assert.equal(raised.replace("0.3.1", "0.3.0"), cargo);
});

test("a raised version goes in Cargo.lock for that crate only", () => {
  const lock = '[[package]]\nname = "pdo-ext-hello"\nversion = "0.3.0"\n\n[[package]]\nname = "pdo-ext-hello-2"\nversion = "0.3.0"\n';
  assert.equal(
    withLockVersion(lock, "pdo-ext-hello", "0.3.1"),
    lock.replace('"pdo-ext-hello"\nversion = "0.3.0"', '"pdo-ext-hello"\nversion = "0.3.1"'),
  );
  assert.throws(() => withLockVersion(lock, "nope", "1.0.0"), /no package "nope"/);
});
