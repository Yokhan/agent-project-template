#!/usr/bin/env node
/**
 * Zero-Copy Global Hub installer for agent-project-template v7.2.0.
 * Publishes one canonical runtime (~/.yokhan-agent/) and wires:
 *   - Antigravity (Google): ~/.gemini/config/plugins/{yokhan-core,yokhan-visual-qa}
 *   - Claude Code:          ~/.claude/{CLAUDE.md (managed block), skills/, settings.json (non-destructive hook merge)}
 *   - Codex CLI (GPT):      ~/.codex/{AGENTS.md (managed block), skills/, hooks.json (non-destructive hook merge)}
 *
 * Preserves ALL existing user rules, Orca hooks, custom skills, tokens, and model settings.
 * Supports atomic rollback via `--rollback`.
 *
 * Usage:
 *   node scripts/install-global.mjs [--dry-run] [--skip-tests] [--rollback] [--home <dir>]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TEMPLATE_ROOT = path.resolve(__dirname, "..");
const TEMPLATE_VERSION = "7.6.0";

const START_MARKER = "<!-- YOKHAN-AGENT-HUB:START -->";
const END_MARKER = "<!-- YOKHAN-AGENT-HUB:END -->";
const HUB_TAG = ".yokhan-agent";

function parseArgs(argv) {
  const opts = { dryRun: false, check: false, skipTests: false, rollback: false, home: os.homedir() };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--check") opts.check = true;
    else if (a === "--skip-tests") opts.skipTests = true;
    else if (a === "--rollback") opts.rollback = true;
    else if (a === "--home" && argv[i + 1]) opts.home = path.resolve(argv[++i]);
  }
  return opts;
}

function copyFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else copyFile(s, d);
  }
}

function upsertManagedBlock(filePath, blockBody, dryRun) {
  const existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
  const fullBlock = `${START_MARKER}\n${blockBody.trim()}\n${END_MARKER}`;
  let next;
  const re = new RegExp(`${START_MARKER.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\S]*?${END_MARKER.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
  if (re.test(existing)) {
    next = existing.replace(re, fullBlock);
  } else if (existing.trim().length > 0) {
    next = existing.replace(/\s*$/, "") + "\n\n" + fullBlock + "\n";
  } else {
    next = fullBlock + "\n";
  }
  if (!dryRun) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, next, "utf8");
  }
  return existing !== next;
}

function isHubHookEntry(entry) {
  const s = JSON.stringify(entry || {});
  return s.includes(HUB_TAG) && s.includes("run-hook.mjs");
}

function mergeHookMap(existingHooksObj, desiredEvents) {
  const out = existingHooksObj && typeof existingHooksObj === "object" ? { ...existingHooksObj } : {};
  for (const [ev, newEntries] of Object.entries(desiredEvents)) {
    const prevList = Array.isArray(out[ev]) ? out[ev] : [];
    const kept = prevList.filter((e) => !isHubHookEntry(e));
    out[ev] = [...kept, ...newEntries];
  }
  return out;
}

const opts = parseArgs(process.argv.slice(2));
const HOME = opts.home;
const HUB_DIR = path.join(HOME, ".yokhan-agent");
const PREV_DIR = path.join(HOME, ".yokhan-agent.prev");
const CLAUDE_DIR = path.join(HOME, ".claude");
const CODEX_DIR = path.join(HOME, ".codex");
const AGY_PLUGINS_DIR = path.join(HOME, ".gemini", "config", "plugins");

if (opts.check) {
  const mismatches = [];
  const hubMf = path.join(HUB_DIR, "hub-manifest.json");
  if (!fs.existsSync(hubMf)) mismatches.push(`Missing ${hubMf}`);
  else {
    try {
      const v = JSON.parse(fs.readFileSync(hubMf, "utf8")).version;
      if (v !== TEMPLATE_VERSION) mismatches.push(`Global Hub is v${v} (expected v${TEMPLATE_VERSION})`);
    } catch { mismatches.push(`Corrupt ${hubMf}`); }
  }
  for (const pName of ["yokhan-core", "yokhan-visual-qa"]) {
    const pj = path.join(AGY_PLUGINS_DIR, pName, "plugin.json");
    if (!fs.existsSync(pj)) mismatches.push(`Missing plugin ${pName}`);
    else {
      try {
        const v = JSON.parse(fs.readFileSync(pj, "utf8")).version;
        if (v !== TEMPLATE_VERSION) mismatches.push(`Plugin ${pName} is v${v} (expected v${TEMPLATE_VERSION})`);
      } catch { mismatches.push(`Corrupt ${pj}`); }
    }
  }
  if (mismatches.length > 0) {
    console.error(`FAIL: Global Hub drift detected:\n${mismatches.map((m) => `  - ${m}`).join("\n")}`);
    process.exit(1);
  }
  console.log(`PASS: Global Hub & Antigravity plugins match v${TEMPLATE_VERSION}.`);
  process.exit(0);
}

if (opts.rollback) {
  const metaPath = path.join(PREV_DIR, "rollback-meta.json");
  if (!fs.existsSync(metaPath)) {
    console.error(`No previous Global Hub backup found at ${metaPath}`);
    process.exit(1);
  }
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  if (fs.existsSync(path.join(PREV_DIR, "hub"))) {
    if (fs.existsSync(HUB_DIR)) fs.rmSync(HUB_DIR, { recursive: true, force: true });
    copyDir(path.join(PREV_DIR, "hub"), HUB_DIR);
  }
  for (const f of meta.files || []) {
    const bSrc = path.join(PREV_DIR, "files", f.key);
    if (f.existed && fs.existsSync(bSrc)) {
      copyFile(bSrc, f.absPath);
    } else if (!f.existed && fs.existsSync(f.absPath)) {
      fs.rmSync(f.absPath, { force: true });
    }
  }
  console.log(`Global Hub rolled back cleanly from ${PREV_DIR}`);
  process.exit(0);
}

// 1. Pre-flight validation gate (never publish broken template globally!)
if (!opts.skipTests) {
  execFileSync(process.execPath, [path.join(TEMPLATE_ROOT, "scripts", "validate-template.mjs")], { stdio: "inherit" });
}

// 2. Snapshot rollback backup
const managedGlobalFiles = [
  { key: "claude_settings.json", absPath: path.join(CLAUDE_DIR, "settings.json") },
  { key: "claude_CLAUDE.md", absPath: path.join(CLAUDE_DIR, "CLAUDE.md") },
  { key: "codex_AGENTS.md", absPath: path.join(CODEX_DIR, "AGENTS.md") },
  { key: "codex_hooks.json", absPath: path.join(CODEX_DIR, "hooks.json") },
];

if (!opts.dryRun) {
  if (fs.existsSync(PREV_DIR)) fs.rmSync(PREV_DIR, { recursive: true, force: true });
  fs.mkdirSync(PREV_DIR, { recursive: true });
  if (fs.existsSync(HUB_DIR)) {
    copyDir(HUB_DIR, path.join(PREV_DIR, "hub"));
  }
  const metaFiles = [];
  for (const f of managedGlobalFiles) {
    const existed = fs.existsSync(f.absPath);
    if (existed) copyFile(f.absPath, path.join(PREV_DIR, "files", f.key));
    metaFiles.push({ ...f, existed });
  }
  fs.writeFileSync(
    path.join(PREV_DIR, "rollback-meta.json"),
    JSON.stringify({ backedUpAt: new Date().toISOString(), files: metaFiles }, null, 2) + "\n",
    "utf8"
  );
}

// 3. Stage canonical runtime hub into ~/.yokhan-agent/
const HUB_SCRIPTS = [
  "scripts/run-hook.mjs",
  "scripts/asset-qa-verdict.mjs",
  "scripts/golden-lock.mjs",
  "scripts/check-drift.mjs",
  "scripts/check-ds-health.mjs",
  "scripts/skill-evolve.mjs",
  "scripts/check-linked-projects.mjs",
  "scripts/writing-library.mjs",
  "scripts/fleet-audit.mjs",
  "scripts/agy-retro.mjs",
  "scripts/doctor.mjs",
  "scripts/tpl.mjs",
  "scripts/lib/hook-core.mjs",
  "scripts/lib/visual-qa-core.mjs",
  "scripts/lib/text-policy.mjs",
  "scripts/lib/linked-projects-core.mjs",
  "scripts/lib/skill-overrides.mjs",
];

if (!opts.dryRun) {
  fs.mkdirSync(HUB_DIR, { recursive: true });
  // Preserve ~/.yokhan-agent/logs/ telemetry across updates; refresh scripts/ and skills/ cleanly
  for (const sub of ["scripts", "skills"]) {
    const sp = path.join(HUB_DIR, sub);
    if (fs.existsSync(sp)) fs.rmSync(sp, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  }
  for (const rel of HUB_SCRIPTS) {
    copyFile(path.join(TEMPLATE_ROOT, rel), path.join(HUB_DIR, rel));
  }
  copyDir(path.join(TEMPLATE_ROOT, ".agents", "skills"), path.join(HUB_DIR, "skills"));
  for (const doc of ["AGENTS.md", "GEMINI.md", "CLAUDE.md"]) {
    copyFile(path.join(TEMPLATE_ROOT, doc), path.join(HUB_DIR, doc));
  }
  fs.writeFileSync(
    path.join(HUB_DIR, "hub-manifest.json"),
    JSON.stringify({ version: TEMPLATE_VERSION, installedAt: new Date().toISOString(), source: TEMPLATE_ROOT }, null, 2) + "\n",
    "utf8"
  );
}

// 4. Antigravity (Google): install plugins yokhan-core & yokhan-visual-qa
if (!opts.dryRun) {
  execFileSync(
    process.execPath,
    [path.join(TEMPLATE_ROOT, "scripts", "install-plugins.mjs"), "--target-dir", AGY_PLUGINS_DIR],
    { stdio: "inherit" }
  );
}

// 5. Shared canonical skill sync for Claude Code & Codex CLI (ONLY touches our named skill dirs!)
const skillsSrcDir = path.join(TEMPLATE_ROOT, ".agents", "skills");
const skillNames = fs.readdirSync(skillsSrcDir, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name);

for (const targetSkillsRoot of [path.join(CLAUDE_DIR, "skills"), path.join(CODEX_DIR, "skills")]) {
  if (!opts.dryRun) {
    fs.mkdirSync(targetSkillsRoot, { recursive: true });
    for (const sName of skillNames) {
      const dst = path.join(targetSkillsRoot, sName);
      if (fs.existsSync(dst)) fs.rmSync(dst, { recursive: true, force: true });
      copyDir(path.join(skillsSrcDir, sName), dst);
    }
  }
}

const runHookPosix = path.join(HUB_DIR, "scripts", "run-hook.mjs").replace(/\\/g, "/");
const agentsCanonical = fs.readFileSync(path.join(TEMPLATE_ROOT, "AGENTS.md"), "utf8").trim();

// 6. Claude Code global rules + non-destructive hook merge in ~/.claude/settings.json
upsertManagedBlock(
  path.join(CLAUDE_DIR, "CLAUDE.md"),
  `# Yokhan Global Agent Rules (v${TEMPLATE_VERSION} — Global Hub)\n\n${agentsCanonical}\n\n- **Global CLI hub:** \`node "${path.join(HUB_DIR, "scripts", "tpl.mjs").replace(/\\/g, "/")}" <drift|links|lock|fleet|retro|writing-library>\`\n- Project-specific overrides live in the repo's local \`AGENTS.md\`, \`PROJECT_SPEC.md\`, \`tasks/pinboard.md\`, \`docs/accepted-locks.json\`, \`.agents/linked-projects.json\`, and \`.agents/skills/project-*\`.`,
  opts.dryRun
);

const claudeSettingsPath = path.join(CLAUDE_DIR, "settings.json");
let claudeSettings = {};
if (fs.existsSync(claudeSettingsPath)) {
  try { claudeSettings = JSON.parse(fs.readFileSync(claudeSettingsPath, "utf8")); } catch { claudeSettings = {}; }
}
claudeSettings.hooks = mergeHookMap(claudeSettings.hooks, {
  SessionStart: [{ hooks: [{ type: "command", command: `node "${runHookPosix}" --runtime claude --mode core --event SessionStart`, timeout: 20 }] }],
  PreCompact: [{ hooks: [{ type: "command", command: `node "${runHookPosix}" --runtime claude --mode core --event PreCompact`, timeout: 20 }] }],
  PreToolUse: [{ matcher: "Bash|Write|Edit|MultiEdit", hooks: [{ type: "command", command: `node "${runHookPosix}" --runtime claude --mode core --event PreToolUse`, timeout: 20 }] }],
  Stop: [{ hooks: [{ type: "command", command: `node "${runHookPosix}" --runtime claude --mode core --event Stop`, timeout: 20 }] }],
});
if (!opts.dryRun) {
  fs.mkdirSync(CLAUDE_DIR, { recursive: true });
  fs.writeFileSync(claudeSettingsPath, JSON.stringify(claudeSettings, null, 2) + "\n", "utf8");
}

// 7. Codex CLI (GPT) global rules (managed block preserving personal/Orca rules) + non-destructive hook merge
upsertManagedBlock(
  path.join(CODEX_DIR, "AGENTS.md"),
  `# Yokhan Global Engineering Core (v${TEMPLATE_VERSION} — Global Hub)\n\n${agentsCanonical}\n\n- **Global CLI hub:** \`node "${path.join(HUB_DIR, "scripts", "tpl.mjs").replace(/\\/g, "/")}" <drift|links|lock|fleet|retro|writing-library>\`\n- Project-specific overrides live in the repo's local \`AGENTS.md\`, \`PROJECT_SPEC.md\`, \`tasks/pinboard.md\`, \`docs/accepted-locks.json\`, \`.agents/linked-projects.json\`, and \`.agents/skills/project-*\`.`,
  opts.dryRun
);

const codexHooksPath = path.join(CODEX_DIR, "hooks.json");
let codexHooksDoc = { hooks: {} };
if (fs.existsSync(codexHooksPath)) {
  try { codexHooksDoc = JSON.parse(fs.readFileSync(codexHooksPath, "utf8")); } catch { codexHooksDoc = { hooks: {} }; }
}
codexHooksDoc.hooks = mergeHookMap(codexHooksDoc.hooks, {
  SessionStart: [{ hooks: [{ type: "command", command: `node "${runHookPosix}" --runtime codex --mode core --event SessionStart`, timeout: 20 }] }],
  PreToolUse: [{ matcher: "Bash|shell|apply_patch|exec_command", hooks: [{ type: "command", command: `node "${runHookPosix}" --runtime codex --mode core --event PreToolUse`, timeout: 20 }] }],
  Stop: [{ hooks: [{ type: "command", command: `node "${runHookPosix}" --runtime codex --mode core --event Stop`, timeout: 20 }] }],
});
if (!opts.dryRun) {
  fs.mkdirSync(CODEX_DIR, { recursive: true });
  fs.writeFileSync(codexHooksPath, JSON.stringify(codexHooksDoc, null, 2) + "\n", "utf8");
}

console.log(`${opts.dryRun ? "[DRY-RUN] " : ""}Global Hub v${TEMPLATE_VERSION} installed:`);
console.log(`  - Runtime Hub: ${HUB_DIR} (${HUB_SCRIPTS.length} scripts, ${skillNames.length} skills)`);
console.log(`  - Antigravity: ${AGY_PLUGINS_DIR}/{yokhan-core,yokhan-visual-qa}`);
console.log(`  - Claude Code: ${CLAUDE_DIR}/{CLAUDE.md, skills/, settings.json}`);
console.log(`  - Codex CLI:   ${CODEX_DIR}/{AGENTS.md, skills/, hooks.json}`);
console.log(`  - Rollback:    node scripts/tpl.mjs install-global --rollback`);
