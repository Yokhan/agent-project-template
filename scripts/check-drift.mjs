#!/usr/bin/env node
/**
 * Smart drift detector for v7.0.0 projects and template source.
 * Ignores immutable historical docs (docs/RELEASE_V*.md, tasks/history/*).
 */
import fs from "node:fs";
import path from "node:path";
import { walkTextFiles, checkFilesTextPolicy } from "./lib/text-policy.mjs";
import { evaluateLinkedProjects } from "./lib/linked-projects-core.mjs";

const args = process.argv.slice(2);
const rootIdx = args.indexOf("--root");
const ROOT = path.resolve(rootIdx >= 0 && args[rootIdx + 1] ? args[rootIdx + 1] : process.cwd());

const errors = [];
const warnings = [];

const SECRET_RE = /(?:ghp_[A-Za-z0-9]{36}|sk-[A-Za-z0-9]{32,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----)/;

function lineCount(rel) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) return 0;
  return fs.readFileSync(p, "utf8").split(/\r?\n/).length;
}

// 1. Hot-memory and handoff budgets (aligned with validate-template.mjs)
const agentsLines = lineCount("AGENTS.md");
if (agentsLines === 0) errors.push("Missing AGENTS.md");
else {
  if (agentsLines > 120) warnings.push(`AGENTS.md has ${agentsLines} lines (recommended <= 120)`);
  const agentsBytes = Buffer.byteLength(fs.readFileSync(path.join(ROOT, "AGENTS.md"), "utf8"), "utf8");
  if (agentsBytes > 7200) warnings.push(`AGENTS.md is ${agentsBytes} bytes (recommended <= 7200 bytes)`);
}

const pinLines = lineCount("tasks/pinboard.md");
if (pinLines > 60) warnings.push(`tasks/pinboard.md has ${pinLines} lines (keep <= 60 so compaction rehydration stays sharp)`);

const curLines = lineCount("tasks/current.md");
if (curLines > 120) warnings.push(`tasks/current.md has ${curLines} lines (archive completed waves to tasks/history/)`);

const lessonsPath = path.join(ROOT, "tasks", "lessons.md");
if (fs.existsSync(lessonsPath)) {
  const entries = (fs.readFileSync(lessonsPath, "utf8").match(/^### /gm) || []).length;
  if (entries > 40) {
    warnings.push(`tasks/lessons.md has ${entries} active entries (>40). Run agy-retro / distill into rules & archive old entries.`);
  }
}

// 2. Native hooks presence (workspace .agents/hooks.json is optional/disabled when global yokhan-core plugin is installed)
const hasGlobalCorePlugin = fs.existsSync(path.join(process.env.USERPROFILE || process.env.HOME || "", ".gemini", "config", "plugins", "yokhan-core", "hooks.json"));
if (!hasGlobalCorePlugin && !fs.existsSync(path.join(ROOT, ".agents", "hooks.json"))) {
  warnings.push("No workspace .agents/hooks.json and no global yokhan-core plugin found");
}

// 3. Text policy + secret scan (skip tasks/history/)
const textFiles = walkTextFiles(ROOT).filter((f) => {
  const rel = path.relative(ROOT, f).replace(/\\/g, "/");
  return !rel.startsWith("tasks/history/");
});

const textFailures = checkFilesTextPolicy(textFiles, ROOT);
for (const f of textFailures) {
  errors.push(`Text policy [${f.file}]: ${f.errors.map((e) => e.message).join("; ")}`);
}

for (const abs of textFiles) {
  const rel = path.relative(ROOT, abs).replace(/\\/g, "/");
  if (rel === "scripts/check-drift.mjs" || rel === "scripts/test-template.mjs") continue;
  const txt = fs.readFileSync(abs, "utf8");
  if (SECRET_RE.test(txt)) {
    errors.push(`Potential secret detected in ${rel}`);
  }
}

// 4. Golden Locks check (if present)
const lockFile = path.join(ROOT, "docs", "accepted-locks.json");
if (fs.existsSync(lockFile)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(lockFile, "utf8"));
    for (const l of parsed.locks || []) {
      if (l.path && !fs.existsSync(path.join(ROOT, l.path))) {
        warnings.push(`Golden Lock target missing on disk: ${l.path}`);
      }
    }
  } catch (e) {
    errors.push(`Invalid JSON in docs/accepted-locks.json: ${e.message}`);
  }
}

// 5. Cross-project links & mirrors check (if .agents/linked-projects.json or file:../ deps exist)
const linkedRes = evaluateLinkedProjects(ROOT, { changedFiles: null, runScripts: true });
for (const w of linkedRes.warnings) warnings.push(w);
for (const e of linkedRes.errors) errors.push(e);

console.log(`=== Drift Check (${path.basename(ROOT)}) ===`);
console.log(`Checked ${textFiles.length} text files | Warnings: ${warnings.length} | Errors: ${errors.length}`);
for (const w of warnings) console.log(`  WARN: ${w}`);
for (const e of errors) console.log(`  ERROR: ${e}`);

if (errors.length > 0) process.exit(1);
console.log("PASS: Drift check clean.");
