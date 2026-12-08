#!/usr/bin/env node
/**
 * Adaptive Skill Evolution & Data-Driven Lesson Distillation CLI (v7.6.0).
 *
 * Subcommands:
 *   record  --skill <name> --rule "<text>" --reason "<feedback>" [--ban "<regex>"] [--ref "<path>"] [--family "<group:a,b>"] [--min-length <N>] [--scope project|global-candidate] [--outcome accepted|rejected] [--root <dir>]
 *   list    [--root <dir>] [--json]
 *   prune   --skill <name> --id <ruleId|pattern> [--root <dir>]
 *   distill [--days 30] [--min-projects 2] [--min-evidence 3] [--scan-root <dir>] [--json]
 */
import os from "node:os";
import path from "node:path";
import {
  distillLessons,
  getDefaultJournalPath,
  loadAllSkillOverrides,
  pruneSkillRule,
  recordSkillLesson,
} from "./lib/skill-overrides.mjs";

const args = process.argv.slice(2);
const sub = args[0];

function getFlag(name, fallback = "") {
  const idx = args.indexOf(name);
  return idx >= 0 && args[idx + 1] !== undefined ? args[idx + 1] : fallback;
}

function getAllFlags(name) {
  const vals = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name && args[i + 1] !== undefined) vals.push(args[i + 1]);
  }
  return vals;
}

if (!sub || sub === "help" || sub === "--help") {
  console.log("Usage: node scripts/tpl.mjs evolve <record|list|prune|distill> [options]");
  console.log("  record   --skill <name> --rule \"...\" --reason \"...\" [--ban \"<regex>\"] [--ref \"<path>\"] [--family \"grp:a.tsx,b.tsx\"] [--min-length N] [--scope project|global-candidate] [--root <dir>]");
  console.log("  list     [--root <dir>] [--json]");
  console.log("  prune    --skill <name> --id <ruleId|pattern> [--root <dir>]");
  console.log("  distill  [--days 30] [--min-projects 2] [--min-evidence 3] [--scan-root <dir>] [--json]");
  process.exit(0);
}

const repoRoot = path.resolve(getFlag("--root", process.cwd()));
const journalPath = getFlag("--journal", "") ? path.resolve(getFlag("--journal")) : getDefaultJournalPath();
const asJson = args.includes("--json");

try {
  if (sub === "record") {
    const skill = getFlag("--skill");
    const rule = getFlag("--rule");
    const reason = getFlag("--reason");
    const banPattern = getFlag("--ban");
    const banReason = getFlag("--ban-reason");
    const preferredRef = getFlag("--ref");
    const siblingFamily = getFlag("--family");
    const minLenRaw = getFlag("--min-length");
    const minLength = minLenRaw ? Number(minLenRaw) : undefined;
    const scope = getFlag("--scope", "project");
    const outcome = getFlag("--outcome", "accepted");
    const tags = getFlag("--tags", "").split(",").map((s) => s.trim()).filter(Boolean);

    const res = recordSkillLesson({
      repoRoot,
      skill,
      rule,
      reason,
      banPattern,
      banReason,
      preferredRef,
      siblingFamily,
      minLength,
      scope,
      outcome,
      tags,
      journalPath,
    });

    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(`PASS: Recorded adaptive lesson for "${res.entry.skill}" in ${res.overridePath}`);
      if (res.entry.rule) console.log(`  Rule [${res.entry.ruleId}] (evidence=${res.entry.evidenceCount}): ${res.entry.rule}`);
      if (res.entry.banPattern) console.log(`  Live PreToolUse ban: /${res.entry.banPattern}/`);
      console.log(`  Logged to global lessons dataset: ${journalPath}`);
    }
    process.exit(0);
  }

  if (sub === "list") {
    const overrides = loadAllSkillOverrides(repoRoot);
    if (asJson) {
      console.log(JSON.stringify(overrides, null, 2));
      process.exit(0);
    }
    if (overrides.length === 0) {
      console.log(`No project skill overrides found in ${path.join(repoRoot, ".agents", "skill-overrides")}`);
      process.exit(0);
    }
    console.log(`=== Active Project Skill Overrides (${path.basename(repoRoot)}) ===`);
    for (const { skill, data } of overrides) {
      const rules = (data.projectRules || []).filter((r) => r.status !== "pruned");
      const bans = data.bannedPatterns || [];
      console.log(`\n[${skill}] rules=${rules.length} | bans=${bans.length} | refs=${(data.preferredRefs || []).length}`);
      for (const r of rules) {
        console.log(`  - (${r.id}, ev=${r.evidenceCount || 1}, ${r.scope || "project"}) ${r.rule}`);
      }
      for (const b of bans) {
        console.log(`  - BAN /${b.pattern}/ (${b.reason})`);
      }
    }
    process.exit(0);
  }

  if (sub === "prune") {
    const skill = getFlag("--skill");
    const id = getFlag("--id");
    const res = pruneSkillRule({ repoRoot, skill, id });
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else if (res.removed) {
      console.log(`PASS: Pruned "${id}" from ${res.overridePath}`);
    } else {
      console.log(`No matching rule/pattern "${id}" found in ${skill}.`);
    }
    process.exit(res.removed ? 0 : 1);
  }

  if (sub === "distill") {
    const days = Number(getFlag("--days", "30"));
    const minProjects = Number(getFlag("--min-projects", "2"));
    const minEvidence = Number(getFlag("--min-evidence", "3"));
    const explicitRoots = getAllFlags("--scan-root").map((r) => path.resolve(r));
    const defaultProjectsRoot = path.join(os.homedir(), "Documents", "Projects");
    const scanRoots = explicitRoots.length > 0 ? explicitRoots : [defaultProjectsRoot];

    const report = distillLessons({
      journalPath,
      scanRoots,
      days,
      minProjects,
      minEvidence,
    });

    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
      process.exit(0);
    }

    console.log(`=== Global Template Learning Distillation (last ${report.windowDays}d) ===`);
    console.log(`Journal entries: ${report.journalEntries} | Projects with overrides scanned: ${report.scannedProjects.length}`);
    console.log(`\nReady to Promote to Global Template (${report.promoteCandidates.length}):`);
    if (report.promoteCandidates.length === 0) {
      console.log("  (none yet — record project lessons via `tpl.mjs evolve record` as feedback arrives)");
    }
    for (const c of report.promoteCandidates) {
      console.log(`  * [${c.skill}] (${c.projectCount} proj: ${c.projects.join(", ")}, evidence=${c.evidence}) -> ${c.suggestedTarget}`);
      console.log(`    ${c.rule}`);
      if (c.reasons.length > 0) console.log(`    Why: ${c.reasons.join(" | ")}`);
    }
    console.log(`\nProject-Specific Only (${report.projectOnly.length} — keep local, do not bloat global template):`);
    for (const c of report.projectOnly.slice(0, 10)) {
      console.log(`  - [${c.skill}] (${c.projects.join(", ")}, ev=${c.evidence}) ${c.rule}`);
    }
    const topHooks = Object.entries(report.hookSignals).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (topHooks.length > 0) {
      console.log(`\nTop Hook Telemetry Signals: ${topHooks.map(([k, v]) => `${k}=${v}`).join(", ")}`);
    }
    process.exit(0);
  }

  console.error(`Unknown subcommand "${sub}". Use record | list | prune | distill.`);
  process.exit(1);
} catch (err) {
  console.error(`ERROR: ${err.message}`);
  process.exit(1);
}
