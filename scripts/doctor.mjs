#!/usr/bin/env node
/**
 * Global Hub & Template Health Doctor (v7.4.0).
 * Verifies version parity across repo, ~/.yokhan-agent, Antigravity plugins, Claude Code, and Codex CLI,
 * checks hook script resolution, single-spawn hygiene, and summarizes recent hook telemetry.
 *
 * Usage: node scripts/tpl.mjs doctor [--home <dir>] [--json]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const homeIdx = args.indexOf("--home");
const HOME = homeIdx >= 0 && args[homeIdx + 1] ? path.resolve(args[homeIdx + 1]) : os.homedir();
const asJson = args.includes("--json");

const issues = [];
const warnings = [];
const info = {};

function readJsonSafe(p) {
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return { __invalid: true }; }
}

// 1. Canonical repo version
const coreRepoPkg = readJsonSafe(path.join(ROOT, "plugins", "yokhan-core", "plugin.json"));
const repoVersion = coreRepoPkg?.version || "unknown";
info.repoVersion = repoVersion;

// 2. Installed Antigravity plugins
const agyPluginsDir = path.join(HOME, ".gemini", "config", "plugins");
for (const pName of ["yokhan-core", "yokhan-visual-qa"]) {
  const pj = readJsonSafe(path.join(agyPluginsDir, pName, "plugin.json"));
  if (!pj) {
    issues.push(`Antigravity plugin missing: ${pName} (${agyPluginsDir})`);
  } else if (pj.__invalid) {
    issues.push(`Invalid JSON in installed plugin: ${pName}/plugin.json`);
  } else {
    info[`plugin_${pName}`] = pj.version;
    if (pj.version !== repoVersion) {
      warnings.push(`Installed plugin ${pName} is v${pj.version} (repo is v${repoVersion}) — run: node scripts/tpl.mjs install-global`);
    }
  }
}

// Check single-spawn hygiene (yokhan-visual-qa hooks should be empty when yokhan-core runs --mode both)
const coreHooks = readJsonSafe(path.join(agyPluginsDir, "yokhan-core", "hooks.json"));
const visHooks = readJsonSafe(path.join(agyPluginsDir, "yokhan-visual-qa", "hooks.json"));
if (coreHooks && JSON.stringify(coreHooks).includes("--mode both") && visHooks && Object.keys(visHooks).length > 0) {
  warnings.push("Dual hook spawn detected: yokhan-core runs --mode both AND yokhan-visual-qa/hooks.json is non-empty.");
}

// 3. Global Runtime Hub (~/.yokhan-agent)
const hubDir = path.join(HOME, ".yokhan-agent");
const hubState = readJsonSafe(path.join(hubDir, "hub-manifest.json"));
if (!fs.existsSync(path.join(hubDir, "scripts", "run-hook.mjs"))) {
  issues.push(`Global Hub runtime missing: ${path.join(hubDir, "scripts", "run-hook.mjs")}`);
} else {
  info.hubVersion = hubState?.version || "installed";
  if (hubState?.version && hubState.version !== repoVersion) {
    warnings.push(`Global Hub is v${hubState.version} (repo is v${repoVersion}) — run: node scripts/tpl.mjs install-global`);
  }
}

// 4. Claude Code & Codex CLI global integration checks
const claudeSettings = readJsonSafe(path.join(HOME, ".claude", "settings.json"));
info.claudeHooks = Boolean(claudeSettings && JSON.stringify(claudeSettings.hooks || {}).includes(".yokhan-agent"));
const codexHooks = readJsonSafe(path.join(HOME, ".codex", "hooks.json"));
info.codexHooks = Boolean(codexHooks && JSON.stringify(codexHooks.hooks || {}).includes(".yokhan-agent"));
if (!info.claudeHooks) warnings.push("Claude Code global hooks not pointing to ~/.yokhan-agent.");
if (!info.codexHooks) warnings.push("Codex CLI global hooks not pointing to ~/.yokhan-agent.");

// 5. Recent hook telemetry summary (last 200 entries from ring buffer)
const telFile = path.join(hubDir, "logs", "hook-telemetry.jsonl");
const telemetry = { totalLogged: 0, byGate: {}, subagentBlocks: 0, avgMs: 0 };
if (fs.existsSync(telFile)) {
  try {
    const lines = fs.readFileSync(telFile, "utf8").split(/\r?\n/).filter(Boolean).slice(-200);
    let msSum = 0;
    for (const l of lines) {
      let o;
      try { o = JSON.parse(l); } catch { continue; }
      telemetry.totalLogged++;
      msSum += Number(o.ms || 0);
      const key = `${o.gate || o.event}:${o.action}`;
      telemetry.byGate[key] = (telemetry.byGate[key] || 0) + 1;
      if (o.subagent && (o.action === "continue" || o.action === "deny")) telemetry.subagentBlocks++;
    }
    telemetry.avgMs = telemetry.totalLogged ? Math.round(msSum / telemetry.totalLogged) : 0;
  } catch {
    // ignore
  }
}

const report = { ok: issues.length === 0, info, telemetry, warnings, issues };
if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`=== Template Global Hub Doctor (repo v${repoVersion}) ===`);
  console.log(`Plugins: yokhan-core=${info.plugin_yokhan_core || info["plugin_yokhan-core"] || "missing"}, yokhan-visual-qa=${info["plugin_yokhan-visual-qa"] || "missing"}`);
  console.log(`Hub: ${info.hubVersion || "missing"} | Claude hooks: ${info.claudeHooks} | Codex hooks: ${info.codexHooks}`);
  console.log(`Recent telemetry (last ${telemetry.totalLogged} non-noop events): avg ${telemetry.avgMs}ms | subagent blocks: ${telemetry.subagentBlocks}`);
  if (Object.keys(telemetry.byGate).length > 0) {
    console.log(`  Gates: ${Object.entries(telemetry.byGate).map(([k, v]) => `${k}=${v}`).join(", ")}`);
  }
  for (const w of warnings) console.log(`  WARN: ${w}`);
  for (const e of issues) console.log(`  ERROR: ${e}`);
  console.log(issues.length === 0 ? "PASS: Doctor check healthy." : "FAIL: Doctor found issues.");
}
if (issues.length > 0) process.exit(1);
