#!/usr/bin/env node
/**
 * Manage accepted Golden Locks (`docs/accepted-locks.json`).
 * Usage:
 *   node scripts/golden-lock.mjs list [--root <dir>]
 *   node scripts/golden-lock.mjs add <rel-path> --reason "..." [--root <dir>]
 *   node scripts/golden-lock.mjs remove <rel-path> [--root <dir>]
 *   node scripts/golden-lock.mjs check [--root <dir>]
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

function parseArgs(argv) {
  const pos = [];
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--") && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      opts[argv[i].slice(2)] = argv[++i];
    } else {
      pos.push(argv[i]);
    }
  }
  return { pos, opts };
}

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function loadLocks(lockFile) {
  if (!fs.existsSync(lockFile)) {
    return { schemaVersion: 1, locks: [] };
  }
  return JSON.parse(fs.readFileSync(lockFile, "utf8"));
}

function saveLocks(lockFile, data) {
  fs.mkdirSync(path.dirname(lockFile), { recursive: true });
  fs.writeFileSync(lockFile, JSON.stringify(data, null, 2) + "\n", "utf8");
}

const { pos, opts } = parseArgs(process.argv.slice(2));
const cmd = pos[0] || "list";
const root = path.resolve(opts.root || process.cwd());
const lockFile = path.join(root, "docs", "accepted-locks.json");

if (cmd === "list") {
  const data = loadLocks(lockFile);
  if (!data.locks.length) {
    console.log("No Golden Locks registered.");
  } else {
    for (const l of data.locks) {
      console.log(`- ${l.path} | ${l.reason || "(no reason)"} | locked: ${l.lockedAt || "?"}`);
    }
  }
} else if (cmd === "add") {
  const rel = String(pos[1] || "").replace(/\\/g, "/").replace(/^\.\//, "");
  if (!rel) {
    console.error("Missing path. Usage: golden-lock.mjs add <rel-path> --reason \"...\"");
    process.exit(1);
  }
  const abs = path.join(root, rel);
  const hash = fs.existsSync(abs) && fs.statSync(abs).isFile() ? sha256(abs) : null;
  const data = loadLocks(lockFile);
  const existingIdx = data.locks.findIndex((x) => x.path.toLowerCase() === rel.toLowerCase());
  const entry = {
    path: rel,
    reason: opts.reason || "Accepted by user",
    sha256: hash,
    lockedAt: new Date().toISOString().slice(0, 10),
  };
  if (existingIdx >= 0) data.locks[existingIdx] = entry;
  else data.locks.push(entry);
  saveLocks(lockFile, data);
  console.log(`Locked: ${rel}`);
} else if (cmd === "remove") {
  const rel = String(pos[1] || "").replace(/\\/g, "/").replace(/^\.\//, "");
  const data = loadLocks(lockFile);
  const before = data.locks.length;
  data.locks = data.locks.filter((x) => x.path.toLowerCase() !== rel.toLowerCase());
  saveLocks(lockFile, data);
  console.log(before === data.locks.length ? `Not found: ${rel}` : `Unlocked: ${rel}`);
} else if (cmd === "check") {
  const data = loadLocks(lockFile);
  let drifted = 0;
  for (const l of data.locks) {
    const abs = path.join(root, l.path);
    if (!fs.existsSync(abs)) {
      console.log(`MISSING: ${l.path}`);
      drifted++;
    } else if (l.sha256 && fs.statSync(abs).isFile() && sha256(abs) !== l.sha256) {
      console.log(`CHANGED: ${l.path} (differs from locked hash)`);
      drifted++;
    }
  }
  if (drifted === 0) console.log(`OK: ${data.locks.length} Golden Lock(s) intact.`);
  else process.exit(1);
} else {
  console.error(`Unknown subcommand: ${cmd}`);
  process.exit(1);
}
