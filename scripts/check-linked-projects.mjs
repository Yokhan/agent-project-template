#!/usr/bin/env node
/**
 * Cross-project asset, design-system, and reference sync checker.
 * Reads project-owned `.agents/linked-projects.json`.
 *
 * Usage:
 *   node scripts/check-linked-projects.mjs [--root <dir>] [--sync] [--dry-run] [--json] [--strict]
 */
import path from "node:path";
import { evaluateLinkedProjects, syncLinkedMirrors } from "./lib/linked-projects-core.mjs";

const args = process.argv.slice(2);
const rootIdx = args.indexOf("--root");
const ROOT = path.resolve(rootIdx >= 0 && args[rootIdx + 1] ? args[rootIdx + 1] : process.cwd());
const doSync = args.includes("--sync");
const dryRun = args.includes("--dry-run");
const asJson = args.includes("--json");
const strict = args.includes("--strict");

if (doSync) {
  const syncedRes = syncLinkedMirrors(ROOT, { dryRun });
  if (asJson) {
    console.log(JSON.stringify(syncedRes, null, 2));
  } else {
    console.log(`=== Linked Projects Mirror Sync (${path.basename(ROOT)})${dryRun ? " [DRY-RUN]" : ""} ===`);
    if (syncedRes.synced.length === 0) {
      console.log("All declared mirrors are already up to date.");
    } else {
      for (const s of syncedRes.synced) {
        console.log(`  ${dryRun ? "WOULD SYNC" : "SYNCED"} [${s.linkName}] ${s.source} -> ${s.repo}/${s.target} (${s.type})`);
      }
    }
    for (const w of syncedRes.warnings) console.log(`  WARN: ${w}`);
    for (const e of syncedRes.errors) console.log(`  ERROR: ${e}`);
  }
  process.exit(syncedRes.errors.length > 0 ? 1 : 0);
}

const res = evaluateLinkedProjects(ROOT, { changedFiles: null, runScripts: true });

if (asJson) {
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.errors.length > 0 || (strict && res.warnings.length > 0) ? 1 : 0);
}

console.log(`=== Linked Projects Check (${path.basename(ROOT)}) ===`);
if (!res.configured) {
  console.log("No .agents/linked-projects.json configured (standalone project).");
}
console.log(`Warnings: ${res.warnings.length} | Errors: ${res.errors.length}`);
for (const w of res.warnings) console.log(`  WARN: ${w}`);
for (const e of res.errors) console.log(`  ERROR: ${e}`);

if (res.errors.length > 0 || (strict && res.warnings.length > 0)) {
  if (res.mirrorDrifts.length > 0) {
    console.log("Tip: run `node scripts/tpl.mjs links --sync` to synchronize declared mirrors.");
  }
  process.exit(1);
}
console.log("PASS: Linked projects check clean.");
