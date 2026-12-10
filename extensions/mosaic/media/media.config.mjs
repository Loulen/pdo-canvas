// The media config of the Mosaic README, for the core's tool
// (`make readme-media CONFIG=…`, scripts/readme-media/ of a checkout of
// Loulen/prompt-driven-orchestrator; see README.md next to this file).
//
// Nothing real is played: the demo instance gets a stand-in harness
// (fixture/demo-agent) that prints work-like lines for ever, so the filmed
// terminals are live without an agent, an account or a token.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = (...parts) => path.join(here, "fixture", ...parts);

/** The PDO the demo instance runs: `PDO_BINARY`, else a `pdo` put or linked next to this file. */
const BINARY = process.env.PDO_BINARY ?? "./pdo";
/** The built extension the demo instance installs (`make build` at the root). */
const DIST = path.resolve(here, process.env.MOSAIC_DIST ?? "../../../dist/mosaic");

export const PIPELINE = "ship-feature";
/** The Runs every scene finds live, three terminals each. */
export const RUNS = ["Checkout redesign", "Billing export", "Search filters"];
export const NODES = [
  { id: "implementer", name: "Implementer" },
  { id: "tests", name: "Tests" },
  { id: "reviewer", name: "Reviewer" },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default {
  binary: BINARY,
  scenes: "./scenes",
  selection: "./selection.txt",
  review: "../.readme-media",
  destination: "../docs/assets/readme",
  fixture: {
    repo: "./fixture/storefront",
    // Runs before the daemon starts: the library, then the stand-in harness
    // (its descriptor in the demo HOME, its executable first on the PATH).
    pipelines(libraryDir) {
      fs.cpSync(fixture("pipelines"), libraryDir, { recursive: true });
      const dotPdo = path.dirname(libraryDir);
      fs.mkdirSync(path.join(dotPdo, "harnesses"), { recursive: true });
      fs.copyFileSync(fixture("descriptors.yaml"), path.join(dotPdo, "harnesses", "descriptors.yaml"));
      const bin = path.resolve(dotPdo, "..", "..", "bin");
      fs.mkdirSync(bin, { recursive: true });
      fs.copyFileSync(fixture("demo-agent"), path.join(bin, "demo-agent"));
      fs.chmodSync(path.join(bin, "demo-agent"), 0o755);
    },
  },
  // Mosaic installed from the build, a Project, and three Runs whose nine
  // terminals are up before anything is filmed. The scenes read them as
  // `instance.demo.runs` (`{ id, name }`).
  async seed(instance) {
    if (!fs.existsSync(path.join(DIST, "extension"))) {
      throw new Error(`no built extension at ${DIST}: run \`make build\` at the root of the repository, or set MOSAIC_DIST`);
    }
    await instance.exec("pdo", ["ext", "install", "--file", DIST]);
    await instance.exec("pdo", ["project", "create", "Storefront", "--member", instance.repo]);
    const runs = [];
    for (const name of RUNS) {
      const out = await instance.exec("pdo", ["run", "create", PIPELINE, "--target-repo", instance.repo, "--name", name]);
      const id = out.match(/Run (\S+) created/)?.[1];
      if (!id) throw new Error(`could not read the Run id of « ${name} » from: ${out.trim()}`);
      runs.push({ id, name });
    }
    const deadline = Date.now() + 60_000;
    for (;;) {
      const list = await instance.api("GET", "/runs");
      const live = list.flatMap((run) => (run.nodes ?? []).filter((node) => node.status === "running"));
      if (live.length >= RUNS.length * NODES.length) break;
      if (Date.now() > deadline) throw new Error(`only ${live.length} of ${RUNS.length * NODES.length} demo terminals came up`);
      await sleep(500);
    }
    // Let each terminal print a screenful before the first take.
    await sleep(6000);
    instance.demo = { runs };
  },
};
