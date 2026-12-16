import fs from "node:fs";
import { execFileSync } from "node:child_process";
const baselinePath = "tests/known-failures.baseline.json";
const activePath = "tests/known-failures.json";
const baselineText = fs.readFileSync(baselinePath, "utf8");
let baselineHash = 0x811c9dc5;
for (let i = 0; i < baselineText.length; i++) {
  baselineHash ^= baselineText.charCodeAt(i);
  baselineHash = Math.imul(baselineHash, 0x01000193) >>> 0;
}
if (baselineHash.toString(16).padStart(8, "0") !== "0336c65a") {
  throw new Error("Immutable baseline failure manifest was changed.");
}
const baseline = JSON.parse(baselineText);
const active = JSON.parse(fs.readFileSync(activePath, "utf8"));
const previousActive = JSON.parse(execFileSync("git", ["show", "HEAD^:" + activePath], { encoding: "utf8" }));
const normalizeFile = value => {
  const file = String(value || "").replaceAll("\\\\", "/");
  const marker = file.lastIndexOf("/tests/");
  return marker >= 0 ? file.slice(marker + 1) : file;
};
const previousActiveKeys = new Set(previousActive.failures.map(x => [x.project, normalizeFile(x.file), x.title].join(" :: ")));
const key = x => [x.project, normalizeFile(x.file), x.title].join(" :: ");
const baselineMap = new Map(baseline.failures.map(x => [key(x), x]));
const activeMap = new Map(active.failures.map(x => [key(x), x]));
const errors = [];
for (const k of activeMap.keys()) {
  if (!baselineMap.has(k)) errors.push("ALLOWLIST GROWTH beyond original baseline is forbidden: " + k);
  if (!previousActiveKeys.has(k)) errors.push("KNOWN-FAILURES LIST MAY ONLY SHRINK; new entry added: " + k);
}
const files = process.argv.slice(2);
if (!files.length) throw new Error("No Playwright JSON reports supplied.");
const observed = new Map();
function visit(suite, inheritedFile = "") {
  const file = normalizeFile(suite.file || inheritedFile);
  for (const spec of suite.specs || []) {
    const specFile = normalizeFile(spec.file || file);
    for (const test of spec.tests || []) {
      const project = test.projectName || test.project || "";
      const rawStatus = test.status || test.results?.at(-1)?.status || "unknown";
      const status = rawStatus === "failed" || rawStatus === "timedOut" || rawStatus === "interrupted" ? "unexpected"
        : rawStatus === "passed" ? "expected" : rawStatus;
      const item = { project, file: specFile, title: spec.title || "", status, results: (test.results || []).map(r => r.status) };
      const k = key(item);
      const previous = observed.get(k) || [];
      previous.push(item);
      observed.set(k, previous);
    }
  }
  for (const child of suite.suites || []) visit(child, file);
}
for (const file of files) {
  if (!fs.existsSync(file)) throw new Error("Missing Playwright JSON report: " + file);
  const report = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const suite of report.suites || []) visit(suite);
}
for (const [k, baselineItem] of baselineMap) {
  const rows = observed.get(k) || [];
  if (!rows.length) { errors.push("BASELINE TEST MISSING (deletion/filter/skip not allowed): " + k); continue; }
  const isActive = activeMap.has(k);
  for (const row of rows) {
    if (isActive && row.status !== "unexpected") errors.push("KNOWN FAILURE no longer fails strictly (remove from active list only after confirmed pass): " + k + " [" + row.status + "]");
    if (!isActive && row.status !== "expected") errors.push("RESOLVED baseline test regressed or was skipped: " + k + " [" + row.status + "]");
  }
}
for (const [k, rows] of observed) {
  for (const row of rows) {
    if (row.status === "unexpected" && !baselineMap.has(k)) errors.push("NEW FAILURE outside baseline: " + k);
    if (row.status === "flaky") errors.push("FLAKY test (must be deterministic): " + k);
  }
}
if (errors.length) {
  console.error("Known-failure monotonicity gate FAILED:");
  for (const error of errors) console.error(" - " + error);
  process.exit(1);
}
console.log("Known-failure monotonicity gate passed. Baseline=" + baselineMap.size + ", active=" + activeMap.size + ".");
