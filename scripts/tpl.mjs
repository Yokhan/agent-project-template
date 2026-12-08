#!/usr/bin/env node
/**
 * Unified v7.0.0 CLI for agent-project-template (100% Node.js, zero bash dependency).
 * Usage: node scripts/tpl.mjs <command> [args...]
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALL_COMMANDS = {
  validate: "validate-template.mjs",
  drift: "check-drift.mjs",
  "ds-check": "check-ds-health.mjs",
  evolve: "skill-evolve.mjs",
  links: "check-linked-projects.mjs",
  test: "test-template.mjs",
  setup: "setup-project.mjs",
  sync: "sync-template.mjs",
  lock: "golden-lock.mjs",
  fleet: "fleet-audit.mjs",
  retro: "agy-retro.mjs",
  doctor: "doctor.mjs",
  "install-global": "install-global.mjs",
  "install-plugins": "install-plugins.mjs",
  "writing-library": "writing-library.mjs",
  "asset-verdict": "asset-qa-verdict.mjs",
};

const COMMANDS = Object.fromEntries(
  Object.entries(ALL_COMMANDS).filter(([, script]) => fs.existsSync(path.join(__dirname, script)))
);

const [cmd, ...rest] = process.argv.slice(2);
if (!cmd || cmd === "help" || cmd === "--help" || !COMMANDS[cmd]) {
  console.log("agent-project-template v7.6.0 CLI (Node.js native)");
  console.log("Usage: node scripts/tpl.mjs <command> [args]\n");
  console.log("Available commands:");
  for (const [k, v] of Object.entries(COMMANDS)) {
    console.log(`  ${k.padEnd(18)} -> scripts/${v}`);
  }
  process.exit(cmd && !COMMANDS[cmd] && cmd !== "help" && cmd !== "--help" ? 1 : 0);
}

const scriptPath = path.join(__dirname, COMMANDS[cmd]);
const res = spawnSync(process.execPath, [scriptPath, ...rest], { stdio: "inherit" });
process.exit(res.status ?? 1);
