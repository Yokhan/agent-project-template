#!/usr/bin/env node
/**
 * Safe transactional template updater for v7.0.0 projects (preview -> apply -> rollback).
 * Never overwrites project-owned files, tasks/*, project-* overlays, or accepted-locks.json.
 *
 * Usage:
 *   node scripts/sync-template.mjs <template-dir> <project-dir> --plan-file <plan.json>
 *   node scripts/sync-template.mjs <template-dir> <project-dir> --plan-file <plan.json> --apply [--backup-dir <dir>]
 *   node scripts/sync-template.mjs --rollback <backup-dir> <project-dir>
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const TEMPLATE_VERSION = "7.6.0";
const SYNCED_TEMPLATE_FILES = [
  ".agents/hooks.json",
  ".claude/settings.json",
  ".codex/hooks.json",
  ".codex/config.toml",
  "scripts/run-hook.mjs",
  "scripts/asset-qa-verdict.mjs",
  "scripts/golden-lock.mjs",
  "scripts/check-drift.mjs",
  "scripts/check-ds-health.mjs",
  "scripts/skill-evolve.mjs",
  "scripts/check-linked-projects.mjs",
  "scripts/writing-library.mjs",
  "scripts/tpl.mjs",
  "scripts/lib/hook-core.mjs",
  "scripts/lib/visual-qa-core.mjs",
  "scripts/lib/text-policy.mjs",
  "scripts/lib/linked-projects-core.mjs",
  "scripts/lib/skill-overrides.mjs",
];

function sha256(p) {
  return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
}

function parseArgs(argv) {
  const pos = [];
  const opts = { apply: false, overwriteConflicts: false, planFile: "", backupDir: "", rollback: "" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--apply") opts.apply = true;
    else if (a === "--overwrite-conflicts") opts.overwriteConflicts = true;
    else if (a === "--plan-file" && argv[i + 1]) opts.planFile = argv[++i];
    else if (a === "--backup-dir" && argv[i + 1]) opts.backupDir = argv[++i];
    else if (a === "--rollback" && argv[i + 1]) opts.rollback = argv[++i];
    else pos.push(a);
  }
  return { pos, opts };
}

function isProtectedPath(rel) {
  const n = rel.replace(/\\/g, "/");
  return (
    n.startsWith("tasks/") ||
    n.startsWith("brain/") ||
    n.startsWith("src/") ||
    n === "PROJECT_SPEC.md" ||
    n === "docs/accepted-locks.json" ||
    n === ".agents/linked-projects.json" ||
    n === ".agents/visual-qa.json" ||
    n === ".agents/art-style-contract.json" ||
    n === ".agents/honesty-gate.json" ||
    n === ".agents/ds-ripple.json" ||
    n.startsWith(".agents/skill-overrides/") ||
    n === "infra/servers.json" ||
    n.includes("/project-") ||
    n.startsWith("project-")
  );
}

function readJsonSafe(filePath, label) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (e) {
    console.error(`Failed to parse ${label} (${filePath}): ${e.message}`);
    process.exit(1);
  }
}

function collectSyncedFiles(templateDir, manifest) {
  const list = [...SYNCED_TEMPLATE_FILES];
  if (manifest?.options?.withSkills) {
    const skillsRoot = path.join(templateDir, ".agents", "skills");
    if (fs.existsSync(skillsRoot)) {
      const walk = (d) => {
        for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
          const full = path.join(d, ent.name);
          if (ent.isDirectory()) walk(full);
          else list.push(path.relative(templateDir, full).replace(/\\/g, "/"));
        }
      };
      walk(skillsRoot);
    }
  }
  return list;
}

const { pos, opts } = parseArgs(process.argv.slice(2));

if (opts.rollback) {
  const backupDir = path.resolve(opts.rollback);
  const projectDir = path.resolve(pos[0] || process.cwd());
  const metaPath = path.join(backupDir, "rollback-meta.json");
  if (!fs.existsSync(metaPath)) {
    console.error(`Rollback metadata not found: ${metaPath}`);
    process.exit(1);
  }
  const meta = readJsonSafe(metaPath, "rollback metadata");
  for (const rel of meta.backedUp || []) {
    const src = path.join(backupDir, "files", rel);
    const dst = path.join(projectDir, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
  for (const rel of meta.created || []) {
    const dst = path.join(projectDir, rel);
    if (fs.existsSync(dst)) fs.rmSync(dst, { force: true });
  }
  console.log(`Rollback complete: restored ${(meta.backedUp || []).length} file(s), removed ${(meta.created || []).length} newly added file(s).`);
  process.exit(0);
}

const templateDir = path.resolve(pos[0] || "");
const projectDir = path.resolve(pos[1] || "");

if (!pos[0] || !pos[1] || !opts.planFile) {
  console.error("Usage: sync-template.mjs <template-dir> <project-dir> --plan-file <plan.json> [--apply] [--backup-dir <dir>]");
  process.exit(1);
}
if (templateDir.toLowerCase() === projectDir.toLowerCase()) {
  console.error("REFUSED: Cannot self-sync the template repository into itself.");
  process.exit(1);
}

const planPath = path.resolve(opts.planFile);
if (planPath.toLowerCase().startsWith(projectDir.toLowerCase() + path.sep)) {
  console.error("REFUSED: --plan-file must be stored outside the target project directory.");
  process.exit(1);
}

const manifestPath = path.join(projectDir, ".template-manifest.json");
const manifest = fs.existsSync(manifestPath)
  ? readJsonSafe(manifestPath, "template manifest")
  : { schemaVersion: 2, template_version: "unknown", files: {} };

if (!opts.apply) {
  // PREVIEW MODE: compute exact digest-bound plan without writing to projectDir
  const actions = [];
  const conflicts = [];
  for (const rel of collectSyncedFiles(templateDir, manifest)) {
    if (isProtectedPath(rel)) continue;
    const src = path.join(templateDir, rel);
    const dst = path.join(projectDir, rel);
    if (!fs.existsSync(src)) continue;
    const srcHash = sha256(src);
    const entry = manifest.files?.[rel];
    if (entry?.owner === "project") continue;

    if (!fs.existsSync(dst)) {
      actions.push({ type: "create", path: rel, srcSha256: srcHash });
    } else {
      const dstHash = sha256(dst);
      if (dstHash === srcHash) continue;
      if (entry?.sha256 && dstHash !== entry.sha256 && !opts.overwriteConflicts) {
        conflicts.push({ path: rel, expectedSha256: entry.sha256, currentSha256: dstHash, templateSha256: srcHash });
      } else {
        actions.push({ type: "update", path: rel, prevSha256: dstHash, srcSha256: srcHash });
      }
    }
  }

  const plan = {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    targetVersion: TEMPLATE_VERSION,
    templateDir,
    projectDir,
    actions,
    conflicts,
  };
  fs.mkdirSync(path.dirname(planPath), { recursive: true });
  fs.writeFileSync(planPath, JSON.stringify(plan, null, 2) + "\n", "utf8");
  console.log(`Preview plan written: ${planPath}`);
  console.log(`Actions: ${actions.length} | Conflicts: ${conflicts.length}`);
  if (conflicts.length > 0) {
    for (const c of conflicts) console.log(`  CONFLICT: ${c.path}`);
    process.exit(2);
  }
  process.exit(0);
}

// APPLY MODE: verify plan binding & digests before modifying projectDir
if (!fs.existsSync(planPath)) {
  console.error(`Plan file not found: ${planPath}`);
  process.exit(1);
}
const plan = readJsonSafe(planPath, "sync plan");
if (path.resolve(plan.projectDir || "").toLowerCase() !== projectDir.toLowerCase()) {
  console.error("REFUSED: Plan projectDir does not match target project directory.");
  process.exit(1);
}
if (path.resolve(plan.templateDir || "").toLowerCase() !== templateDir.toLowerCase()) {
  console.error("REFUSED: Plan templateDir does not match template directory.");
  process.exit(1);
}
if ((plan.conflicts || []).length > 0 && !opts.overwriteConflicts) {
  console.error("REFUSED: Plan has unresolved conflicts.");
  process.exit(2);
}

const backupDir = path.resolve(opts.backupDir || `${planPath}.backup`);
if (backupDir.toLowerCase().startsWith(projectDir.toLowerCase() + path.sep) || backupDir.toLowerCase() === projectDir.toLowerCase()) {
  console.error("REFUSED: --backup-dir must be outside the target project directory.");
  process.exit(1);
}

for (const act of plan.actions || []) {
  const src = path.join(templateDir, act.path);
  const dst = path.join(projectDir, act.path);
  if (!fs.existsSync(src) || sha256(src) !== act.srcSha256) {
    console.error(`Digest mismatch for template source: ${act.path}. Re-run preview.`);
    process.exit(1);
  }
  if (act.type === "create" && fs.existsSync(dst)) {
    console.error(`Target already exists since preview: ${act.path}. Re-run preview.`);
    process.exit(1);
  }
  if (act.type === "update" && fs.existsSync(dst) && sha256(dst) !== act.prevSha256) {
    console.error(`Target changed since preview: ${act.path}. Re-run preview.`);
    process.exit(1);
  }
}
const backedUp = [];
const created = [];

if (fs.existsSync(manifestPath)) {
  const bDst = path.join(backupDir, "files", ".template-manifest.json");
  fs.mkdirSync(path.dirname(bDst), { recursive: true });
  fs.copyFileSync(manifestPath, bDst);
  backedUp.push(".template-manifest.json");
}

for (const act of plan.actions || []) {
  const src = path.join(templateDir, act.path);
  const dst = path.join(projectDir, act.path);
  if (fs.existsSync(dst)) {
    const bDst = path.join(backupDir, "files", act.path);
    fs.mkdirSync(path.dirname(bDst), { recursive: true });
    fs.copyFileSync(dst, bDst);
    backedUp.push(act.path);
  } else {
    created.push(act.path);
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  manifest.files = manifest.files || {};
  manifest.files[act.path] = { owner: "template", sha256: act.srcSha256 };
}

manifest.template_version = plan.targetVersion || TEMPLATE_VERSION;
manifest.syncedAt = new Date().toISOString();
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

fs.mkdirSync(backupDir, { recursive: true });
fs.writeFileSync(
  path.join(backupDir, "rollback-meta.json"),
  JSON.stringify({ createdAt: new Date().toISOString(), projectDir, backedUp, created }, null, 2) + "\n",
  "utf8"
);

console.log(`Applied ${(plan.actions || []).length} update(s) -> v${manifest.template_version}`);
console.log(`Rollback backup saved: ${backupDir}`);
