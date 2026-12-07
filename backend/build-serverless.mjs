import { build } from "esbuild";
import { rmSync } from "node:fs";

// Bundle the Express API into one self-contained ES module for Vercel.
//
// Two details make this work in Vercel's Node runtime:
//  1. Everything is inlined (the only native module, bcrypt, was replaced with
//     the pure-JS bcryptjs), so no workspace-relative TypeScript imports are
//     left for Node to resolve at runtime.
//  2. esbuild's ESM output shims `require()`, and that shim throws for any
//     dynamic require — which CommonJS deps in Express (through `debug`) hit
//     for `node:tty`. The banner installs a real `require` before the shim is
//     evaluated, so those requires resolve normally.
rmSync("api/handler.mjs", { force: true });
rmSync("api/handler.mjs.map", { force: true });

await build({
  entryPoints: ["backend/src/serverless.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  outfile: "api/handler.mjs",
  sourcemap: true,
  packages: "bundle",
  banner: {
    js: [
      'import { createRequire as __fornoCreateRequire } from "node:module";',
      "const require = __fornoCreateRequire(import.meta.url);",
      'import { fileURLToPath as __fornoFileURLToPath } from "node:url";',
      'import { dirname as __fornoDirname } from "node:path";',
      "const __filename = __fornoFileURLToPath(import.meta.url);",
      "const __dirname = __fornoDirname(__filename);",
    ].join("\n"),
  },
  logLevel: "info",
});

console.log("✓ API bundled → api/handler.mjs");
