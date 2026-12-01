#!/usr/bin/env node
/**
 * Record critical visual QA verdict (PASS | FAIL | ESCALATE_USER) for a generated image.
 * Usage:
 *   node scripts/asset-qa-verdict.mjs --state <state.json> --file <image-path> --verdict PASS|FAIL|ESCALATE_USER [--defects "..."] [--fix "..."]
 */
import fs from "node:fs";
import path from "node:path";
import { normPath } from "./lib/visual-qa-core.mjs";

const ALLOWED = new Set(["PASS", "FAIL", "ESCALATE_USER"]);

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--") && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      out[argv[i].slice(2)] = argv[++i];
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const statePath = args.state;
const file = args.file;
const verdict = String(args.verdict || "").toUpperCase();

if (!statePath || !file || !ALLOWED.has(verdict)) {
  console.error("Usage: node scripts/asset-qa-verdict.mjs --state <state.json> --file <image> --verdict PASS|FAIL|ESCALATE_USER [--defects ...] [--fix ...]");
  process.exit(1);
}

if (!fs.existsSync(statePath)) {
  console.error(`State file not found: ${statePath}`);
  process.exit(1);
}

const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
const key = normPath(file);

if (verdict === "PASS" && !state.inspected?.[key]) {
  console.error(`REFUSED: "${file}" has not been visually inspected via read_file yet.`);
  process.exit(2);
}

state.verdicts = state.verdicts || {};
state.verdicts[key] = {
  verdict,
  defects: args.defects || (verdict === "PASS" ? "none" : "unspecified"),
  fix: args.fix || "",
  recordedAt: new Date().toISOString(),
};

fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n", "utf8");
console.log(`Recorded ${verdict} for ${path.basename(file)}`);
