// Gradi cijelu aplikaciju za Vercel (Build Output API):
// frontend (statične datoteke) + backend kao serverless funkcija /api.
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as esbuild } from "esbuild";
import esbuildPluginPino from "esbuild-plugin-pino";
import { rm, mkdir, cp, writeFile } from "node:fs/promises";

globalThis.require = createRequire(import.meta.url);

const apiDir = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(apiDir, "../peerup");
const repoRoot = path.resolve(apiDir, "../..");
const staticSrc = path.resolve(frontendDir, "dist/public");

const config = {
  version: 3,
  routes: [
    { src: "^/api(/.*)?$", dest: "/api?__path=$1" },
    { handle: "filesystem" },
    { src: "^/.*$", dest: "/index.html" },
  ],
};

async function izgradi(outputDir) {
  await rm(outputDir, { recursive: true, force: true });
  const funcDir = path.join(outputDir, "functions/api.func");
  await mkdir(funcDir, { recursive: true });

  await cp(staticSrc, path.join(outputDir, "static"), { recursive: true });

  await esbuild({
    entryPoints: { index: path.resolve(apiDir, "src/vercel.ts") },
    platform: "node",
    target: "node22",
    bundle: true,
    format: "esm",
    outdir: funcDir,
    outExtension: { ".js": ".mjs" },
    logLevel: "warning",
    external: ["*.node", "pg-native"],
    plugins: [esbuildPluginPino({ transports: [] })],
    banner: {
      js: `import { createRequire as __bannerCrReq } from 'node:module';
import __bannerPath from 'node:path';
import __bannerUrl from 'node:url';
globalThis.require = __bannerCrReq(import.meta.url);
globalThis.__filename = __bannerUrl.fileURLToPath(import.meta.url);
globalThis.__dirname = __bannerPath.dirname(globalThis.__filename);
`,
    },
  });

  await writeFile(
    path.join(funcDir, ".vc-config.json"),
    JSON.stringify({ runtime: "nodejs22.x", handler: "index.mjs", launcherType: "Nodejs", maxDuration: 30 }, null, 2),
  );
  await writeFile(path.join(outputDir, "config.json"), JSON.stringify(config, null, 2));
}

// Vercel traži .vercel/output u korijenskoj mapi projekta — pišemo na oba moguća mjesta
for (const dir of [path.join(frontendDir, ".vercel/output"), path.join(repoRoot, ".vercel/output")]) {
  await izgradi(dir);
  console.log("Vercel output spreman:", dir);
}
