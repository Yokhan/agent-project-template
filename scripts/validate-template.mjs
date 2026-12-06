#!/usr/bin/env node
/**
 * Validate template v7.0.0 integrity (zero bash, zero Python, cross-platform).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { walkTextFiles, checkFilesTextPolicy } from "./lib/text-policy.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const errors = [];
const warnings = [];

function check(cond, msg) {
  if (!cond) errors.push(msg);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function readJson(rel) {
  try {
    return JSON.parse(read(rel));
  } catch (e) {
    errors.push(`Invalid JSON in ${rel}: ${e.message}`);
    return null;
  }
}

// 1. Version consistency
const versionRe = /Template Version:\s*(\d+\.\d+\.\d+)/i;
const entryFiles = ["AGENTS.md", "GEMINI.md", "CLAUDE.md"];
const versions = {};
for (const f of entryFiles) {
  if (!fs.existsSync(path.join(ROOT, f))) {
    errors.push(`Missing root entrypoint: ${f}`);
    continue;
  }
  const txt = read(f);
  const m = txt.match(versionRe);
  if (!m) errors.push(`Missing Template Version marker in ${f}`);
  else versions[f] = m[1];
}
const uniqueVers = [...new Set(Object.values(versions))];
check(uniqueVers.length === 1, `Version mismatch across entrypoints: ${JSON.stringify(versions)}`);
const canonicalVer = uniqueVers[0] || "";
if (canonicalVer) {
  for (const sf of ["templates/project-starter/AGENTS.md", "templates/project-starter/GEMINI.md", "templates/project-starter/CLAUDE.md"]) {
    if (fs.existsSync(path.join(ROOT, sf))) {
      const m = read(sf).match(versionRe);
      check(m && m[1] === canonicalVer, `Starter version mismatch in ${sf}: expected ${canonicalVer}, got ${m?.[1] || "missing"}`);
    }
  }
  for (const pName of ["yokhan-core", "yokhan-visual-qa"]) {
    const pj = readJson(`plugins/${pName}/plugin.json`);
    if (pj) check(pj.version === canonicalVer, `Plugin version mismatch in plugins/${pName}/plugin.json: expected ${canonicalVer}, got ${pj.version}`);
  }
}

// 2. Hot-memory size budgets (no bloat — lines AND byte caps enforced mechanically!)
if (fs.existsSync(path.join(ROOT, "AGENTS.md"))) {
  const txt = read("AGENTS.md");
  const lines = txt.split(/\r?\n/).length;
  const bytes = Buffer.byteLength(txt, "utf8");
  check(lines <= 120, `AGENTS.md exceeds 120-line lean budget (${lines} lines)`);
  check(bytes <= 7200, `AGENTS.md exceeds 7200-byte context budget (${bytes} bytes)`);
}
if (fs.existsSync(path.join(ROOT, "CLAUDE.md"))) {
  const txt = read("CLAUDE.md");
  const lines = txt.split(/\r?\n/).length;
  const bytes = Buffer.byteLength(txt, "utf8");
  check(lines <= 100, `CLAUDE.md exceeds 100-line lean budget (${lines} lines)`);
  check(bytes <= 1600, `CLAUDE.md exceeds 1600-byte context budget (${bytes} bytes)`);
}
if (fs.existsSync(path.join(ROOT, "GEMINI.md"))) {
  const txt = read("GEMINI.md");
  const lines = txt.split(/\r?\n/).length;
  const bytes = Buffer.byteLength(txt, "utf8");
  check(lines <= 60, `GEMINI.md exceeds 60-line lean budget (${lines} lines)`);
  check(bytes <= 1600, `GEMINI.md exceeds 1600-byte context budget (${bytes} bytes)`);
}

// 3. Hook configurations (Antigravity, Claude, Codex) — all must point to run-hook.mjs, ZERO inline arrow fns!
const hookFiles = [
  ".agents/hooks.json",
  ".claude/settings.json",
  ".codex/hooks.json",
  "plugins/yokhan-core/hooks.json",
  "plugins/yokhan-visual-qa/hooks.json",
];
for (const hf of hookFiles) {
  if (!fs.existsSync(path.join(ROOT, hf))) {
    errors.push(`Missing hook config: ${hf}`);
    continue;
  }
  const raw = read(hf);
  readJson(hf);
  check(!raw.includes("=>"), `Hook file ${hf} contains unsafe inline arrow function "=>" (breaks Windows cmd /c)`);
  check(!raw.includes("bash "), `Hook file ${hf} depends on "bash " (fails in Windows PowerShell)`);
  // Verify every `node <script>` path actually resolves from the runtime's hook CWD
  // Antigravity evaluates `.agents/hooks.json` and `plugins/*/hooks.json` relative to the file's directory;
  // Claude Code (`.claude/settings.json`) and Codex CLI (`.codex/hooks.json`) evaluate relative to repo root.
  const hookBaseDir = hf.endsWith("hooks.json") && !hf.startsWith(".codex/")
    ? path.dirname(path.join(ROOT, hf))
    : ROOT;
  for (const m of raw.matchAll(/"command"\s*:\s*"node\s+([^"\s]+\.m?js)\b/g)) {
    const resolved = path.resolve(hookBaseDir, m[1]);
    check(
      fs.existsSync(resolved),
      `Hook file ${hf} references missing script "${m[1]}" (resolved to ${path.relative(ROOT, resolved)})`
    );
  }
}

// 4. Unified skills validation (.agents/skills/*)
const skillsDir = path.join(ROOT, ".agents", "skills");
if (!fs.existsSync(skillsDir)) {
  errors.push("Missing .agents/skills directory");
} else {
  const dirs = fs.readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  check(dirs.length >= 8 && dirs.length <= 20, `Expected 8..20 lean skills in .agents/skills, found ${dirs.length}`);
  let totalSkillDescBytes = 0;
  for (const d of dirs) {
    check(!d.name.startsWith("codex-"), `Legacy codex-* prefix found in .agents/skills/${d.name}`);
    const sp = path.join(skillsDir, d.name, "SKILL.md");
    if (!fs.existsSync(sp)) {
      errors.push(`Missing SKILL.md in .agents/skills/${d.name}`);
      continue;
    }
    const content = fs.readFileSync(sp, "utf8");
    check(/^---\r?\n[\s\S]*?\bname:\s*\S+[\s\S]*?\bdescription:/m.test(content), `Invalid frontmatter in .agents/skills/${d.name}/SKILL.md`);
    const dm = content.match(/^description:\s*(.+)$/m);
    if (dm) totalSkillDescBytes += Buffer.byteLength(dm[1], "utf8");
  }
  check(totalSkillDescBytes <= 4200, `Always-in-prompt skill descriptions exceed 4200-byte budget (${totalSkillDescBytes} bytes)`);
}

// 5. Antigravity plugins validation
for (const pName of ["yokhan-core", "yokhan-visual-qa"]) {
  const pj = readJson(`plugins/${pName}/plugin.json`);
  if (pj) {
    check(pj.name === pName, `plugins/${pName}/plugin.json name must equal "${pName}"`);
    check(typeof pj.description === "string" && pj.description.length > 15, `plugins/${pName}/plugin.json needs a clear description`);
  }
}

// 6. Codex config stays user-owned (no model/effort hardcode)
if (fs.existsSync(path.join(ROOT, ".codex", "config.toml"))) {
  const cfg = read(".codex/config.toml");
  check(!/^\s*model\s*=/m.test(cfg), ".codex/config.toml must not hardcode model");
  check(!/^\s*model_reasoning_effort\s*=/m.test(cfg), ".codex/config.toml must not hardcode model_reasoning_effort");
}

// 7. Text policy (UTF-8, no BOM, no mojibake, no mixed CRLF/LF) — skip untracked/local-only runtime files
const LOCAL_ONLY_RE = /^(?:\.claude\/settings\.local\.json|tasks\/\.active-|tasks\/audit\/|tasks\/history\/)/;
const textFiles = walkTextFiles(ROOT).filter((abs) => {
  const rel = path.relative(ROOT, abs).replace(/\\/g, "/");
  return !LOCAL_ONLY_RE.test(rel);
});
const textFailures = checkFilesTextPolicy(textFiles, ROOT);
for (const f of textFailures) {
  errors.push(`Text policy [${f.file}]: ${f.errors.map((e) => e.message).join("; ")}`);
}

// 8. Check no hardcoded personal paths in tracked template files
for (const abs of textFiles) {
  const rel = path.relative(ROOT, abs).replace(/\\/g, "/");
  if (rel === "scripts/validate-template.mjs") continue;
  const txt = fs.readFileSync(abs, "utf8");
  if (/[A-Za-z]:\\Users\\iohan/i.test(txt) || /\/Users\/iohan/i.test(txt)) {
    errors.push(`Personal machine path found in ${rel}`);
  }
}

console.log(`=== Template Validation (v${uniqueVers[0] || "?"}) ===`);
console.log(`Files checked: ${textFiles.length} | Warnings: ${warnings.length} | Errors: ${errors.length}`);
for (const w of warnings) console.log(`  WARN: ${w}`);
for (const e of errors) console.log(`  ERROR: ${e}`);

if (errors.length > 0) {
  process.exit(1);
}
console.log("PASS: Template v7 validation passed.");
