#!/usr/bin/env node

/**
 * Bundles the staged server's entry and everything it imports into
 * server/dist/server.bundle.mjs and the chunks of its dynamic imports next to
 * it, which the app starts instead of dist/index.js.
 * Node.js spends most of a start resolving and loading the server's thousands
 * of modules; from one file it starts several seconds sooner.
 */

import { readFileSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverDir = path.join(projectRoot, "build", "server-bundle", "win-x64", "server");
const entry = path.join(serverDir, "dist", "index.js");
// Packages built before 1.5.1 have an index.bundle.mjs that only starts where it was built; the app starts this name only.
export const bundleName = "server.bundle.mjs";
const outfile = path.join(serverDir, "dist", bundleName);
export const chunksDir = path.join(serverDir, "dist", "bundle-chunks");

// Native addons and the packages that load them stay files of their own.
const external = [
  "embedded-postgres",
  "@embedded-postgres/*",
  "sharp",
  "@img/*",
  "ssh2",
  "cpu-features",
  "@cursor/sdk*",
  "@heif2jpeg/*",
  "esbuild",
  "*.node",
];

// The server imports optional packages and other platforms' binaries that are not installed; those imports stay as they are and fail only if they run.
const keepUnresolved = {
  name: "keep-unresolved",
  setup(build) {
    build.onResolve({ filter: /.*/ }, async (args) => {
      if (args.pluginData?.inner) return undefined;
      const result = await build.resolve(args.path, { kind: args.kind, importer: args.importer, resolveDir: args.resolveDir, pluginData: { inner: true } });
      return result.errors.length > 0 ? { path: args.path, external: true } : result;
    });
  },
};

// A path in the server folder, as an expression that finds it wherever the app unpacked the package.
const inServer = (file) => {
  const relative = path.relative(serverDir, file);
  if (relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`${file} is outside the server folder`);
  return `__paperclipJoin(__paperclipServer, ${JSON.stringify(relative.split(path.sep).join("/"))})`;
};

// Every module keeps the location it had, so the files it finds next to itself (migrations, scripts, workers) are still found.
const keepLocation = {
  name: "keep-location",
  setup(build) {
    build.onLoad({ filter: /\.(c|m)?js$/ }, async (args) => {
      let source = await readFile(args.path, "utf8");
      const resolveDir = path.dirname(args.path);
      // The entry compares import.meta.url with the started file to know it is the main module.
      if (args.path === entry || !/import\.meta\.url|__dirname|__filename|require\.resolve/.test(source)) {
        return { contents: source, loader: "js", resolveDir };
      }
      const url = `__paperclipUrl(${inServer(args.path)}).href`;
      source = source.replaceAll("import.meta.url", url);
      const declared = (name) => new RegExp(String.raw`(const|let|var|function)\s+${name}\b`).test(source);
      const prelude = [
        ["__dirname", resolveDir],
        ["__filename", args.path],
      ]
        .filter(([name]) => source.includes(name) && !declared(name))
        .map(([name, value]) => `var ${name} = ${inServer(value)};`);
      // Code inside string literals is written out for another process and stays as it is.
      if (source.includes("require.resolve(") && !/["'`][^"'`\n]*require\.resolve\(/.test(source)) {
        source = source.replaceAll("require.resolve(", "__paperclipResolve(");
        prelude.push(`var __paperclipResolve = __paperclipRequire(${url}).resolve;`);
      }
      return { contents: prelude.join("") + source, loader: "js", resolveDir };
    });
  },
};

// Each output file finds the server folder from where it lies: the bundle in dist, its chunks one folder below.
const banner = [
  "import { createRequire as __paperclipRequire } from 'node:module';",
  "import { dirname as __paperclipDirname, join as __paperclipJoin } from 'node:path';",
  "import { fileURLToPath as __paperclipPath, pathToFileURL as __paperclipUrl } from 'node:url';",
  // CommonJS code inlined into an ES module still calls require.
  "const require = __paperclipRequire(import.meta.url);",
  "const __paperclipHere = __paperclipDirname(__paperclipPath(import.meta.url));",
  `const __paperclipServer = __paperclipJoin(__paperclipHere, __paperclipHere.endsWith(${JSON.stringify(path.basename(chunksDir))}) ? "../.." : "..");`,
].join(" ");

console.log("[bundle-server] Bundling the server entry...");
rmSync(chunksDir, { recursive: true, force: true });
const result = await esbuild.build({
  entryPoints: { [path.basename(outfile, ".mjs")]: entry },
  outdir: path.dirname(outfile),
  // Without chunks esbuild inlines each dynamic import as a lazy init, which deadlocks once an import cycle reaches a top-level await.
  splitting: true,
  chunkNames: `${path.basename(chunksDir)}/[name]-[hash]`,
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  external,
  plugins: [keepUnresolved, keepLocation],
  metafile: true,
  logLevel: "warning",
  logLimit: 5,
  banner: { js: banner },
});
// The package is unpacked elsewhere than it was built, so a path of this machine in the bundle points nowhere.
const builtHere = [JSON.stringify(serverDir).slice(1, -1), serverDir, pathToFileURL(serverDir).href];
for (const output of Object.keys(result.metafile.outputs)) {
  const contents = readFileSync(path.resolve(output), "utf8");
  const found = builtHere.find((text) => contents.includes(text));
  if (found) throw new Error(`${output} still names the folder it was built in: ${found}`);
}
console.log(`[bundle-server] ${Object.keys(result.metafile.inputs).length} modules in ${path.relative(projectRoot, outfile)}`);
