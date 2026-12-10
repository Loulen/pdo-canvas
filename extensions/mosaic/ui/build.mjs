// Bundles the screen into dist/ui.js, the file the executable embeds.
// `react`, `react/jsx-runtime`, `react-dom` and `@pdo/extension-ui` come from
// PDO at run time (its import map): they are never bundled.
import { build } from "esbuild";

await build({
  entryPoints: ["src/index.tsx"],
  outfile: "dist/ui.js",
  bundle: true,
  format: "esm",
  jsx: "automatic",
  external: ["react", "react/jsx-runtime", "react-dom", "@pdo/extension-ui"],
  legalComments: "none",
});
