#!/usr/bin/env node
/**
 * Optional standalone reader for the shared machine writing library.
 * Zero Codex dependencies, zero calendar crashes.
 *
 * Store location: $AGENT_WRITING_LIBRARY or ~/.local/share/agent-project-template/writing-library
 * Usage:
 *   node scripts/writing-library.mjs status
 *   node scripts/writing-library.mjs list
 *   node scripts/writing-library.mjs search "<query>" [--limit 10]
 *   node scripts/writing-library.mjs read <filename-or-id> [--offset 0] [--limit 6000]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function resolveStoreRoot() {
  if (process.env.AGENT_WRITING_LIBRARY) return path.resolve(process.env.AGENT_WRITING_LIBRARY);
  return path.join(os.homedir(), ".local", "share", "agent-project-template", "writing-library");
}

function listTextFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) listTextFiles(full, out);
    else if (/\.(?:txt|md)$/i.test(ent.name)) out.push(full);
  }
  return out;
}

const args = process.argv.slice(2);
const cmd = args[0] || "status";
const root = resolveStoreRoot();

if (cmd === "status") {
  const exists = fs.existsSync(root);
  const files = exists ? listTextFiles(root) : [];
  console.log(JSON.stringify({
    state: files.length > 0 ? "ready" : "not-installed",
    root,
    textFilesCount: files.length,
    note: "Writing library is optional on v7.0.0; unavailable store never blocks non-book workflows.",
  }, null, 2));
} else if (cmd === "list") {
  const files = listTextFiles(root);
  if (!files.length) {
    console.log(`No text sources found in ${root}`);
  } else {
    for (const f of files) {
      const kb = Math.round(fs.statSync(f).size / 1024);
      console.log(`- ${path.relative(root, f).replace(/\\/g, "/")} (${kb} KB)`);
    }
  }
} else if (cmd === "search") {
  const query = String(args[1] || "").trim().toLowerCase();
  const limitIdx = args.indexOf("--limit");
  const limit = limitIdx >= 0 ? Number(args[limitIdx + 1] || 10) : 10;
  if (!query) {
    console.error("Usage: writing-library.mjs search \"<query>\" [--limit 10]");
    process.exit(1);
  }
  const files = listTextFiles(root);
  let hits = 0;
  for (const f of files) {
    const text = fs.readFileSync(f, "utf8");
    const lower = text.toLowerCase();
    let idx = lower.indexOf(query);
    while (idx >= 0 && hits < limit) {
      const start = Math.max(0, idx - 120);
      const end = Math.min(text.length, idx + 280);
      console.log(`\n[${path.relative(root, f).replace(/\\/g, "/")} @ offset ${idx}]`);
      console.log(text.slice(start, end).replace(/\r?\n/g, " ").trim());
      hits++;
      idx = lower.indexOf(query, idx + query.length);
    }
    if (hits >= limit) break;
  }
  if (hits === 0) console.log(`No matches for "${query}" in ${root}`);
} else if (cmd === "read") {
  const target = String(args[1] || "").toLowerCase();
  const offIdx = args.indexOf("--offset");
  const limIdx = args.indexOf("--limit");
  const offset = offIdx >= 0 ? Number(args[offIdx + 1] || 0) : 0;
  const limit = limIdx >= 0 ? Number(args[limIdx + 1] || 6000) : 6000;
  const files = listTextFiles(root);
  const match = files.find((f) => path.relative(root, f).toLowerCase().includes(target));
  if (!match) {
    console.error(`Source matching "${target}" not found in ${root}`);
    process.exit(1);
  }
  const text = fs.readFileSync(match, "utf8");
  console.log(`=== ${path.relative(root, match).replace(/\\/g, "/")} [${offset}..${Math.min(text.length, offset + limit)} / ${text.length}] ===`);
  console.log(text.slice(offset, offset + limit));
} else {
  console.error(`Unknown subcommand: ${cmd}`);
  process.exit(1);
}
