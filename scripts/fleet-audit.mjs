#!/usr/bin/env node
/**
 * Fleet Health Dashboard: inspects all projects registered in ~/.gemini/config/projects/
 * in <3 seconds. Zero external dependencies.
 *
 * Usage: node scripts/fleet-audit.mjs [--json]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const asJson = process.argv.includes("--json");
const rootIdx = process.argv.indexOf("--root");
const scanRoot = rootIdx >= 0 && process.argv[rootIdx + 1] ? path.resolve(process.argv[rootIdx + 1]) : "";
const projectsDir = path.join(os.homedir(), ".gemini", "config", "projects");

if (!scanRoot && !fs.existsSync(projectsDir)) {
  console.log(`No Antigravity projects directory found at ${projectsDir}`);
  process.exit(0);
}

function extractRoot(obj) {
  const s = JSON.stringify(obj);
  const m = s.match(/file:\/\/\/([^"]+)/);
  if (!m) return "";
  let p = decodeURIComponent(m[1]);
  if (process.platform === "win32") p = p.replace(/\//g, "\\");
  return p;
}

function countGitDirty(dir) {
  if (!fs.existsSync(path.join(dir, ".git"))) return -1;
  try {
    const out = execFileSync("git", ["status", "--short"], {
      cwd: dir,
      encoding: "utf8",
      timeout: 1500,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return out ? out.split(/\r?\n/).length : 0;
  } catch {
    return -1;
  }
}

function discoverTargets() {
  if (scanRoot && fs.existsSync(scanRoot)) {
    const out = [];
    const walk = (d, depth) => {
      if (depth > 3) return;
      let ents;
      try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      const names = new Set(ents.map((e) => e.name));
      if (depth > 0 && (names.has(".git") || names.has("AGENTS.md") || names.has(".template-manifest.json"))) {
        out.push({ name: path.basename(d), root: d });
        return;
      }
      for (const e of ents) {
        if (!e.isDirectory() || ["node_modules", ".git", "dist", "build", "_vendor", "Archive"].includes(e.name)) continue;
        walk(path.join(d, e.name), depth + 1);
      }
    };
    walk(scanRoot, 0);
    return out;
  }
  const out = [];
  for (const f of fs.readdirSync(projectsDir).filter((x) => x.endsWith(".json"))) {
    const p = JSON.parse(fs.readFileSync(path.join(projectsDir, f), "utf8"));
    const root = extractRoot(p);
    const name = p.name || f.replace(/\.json$/, "");
    if (root && fs.existsSync(root)) out.push({ name, root });
  }
  return out;
}

const rows = [];
for (const { name, root } of discoverTargets()) {

  let tplVer = "none";
  let hubMode = "";
  const mfPath = path.join(root, ".template-manifest.json");
  if (fs.existsSync(mfPath)) {
    try {
      const mf = JSON.parse(fs.readFileSync(mfPath, "utf8"));
      tplVer = mf.template_version || mf.version || "?";
      hubMode = mf.mode || "";
    } catch {
      tplVer = "err";
    }
  }

  const hasGlobalHub = fs.existsSync(path.join(os.homedir(), ".yokhan-agent", "scripts", "run-hook.mjs")) ||
    fs.existsSync(path.join(os.homedir(), ".gemini", "config", "plugins", "yokhan-core", "hooks.json"));
  const hasAgyHooks = hubMode === "global-hub"
    ? (hasGlobalHub ? "G" : "-")
    : (fs.existsSync(path.join(root, ".agents", "hooks.json")) ? "L" : (hasGlobalHub ? "G" : "-"));
  const hasPinboard = fs.existsSync(path.join(root, "tasks", "pinboard.md"));
  const hasLocks = fs.existsSync(path.join(root, "docs", "accepted-locks.json"));
  const lessonsPath = path.join(root, "tasks", "lessons.md");
  const lessonsCount = fs.existsSync(lessonsPath)
    ? (fs.readFileSync(lessonsPath, "utf8").match(/^### /gm) || []).length
    : 0;
  const dirty = countGitDirty(root);

  const issues = [];
  if (lessonsCount > 40) issues.push(`lessons:${lessonsCount}`);
  if (!hasPinboard) issues.push("no-pinboard");
  if (!hasLocks) issues.push("no-locks");

  // Detect v6 calendar-bomb stale registry if still present
  const regPath = path.join(root, ".claude", "library", "technical", "writing-reference-registry.json");
  if (fs.existsSync(regPath)) {
    try {
      const reg = JSON.parse(fs.readFileSync(regPath, "utf8"));
      const stale = (reg.sources || []).filter((s) => {
        if (!s.freshness?.required || !s.freshness?.maxAgeDays || !s.provenance?.checkedOn) return false;
        const age = Math.floor((Date.now() - new Date(s.provenance.checkedOn).getTime()) / 86400000);
        return age > s.freshness.maxAgeDays;
      });
      if (stale.length > 0) issues.push(`stale-v6-reg:${stale.length}`);
    } catch {
      // ignore
    }
  }

  rows.push({ name, tplVer, hasAgyHooks, hasPinboard, hasLocks, lessonsCount, dirty, issues });
}

if (asJson) {
  console.log(JSON.stringify(rows, null, 2));
  process.exit(0);
}

console.log(`=== Antigravity Fleet Health (${rows.length} projects) ===`);
console.log(
  "Project".padEnd(23) +
  "Tpl".padEnd(7) +
  "Hooks".padEnd(6) +
  "Pin".padEnd(5) +
  "Lock".padEnd(6) +
  "Les".padEnd(5) +
  "Dirty".padEnd(7) +
  "Issues"
);
console.log("-".repeat(92));
for (const r of rows.sort((a, b) => a.name.localeCompare(b.name))) {
  console.log(
    r.name.slice(0, 22).padEnd(23) +
    String(r.tplVer).padEnd(7) +
    String(r.hasAgyHooks === true ? "Y" : r.hasAgyHooks === false ? "-" : r.hasAgyHooks).padEnd(6) +
    (r.hasPinboard ? "Y" : "-").padEnd(5) +
    (r.hasLocks ? "Y" : "-").padEnd(6) +
    String(r.lessonsCount).padEnd(5) +
    (r.dirty < 0 ? "-" : String(r.dirty)).padEnd(7) +
    r.issues.join(", ")
  );
}
