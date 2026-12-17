import { readdir } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.join(serverRoot, "src");
const files = [];

const collectJavaScriptFiles = async (directory) => {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await collectJavaScriptFiles(fullPath);
    else if (entry.isFile() && entry.name.endsWith(".js")) files.push(fullPath);
  }
};

await collectJavaScriptFiles(sourceRoot);
let failed = false;
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(`${path.relative(serverRoot, file)}\n${result.stderr}`);
  }
}

if (failed) process.exitCode = 1;
else process.stdout.write(`server source syntax check ok (${files.length} files)\n`);
