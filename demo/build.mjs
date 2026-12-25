// Builds the live demo as plain files that any static host can serve, such as GitHub Pages.
// It uses the real components with the pretend server in mock.ts. Result: .demo/out
//   DEMO_URL=https://you.github.io/wedding-qr-photos/ node demo/build.mjs
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, ".demo");
const url = (process.env.DEMO_URL || "http://localhost:4000/").replace(/\/*$/, "/");
const base = new URL(url).pathname.replace(/\/$/, "");

rmSync(dir, { recursive: true, force: true });
mkdirSync(dir);
for (const f of ["components", "lib", "convex", "tsconfig.json", "package.json"]) cpSync(join(root, f), join(dir, f), { recursive: true });
for (const f of ["app", "public", "DemoShell.tsx", "pages.tsx", "mock.ts", "url.ts", "demo.css"]) cpSync(join(root, "demo", f), join(dir, f), { recursive: true });
cpSync(join(root, "app", "globals.css"), join(dir, "app", "globals.css"));
writeFileSync(join(dir, "next.config.mjs"),
  `export default { output: "export", trailingSlash: true, basePath: ${JSON.stringify(base)}, outputFileTracingRoot: ${JSON.stringify(dir)} };\n`);

const next = join(root, "node_modules", "next", "dist", "bin", "next");
const run = spawnSync(process.execPath, [next, "build"], {
  cwd: dir, stdio: "inherit",
  env: { ...process.env, DEMO_URL: url, NEXT_PUBLIC_DEMO_BASE: base, NEXT_PUBLIC_CONVEX_URL: "", NEXT_TELEMETRY_DISABLED: "1" },
});
if (run.status) process.exit(run.status ?? 1);
writeFileSync(join(dir, "out", ".nojekyll"), ""); // GitHub Pages would otherwise skip the _next folder
console.log(`\nThe demo is in .demo/out, made for ${url}`);
