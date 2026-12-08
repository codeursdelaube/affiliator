// Lance Vitest depuis un répertoire dont la lettre de lecteur est en majuscule.
// Sous Windows, un « c:\ » en minuscule (transmis par l'éditeur) fait charger Vitest
// deux fois : « Vitest failed to find the current suite ».
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const cwd = process.cwd().replace(/^([a-z]):/, (_, d) => `${d.toUpperCase()}:`);
const require = createRequire(path.join(cwd, "package.json"));
const bin = path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs");
const { status } = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], { cwd, stdio: "inherit" });
process.exit(status ?? 1);
