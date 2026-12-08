#!/usr/bin/env node
/**
 * 1-command v7.0.0 project bootstrap (100% Node.js, <5 seconds, zero bash).
 *
 * Usage:
 *   node scripts/setup-project.mjs <target-dir> [--name "<Project>"] [--visual] [--deploy] [--standalone] [--with-skills]
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TEMPLATE_ROOT = path.resolve(__dirname, "..");
const TEMPLATE_VERSION = "7.6.0";

function parseArgs(argv) {
  const pos = [];
  const flags = { visual: false, deploy: false, standalone: false, withSkills: false, name: "" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--visual") flags.visual = true;
    else if (a === "--deploy") flags.deploy = true;
    else if (a === "--standalone") flags.standalone = true;
    else if (a === "--with-skills") flags.withSkills = true;
    else if (a === "--name" && argv[i + 1]) flags.name = argv[++i];
    else pos.push(a);
  }
  return { target: pos[0], flags };
}

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function copyFileSafe(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function copyDirRecursive(srcDir, dstDir, copied = [], rootDst = dstDir) {
  if (!fs.existsSync(srcDir)) return copied;
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, ent.name);
    const d = path.join(dstDir, ent.name);
    if (ent.isDirectory()) copyDirRecursive(s, d, copied, rootDst);
    else {
      copyFileSafe(s, d);
      copied.push(path.relative(rootDst, d).replace(/\\/g, "/"));
    }
  }
  return copied;
}

const { target, flags } = parseArgs(process.argv.slice(2));
if (!target) {
  console.error("Usage: node scripts/setup-project.mjs <target-dir> [--name \"<Project>\"] [--visual] [--deploy] [--with-skills]");
  process.exit(1);
}

const dstRoot = path.resolve(target);
if (dstRoot.toLowerCase() === TEMPLATE_ROOT.toLowerCase()) {
  console.error("REFUSED: Target directory cannot be the template repository itself.");
  process.exit(1);
}
const projectName = flags.name || path.basename(dstRoot);
fs.mkdirSync(dstRoot, { recursive: true });

// Template-owned infrastructure files (synced on updates)
const templateFiles = [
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

// Project-owned starter files (created only if absent, never overwritten by sync)
const starterFiles = [
  ["templates/project-starter/AGENTS.md", "AGENTS.md"],
  ["templates/project-starter/GEMINI.md", "GEMINI.md"],
  ["templates/project-starter/CLAUDE.md", "CLAUDE.md"],
  ["templates/project-starter/PROJECT_SPEC.md", "PROJECT_SPEC.md"],
  ["templates/project-starter/tasks/pinboard.md", "tasks/pinboard.md"],
  ["templates/project-starter/tasks/current.md", "tasks/current.md"],
  ["templates/project-starter/tasks/lessons.md", "tasks/lessons.md"],
  ["templates/project-starter/docs/accepted-locks.json", "docs/accepted-locks.json"],
  ["templates/project-starter/.agents/linked-projects.json", ".agents/linked-projects.json"],
];

if (flags.visual) {
  starterFiles.push(
    ["templates/project-starter/.agents/visual-qa.json", ".agents/visual-qa.json"],
    ["templates/project-starter/.agents/art-style-contract.json", ".agents/art-style-contract.json"]
  );
}
if (flags.deploy) {
  starterFiles.push(["templates/project-starter/infra/servers.json", "infra/servers.json"]);
}

const manifestFiles = {};

// Zero-Copy Global Hub is the default: only copy template scripts/hooks into repo if --standalone is passed
if (flags.standalone) {
  for (const rel of templateFiles) {
    const src = path.join(TEMPLATE_ROOT, rel);
    const dst = path.join(dstRoot, rel);
    if (!fs.existsSync(src)) {
      console.error(`Missing template source file: ${rel}`);
      process.exit(1);
    }
    copyFileSafe(src, dst);
    manifestFiles[rel] = { owner: "template", sha256: sha256(dst) };
  }
}

// Optionally copy workspace skills (not needed with Global Hub / yokhan-core plugin)
if (flags.withSkills) {
  const copiedSkills = copyDirRecursive(
    path.join(TEMPLATE_ROOT, ".agents", "skills"),
    path.join(dstRoot, ".agents", "skills"),
    [],
    dstRoot
  );
  for (const rel of copiedSkills) {
    manifestFiles[rel] = { owner: "template", sha256: sha256(path.join(dstRoot, rel)) };
  }
}

for (const [srcRel, dstRel] of starterFiles) {
  const src = path.join(TEMPLATE_ROOT, srcRel);
  const dst = path.join(dstRoot, dstRel);
  if (!fs.existsSync(src)) {
    console.error(`Missing starter file: ${srcRel}`);
    process.exit(1);
  }
  if (!fs.existsSync(dst)) {
    let content = fs.readFileSync(src, "utf8");
    content = content.replace(/\{\{PROJECT_NAME\}\}/g, () => projectName);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, content, "utf8");
  }
  manifestFiles[dstRel] = { owner: "project", sha256: sha256(dst) };
}

const manifest = {
  schemaVersion: 3,
  template_version: TEMPLATE_VERSION,
  mode: flags.standalone ? "standalone" : "global-hub",
  bootstrappedAt: new Date().toISOString(),
  options: { visual: flags.visual, deploy: flags.deploy, standalone: flags.standalone, withSkills: flags.withSkills },
  files: manifestFiles,
};

fs.writeFileSync(
  path.join(dstRoot, ".template-manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
  "utf8"
);

console.log(`Initialized "${projectName}" with agent-project-template v${TEMPLATE_VERSION} (${manifest.mode})`);
console.log(`Location: ${dstRoot}`);
console.log(`Files registered: ${Object.keys(manifestFiles).length} (template: ${Object.values(manifestFiles).filter((x) => x.owner === "template").length}, project: ${Object.values(manifestFiles).filter((x) => x.owner === "project").length})`);
