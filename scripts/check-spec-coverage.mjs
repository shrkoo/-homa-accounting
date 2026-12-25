import { readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const ignoredDirectories = new Set([".git", "node_modules", ".wrangler", "playwright-report", "test-results", "finance-test-results", "production-test-results"]);
const activeConfigs = ["playwright.config.mjs", "playwright.finance.config.mjs", "playwright.production.config.mjs"];

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) return [];
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

const specs = walk(root).filter(path => /\.spec\.[^.]+$/.test(path)).map(path => relative(root, path).replaceAll("\\", "/")).sort();
if (!specs.length) throw new Error("No Playwright spec files found in the repository.");

for (const spec of specs) {
  const check = spawnSync(process.execPath, ["--check", resolve(root, spec)], { encoding: "utf8" });
  if (check.status !== 0) {
    process.stderr.write(check.stderr || check.stdout || "");
    throw new Error("Syntax check failed: " + spec);
  }
}

const discovered = new Set();
for (const config of activeConfigs) {
  const result = spawnSync("npx", ["playwright", "test", "--list", "--config=" + config], { cwd: root, encoding: "utf8", env: process.env });
  const output = (result.stdout || "") + "\n" + (result.stderr || "");
  if (result.status !== 0) {
    process.stderr.write(output);
    throw new Error("Playwright test discovery failed for " + config);
  }
  for (const spec of specs) {
    const shortPath = spec.startsWith("tests/") ? spec.slice("tests/".length) : spec;
    if (output.includes(spec) || output.includes(shortPath)) discovered.add(spec);
  }
}

const missing = specs.filter(spec => !discovered.has(spec));
console.log("Repository Playwright spec coverage:");
for (const spec of specs) console.log((discovered.has(spec) ? "COVERED " : "MISSING ") + spec);
if (missing.length) throw new Error("Spec files not discovered by any CI Playwright config: " + missing.join(", "));
console.log("PASS: all " + specs.length + " repository spec files are syntax-valid and discoverable by CI.");
