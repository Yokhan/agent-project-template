#!/usr/bin/env node
/**
 * Stage and install Antigravity plugins (`yokhan-core` and `yokhan-visual-qa`)
 * from canonical template source into `plugins/` and `~/.gemini/config/plugins/`.
 * Never modifies `~/.gemini/config/config.json`.
 *
 * Usage:
 *   node scripts/install-plugins.mjs [--stage-only] [--target-dir <dir>]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const stageOnly = args.includes("--stage-only");
const targetIdx = args.indexOf("--target-dir");
const installBase = targetIdx >= 0 && args[targetIdx + 1]
  ? path.resolve(args[targetIdx + 1])
  : path.join(os.homedir(), ".gemini", "config", "plugins");

function copyFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function syncDirInPlace(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  const srcEntries = fs.readdirSync(src, { withFileTypes: true });
  const keepNames = new Set(srcEntries.map((e) => e.name));
  // 1. Copy / overwrite all current files first (zero downtime for live hook callers!)
  for (const ent of srcEntries) {
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) syncDirInPlace(s, d);
    else copyFile(s, d);
  }
  // 2. Remove stale files/dirs that no longer exist in src (tolerant of busy Windows handles)
  for (const ent of fs.readdirSync(dst, { withFileTypes: true })) {
    if (keepNames.has(ent.name)) continue;
    const stale = path.join(dst, ent.name);
    try {
      fs.rmSync(stale, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
    } catch {
      // Skip locked stale handle on Windows rather than failing live install
    }
  }
}

function stagePlugin(name, { includeRules, skillFilter }) {
  const pRoot = path.join(ROOT, "plugins", name);
  // Reset generated subdirs (keep plugin.json and hooks.json)
  for (const sub of ["rules", "skills", "scripts"]) {
    const sp = path.join(pRoot, sub);
    if (fs.existsSync(sp)) fs.rmSync(sp, { recursive: true, force: true });
  }

  // Bundle hook runtime scripts so plugin is 100% self-contained
  for (const rel of [
    "scripts/run-hook.mjs",
    "scripts/asset-qa-verdict.mjs",
    "scripts/check-linked-projects.mjs",
    "scripts/lib/hook-core.mjs",
    "scripts/lib/visual-qa-core.mjs",
    "scripts/lib/text-policy.mjs",
    "scripts/lib/linked-projects-core.mjs",
    "scripts/lib/skill-overrides.mjs",
  ]) {
    copyFile(path.join(ROOT, rel), path.join(pRoot, rel));
  }

  if (includeRules) {
    // Plain markdown without frontmatter per Antigravity plugin rules spec
    copyFile(path.join(ROOT, "AGENTS.md"), path.join(pRoot, "rules", "AGENTS.md"));
  }

  const skillsSrc = path.join(ROOT, ".agents", "skills");
  for (const ent of fs.readdirSync(skillsSrc, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    if (!skillFilter(ent.name)) continue;
    syncDirInPlace(path.join(skillsSrc, ent.name), path.join(pRoot, "skills", ent.name));
  }

  return pRoot;
}

const visualSkills = new Set(["visual-asset-qa", "image-prompt-craft", "design-system-guard", "ux-browser-audit"]);

const coreDir = stagePlugin("yokhan-core", {
  includeRules: true,
  skillFilter: (n) => !visualSkills.has(n),
});

const visualDir = stagePlugin("yokhan-visual-qa", {
  includeRules: false,
  skillFilter: (n) => visualSkills.has(n),
});

console.log(`Staged plugins:\n  - ${coreDir}\n  - ${visualDir}`);

if (!stageOnly) {
  for (const [name, src] of [
    ["yokhan-core", coreDir],
    ["yokhan-visual-qa", visualDir],
  ]) {
    const dst = path.join(installBase, name);
    syncDirInPlace(src, dst);
    console.log(`Installed plugin -> ${dst}`);
  }
}
