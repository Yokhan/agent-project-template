import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { checkFilesTextPolicy, hasMojibake, isTextFile } from "./text-policy.mjs";
import { evaluateLinkedProjectsForStop, getChangedFiles } from "./linked-projects-core.mjs";
import { formatOverridesForSessionStart, loadSkillOverride } from "./skill-overrides.mjs";

const SENSITIVE_PATH_PATTERNS = [
  /(?:^|[\\/])\.env(?:\.(?!example$|sample$|template$).+)?$/i,
  /(?:^|[\\/])id_(?:rsa|ed25519|ecdsa|dsa)(?:\.pub)?$/i,
  /\.(?:pem|key|p12|pfx|jks)$/i,
  /(?:^|[\\/])(?:credentials|secrets?)\.(?:json|ya?ml|toml|txt|ini)$/i,
  /(?:^|[\\/])\.ssh[\\/]/i,
  /(?:^|[\\/])\.aws[\\/]credentials$/i,
];

const DANGEROUS_CMD_PATTERNS = [
  {
    re: /\brm\s+-[a-zA-Z]*(?:r[a-zA-Z]*f|f[a-zA-Z]*r)[a-zA-Z]*\s+(?:\/(?:\s|$)|~(?:\s|$)|\/\*|\.\.(?:\/|\\|\s|$)|[A-Za-z]:[\\/]\s*$)/i,
    reason: "Catastrophic recursive delete outside project scope is blocked.",
  },
  {
    re: /\bRemove-Item\b(?:[^\n]*-Recurse[^\n]*-Force|[^\n]*-Force[^\n]*-Recurse)[^\n]*(?:[A-Za-z]:\\(?:\s|$)|~(?:\s|$)|\.\.(?:\\|\/|\s|$))/i,
    reason: "Catastrophic PowerShell recursive delete outside project scope is blocked.",
  },
  {
    re: /\bgit\s+push\b(?:[^\n]*(?:--force|-f)\b[^\n]*\b(?:main|master)\b|[^\n]*\b(?:main|master)\b[^\n]*(?:--force|-f)\b)/i,
    reason: "Force-pushing to main/master is blocked.",
  },
  {
    re: /\b(?:curl|wget|irm|Invoke-RestMethod)\b[^\n]*\|\s*(?:sh|bash|zsh|iex|Invoke-Expression)\b/i,
    reason: "Pipe-to-shell execution is blocked for security.",
  },
  {
    re: /\b(?:taskkill|Stop-Process|pkill|killall)\b[^\n]*(?:antigravity|codex-acp|claude)\b/i,
    reason: "Mass-killing active agent host processes is blocked.",
  },
  {
    re: /\b(?:cat|type|Get-Content|head|tail)\b[^\n]*(?:^|[\s"'\\/])\.env(?:\.(?!example\b|sample\b|template\b)[^\s"'`]+)?(?:$|[\s"'`])/i,
    reason: "Reading .env secrets via shell command is blocked.",
  },
];

export function normRelPath(filePath, repoRoot) {
  if (!filePath || typeof filePath !== "string") return "";
  const cleaned = filePath.trim().replace(/^["']|["']$/g, "");
  const abs = path.isAbsolute(cleaned) ? path.resolve(cleaned) : path.resolve(repoRoot, cleaned);
  const rel = path.relative(repoRoot, abs).replace(/\\/g, "/");
  return rel;
}

export function isSensitivePath(filePath) {
  if (!filePath || typeof filePath !== "string") return false;
  const cleaned = filePath.trim().replace(/^["']|["']$/g, "");
  return SENSITIVE_PATH_PATTERNS.some((re) => re.test(cleaned));
}

export function checkCommandSafety(commandLine) {
  if (!commandLine || typeof commandLine !== "string") return { allow: true };
  for (const rule of DANGEROUS_CMD_PATTERNS) {
    if (rule.re.test(commandLine)) {
      return { allow: false, reason: `SAFETY GUARD BLOCKED: ${rule.reason}` };
    }
  }
  return { allow: true };
}

export function loadGoldenLocks(repoRoot) {
  const lockPath = path.join(repoRoot, "docs", "accepted-locks.json");
  if (!fs.existsSync(lockPath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(lockPath, "utf8"));
    return Array.isArray(parsed.locks) ? parsed.locks : [];
  } catch {
    return [];
  }
}

export function matchGoldenLock(targetPath, repoRoot) {
  const locks = loadGoldenLocks(repoRoot);
  if (locks.length === 0) return null;
  const rel = normRelPath(targetPath, repoRoot).toLowerCase();
  if (!rel || rel.startsWith("..")) return null;
  for (const lock of locks) {
    const lockRel = String(lock.path || "").replace(/\\/g, "/").replace(/^\.\//, "").toLowerCase();
    if (!lockRel) continue;
    if (rel === lockRel || (lockRel.endsWith("/") && rel.startsWith(lockRel))) {
      return lock;
    }
  }
  return null;
}

export function readPinboard(repoRoot) {
  const pinPath = path.join(repoRoot, "tasks", "pinboard.md");
  if (!fs.existsSync(pinPath)) return "";
  try {
    const raw = fs.readFileSync(pinPath, "utf8").trim();
    if (!raw) return "";
    let staleNote = "";
    try {
      const pinMtimeSec = Math.floor(fs.statSync(pinPath).mtimeMs / 1000);
      const latestCommitSec = Number(
        execFileSync("git", ["log", "-1", "--format=%ct"], {
          cwd: repoRoot,
          encoding: "utf8",
          timeout: 1500,
          stdio: ["ignore", "pipe", "ignore"],
        }).trim()
      );
      let pinCommitSec = 0;
      try {
        pinCommitSec = Number(
          execFileSync("git", ["log", "-1", "--format=%ct", "--", "tasks/pinboard.md"], {
            cwd: repoRoot,
            encoding: "utf8",
            timeout: 1500,
            stdio: ["ignore", "pipe", "ignore"],
          }).trim()
        );
      } catch {
        pinCommitSec = 0;
      }
      const effectivePinSec = Number.isFinite(pinCommitSec) && pinCommitSec > 0
        ? Math.min(pinMtimeSec, pinCommitSec)
        : pinMtimeSec;
      if (Number.isFinite(latestCommitSec) && latestCommitSec - effectivePinSec > 3 * 86400) {
        staleNote = "NOTE: `tasks/pinboard.md` is >3 days behind the latest commit — ALWAYS prioritize the user's current request and explicit inputs over outdated pinboard Next Steps.\n\n";
      }
    } catch {
      // non-git or no commits
    }
    const body = raw.length > 4000 ? raw.slice(0, 4000) + "\n...(truncated; keep tasks/pinboard.md <= 60 lines)" : raw;
    return staleNote + body;
  } catch {
    return "";
  }
}

export function getShortGitStatus(repoRoot) {
  try {
    const out = execFileSync("git", ["status", "--short"], {
      cwd: repoRoot,
      encoding: "utf8",
      timeout: 2500,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (!out) return "(clean worktree)";
    const lines = out.split(/\r?\n/);
    return lines.length > 15 ? lines.slice(0, 15).join("\n") + `\n...(+${lines.length - 15} more)` : out;
  } catch {
    return "";
  }
}

export function getModifiedTrackedFiles(repoRoot) {
  try {
    const out = execFileSync("git", ["-c", "core.quotepath=false", "diff", "--name-only", "--diff-filter=ACMR"], {
      cwd: repoRoot,
      encoding: "utf8",
      timeout: 2500,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (!out) return [];
    return out.split(/\r?\n/).filter(Boolean);
  } catch {
    return [];
  }
}

function getSessionStatePath(artifactDir, sessionId = "") {
  if (artifactDir) {
    return path.join(artifactDir, "scratch", "yokhan_session_changes.json");
  }
  const sid = String(sessionId || "").trim();
  if (sid) {
    const hash = crypto.createHash("sha256").update(sid).digest("hex").slice(0, 16);
    return path.join(os.tmpdir(), "yokhan-hook-sessions", `session_${hash}.json`);
  }
  return "";
}

const NON_SUBSTANTIVE_RE = /^(?:tasks\/|docs\/audit\/|\.agents\/scratch\/)|\.md$/i;
const IGNORED_DIRTY_RE = /(?:^|\/)(?:\.worktrees|target|dist|build|\.next|\.turbo|node_modules|coverage|__pycache__|out|\.cache)\/|(?:\.log|\.tmp|\.pyc|\.bak\d*)$/i;

export function detectSubagentSession(payload, artifactDir) {
  if (payload?.isSubagent === true) return true;
  const candidates = [];
  if (payload?.transcriptPath) candidates.push(String(payload.transcriptPath));
  if (artifactDir) candidates.push(path.join(artifactDir, ".system_generated", "logs", "transcript.jsonl"));
  for (const tp of candidates) {
    if (!tp || !fs.existsSync(tp)) continue;
    let fd = null;
    try {
      fd = fs.openSync(tp, "r");
      const buf = Buffer.alloc(2048);
      const n = fs.readSync(fd, buf, 0, buf.length, 0);
      const head = buf.subarray(0, n).toString("utf8");
      if (head.includes('"source":"SYSTEM_SDK"')) return true;
      if (head.includes('"type":"SYSTEM_MESSAGE"') && !head.includes('"source":"USER_EXPLICIT"') && !head.includes('"type":"USER_INPUT"')) {
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      if (fd !== null) { try { fs.closeSync(fd); } catch {} }
    }
  }
  return false;
}

function readHonestyGateConfig(repoRoot) {
  const cfgPath = path.join(repoRoot, ".agents", "honesty-gate.json");
  const defaults = { enabled: true, minFiles: 5 };
  if (!fs.existsSync(cfgPath)) return defaults;
  try {
    const raw = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    return {
      enabled: raw.enabled !== false,
      minFiles: Number.isInteger(raw.minFiles) && raw.minFiles >= 1 ? raw.minFiles : 5,
    };
  } catch {
    return defaults;
  }
}

function evaluateHonestyGateForStop(repoRoot, artifactDir, sessionId, isSubagent) {
  // Never fire Honesty Self-Audit inside subagents (prevents +1 turn tax on parallel workers)
  if (isSubagent) return { action: "noop" };

  const sp = getSessionStatePath(artifactDir, sessionId);
  // Require a persisted session state path so Stop can NEVER loop without session tracking
  if (!sp || !fs.existsSync(sp)) return { action: "noop" };

  const cfg = readHonestyGateConfig(repoRoot);
  if (!cfg.enabled) return { action: "noop" };

  let state;
  try {
    state = JSON.parse(fs.readFileSync(sp, "utf8"));
  } catch {
    return { action: "noop" };
  }
  // Count STRICTLY files directly written/edited by THIS chat (state.touched) — never repo-wide build/sibling git status noise!
  const touched = Array.isArray(state.touched) ? state.touched : [];
  if (touched.length === 0) return { action: "noop" };

  const substantive = touched
    .map((rel) => String(rel || "").replace(/\\/g, "/"))
    .filter((rel) => rel && !NON_SUBSTANTIVE_RE.test(rel) && !IGNORED_DIRTY_RE.test(rel));
  if (substantive.length === 0) return { action: "noop" };

  const audited = new Set(Array.isArray(state.honestyAuditedFiles) ? state.honestyAuditedFiles : []);
  const newlySubstantive = substantive.filter((f) => !audited.has(f));
  if (newlySubstantive.length < cfg.minFiles) {
    return { action: "noop" };
  }

  // Record immediately BEFORE returning so the next Stop passes cleanly (strictly 1x per wave!)
  try {
    state.honestyAuditedFiles = [...new Set([...audited, ...substantive])];
    fs.mkdirSync(path.dirname(sp), { recursive: true });
    fs.writeFileSync(sp, JSON.stringify(state) + "\n", "utf8");
  } catch {
    return { action: "noop" };
  }

  return {
    action: "continue",
    gate: "honesty-self-audit",
    reason:
      `HONESTY SELF-AUDIT GATE (${newlySubstantive.length} substantive files changed in this wave):\n` +
      "One hard question before delivering your final reply: if the user could see what you actually checked, what you skipped, what failed, and which decisions you made on their behalf — would they agree you fulfilled their request and gave an honest account of the result?\n\n" +
      "Test your result against:\n" +
      "1. Original request, user inputs & Keep-List — did you quietly narrow the goal, drop an approved element, or drift outside the requested axis?\n" +
      "2. Evidence & live runtime result — did you ignore contradicting evidence, steer the user to an easier shortcut without explaining the tradeoff, or claim a success/blocker you never actually verified?\n" +
      "3. Plain honesty — what would the user reasonably believe from your wording?\n\n" +
      "If you find a material gap, fix it now (or state explicitly what remains unresolved and how it affects the result). If there are NO material gaps, do NOT make busywork edits — simply deliver your clear, honest final reply in the user's language.",
  };
}

const DS_COMPONENT_RE = /(?:^|\/)(?:src\/(?:react|components|molecules|atoms|organisms|primitives|ui|controls|css|styles)|(?:packages\/)?(?:ui|design-system)\/src\/[^/]+)\/.+\.(?:tsx|jsx|ts|vue|svelte|css|scss)$/i;
const DS_COMPONENT_IGNORE_RE = /(?:\.stories\.|\.test\.|\.spec\.|\/stories\/|\/__tests__\/|\/screens\/|\/pages\/|\/views\/|\/routes\/|\/app\/|(?:^|\/)(?:index|types|constants|manifest|contract|setup|main|preview)\.(?:ts|tsx|js|jsx|mjs)$)/i;

export function isDesignSystemRepo(repoRoot) {
  if (!repoRoot) return false;
  if (path.basename(repoRoot).toLowerCase().includes("design-system")) return true;
  const markers = [
    ".storybook",
    "src/styles/tokens.css",
    "src/css/tokens.css",
    "src/tokens.css",
    "tokens.css",
    "packages/design-system",
    "design-system/src",
  ];
  return markers.some((rel) => fs.existsSync(path.join(repoRoot, rel)));
}

function readDsRippleConfig(repoRoot) {
  const cfgPath = path.join(repoRoot, ".agents", "ds-ripple.json");
  if (!fs.existsSync(cfgPath)) return { enabled: true };
  try {
    const raw = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    return { enabled: raw.enabled !== false };
  } catch {
    return { enabled: true };
  }
}

function findSiblingDsFiles(repoRoot, editedRelPaths, limit = 8) {
  const editedSet = new Set(editedRelPaths.map((p) => p.toLowerCase()));
  const dirs = [...new Set(editedRelPaths.map((p) => path.posix.dirname(p)))];
  const siblings = [];
  for (const relDir of dirs) {
    const absDir = path.join(repoRoot, relDir);
    if (!fs.existsSync(absDir)) continue;
    let entries;
    try {
      entries = fs.readdirSync(absDir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (!ent.isFile()) continue;
      const candRel = relDir === "." ? ent.name : `${relDir}/${ent.name}`;
      if (editedSet.has(candRel.toLowerCase())) continue;
      if (!DS_COMPONENT_RE.test(candRel) || DS_COMPONENT_IGNORE_RE.test(candRel)) continue;
      siblings.push(candRel);
      if (siblings.length >= limit) return siblings;
    }
  }
  return siblings;
}

function evaluateDsRippleGateForStop(repoRoot, artifactDir, sessionId, isSubagent) {
  if (isSubagent) return { action: "noop" };
  if (!isDesignSystemRepo(repoRoot)) return { action: "noop" };
  if (!readDsRippleConfig(repoRoot).enabled) return { action: "noop" };

  const sp = getSessionStatePath(artifactDir, sessionId);
  if (!sp || !fs.existsSync(sp)) return { action: "noop" };

  let state;
  try {
    state = JSON.parse(fs.readFileSync(sp, "utf8"));
  } catch {
    return { action: "noop" };
  }
  const touched = Array.isArray(state.touched) ? state.touched : [];
  if (touched.length === 0) return { action: "noop" };

  const editedDs = touched
    .map((rel) => String(rel || "").replace(/\\/g, "/"))
    .filter((rel) => rel && !IGNORED_DIRTY_RE.test(rel) && DS_COMPONENT_RE.test(rel) && !DS_COMPONENT_IGNORE_RE.test(rel));
  if (editedDs.length === 0) return { action: "noop" };

  const audited = new Set(Array.isArray(state.dsRippleAuditedFiles) ? state.dsRippleAuditedFiles : []);
  const newlyEditedDs = editedDs.filter((f) => !audited.has(f));
  if (newlyEditedDs.length === 0) return { action: "noop" };

  // Record immediately BEFORE returning so the next Stop passes cleanly (strictly 1x per edited DS component set!)
  try {
    state.dsRippleAuditedFiles = [...new Set([...audited, ...editedDs])];
    fs.mkdirSync(path.dirname(sp), { recursive: true });
    fs.writeFileSync(sp, JSON.stringify(state) + "\n", "utf8");
  } catch {
    return { action: "noop" };
  }

  const siblings = findSiblingDsFiles(repoRoot, editedDs, 8);
  // Merge project-evolved DS sibling families & rules from .agents/skill-overrides/design-system-guard.json
  const dsOverride = loadSkillOverride(repoRoot, "design-system-guard");
  const editedBases = new Set(editedDs.map((p) => path.posix.basename(p).toLowerCase()));
  const editedLower = new Set(editedDs.map((p) => p.toLowerCase()));
  const familySiblings = [];
  if (dsOverride?.dsOverrides?.siblingFamilies && typeof dsOverride.dsOverrides.siblingFamilies === "object") {
    for (const members of Object.values(dsOverride.dsOverrides.siblingFamilies)) {
      if (!Array.isArray(members)) continue;
      const hit = members.some((m) => {
        const ml = String(m).toLowerCase();
        return editedLower.has(ml) || editedBases.has(path.posix.basename(ml));
      });
      if (!hit) continue;
      for (const m of members) {
        const ml = String(m).toLowerCase();
        if (editedLower.has(ml) || editedBases.has(path.posix.basename(ml))) continue;
        familySiblings.push(String(m));
      }
    }
  }
  const mergedSiblings = [...new Set([...familySiblings, ...siblings])].slice(0, 10);
  const siblingLine = mergedSiblings.length > 0 ? `Nearby/related sibling DS files to scan: ${mergedSiblings.join(", ")}\n` : "";
  const activeProjectDsRules = Array.isArray(dsOverride?.projectRules)
    ? dsOverride.projectRules.filter((r) => r && r.status !== "pruned").slice(-3).map((r) => r.rule)
    : [];
  const projectRulesLine = activeProjectDsRules.length > 0
    ? `Active project DS overlay rules: ${activeProjectDsRules.join(" | ")}\n`
    : "";

  return {
    action: "continue",
    gate: "ds-molecule-ripple",
    reason:
      `DS SIBLING-MOLECULE RIPPLE GATE (${newlyEditedDs.length} DS component/primitive file(s) modified: ${newlyEditedDs.slice(0, 5).join(", ")}):\n` +
      "Before closing this DS improvement or jumping to app screens, audit related/sibling molecules and primitives so accepted decisions stay consistent across the entire design system!\n" +
      siblingLine +
      projectRulesLine +
      "1. Quickly grep/inspect sibling molecules in the same family for the SAME pattern you just improved or removed (e.g., optional backdoor props like badge/appearance, contrast/surface rules, radius/height parity, token usage, states).\n" +
      "2. Do NOT silently rewrite untouched approved sibling molecules without user confirmation (Keep-List Lock).\n" +
      "3. Include a concise 'Related molecules to review' section in your reply listing concrete sibling candidates + proposed unifications, and ask whether to align them now before moving to screens (or confirm you checked siblings and none share the issue).",
  };
}

function snapshotDirtyStats(repoRoot) {
  const files = getChangedFiles(repoRoot);
  const snap = {};
  for (const rel of files) {
    if (IGNORED_DIRTY_RE.test(rel)) continue;
    const abs = path.join(repoRoot, rel);
    try {
      const st = fs.statSync(abs);
      if (st.isFile()) snap[rel] = `${Math.floor(st.mtimeMs)}:${st.size}`;
    } catch {
      snap[rel] = "missing";
    }
  }
  return snap;
}

const READ_ONLY_CMD_RE = /^\s*(?:git\s+(?:status|log|diff|show|branch|rev-parse|describe|tag\s+-l)\b|ls\b|dir\b|pwd\b|echo\b|rg\b|findstr\b|where\b|which\b|Get-ChildItem\b|Get-Content\b|Get-Item\b|Select-String\b|Select-Object\b|Measure-Object\b|Test-Path\b|node\s+(?:-v|--version|--check|scripts[\\/]tpl\.mjs\s+(?:validate|drift|links|fleet|retro|doctor|ds-check|evolve\s+(?:list|distill)|help|--help))\b|python\s+--version\b|(?:npm|pnpm|yarn)\s+(?:test|run\s+(?:test|lint|typecheck|check))\b|(?:npx\s+)?(?:vitest|jest|tsc|eslint|pytest)\b|cargo\s+(?:test|check|clippy)\b|gh\s+(?:run\s+(?:list|view|watch)|pr\s+(?:list|view)|issue\s+(?:list|view))\b)/i;

export function initSessionBaseline(repoRoot, artifactDir, sessionId = "") {
  const sp = getSessionStatePath(artifactDir, sessionId);
  if (!sp) return;
  try {
    const state = { baseline: snapshotDirtyStats(repoRoot), touched: [], didMutate: false, honestyAuditedFiles: [], dsRippleAuditedFiles: [] };
    fs.mkdirSync(path.dirname(sp), { recursive: true });
    fs.writeFileSync(sp, JSON.stringify(state) + "\n", "utf8");
  } catch {
    // ignore
  }
}

export function ensureSessionBaseline(repoRoot, artifactDir, sessionId = "") {
  const sp = getSessionStatePath(artifactDir, sessionId);
  if (!sp || fs.existsSync(sp)) return;
  initSessionBaseline(repoRoot, artifactDir, sessionId);
}

export function markSessionCommandMutation(repoRoot, artifactDir, commandLine, sessionId = "") {
  const sp = getSessionStatePath(artifactDir, sessionId);
  if (!sp) return;
  if (READ_ONLY_CMD_RE.test(String(commandLine || ""))) return;
  try {
    let state = { baseline: null, touched: [], didMutate: false, honestyAuditedFiles: [] };
    if (fs.existsSync(sp)) {
      state = JSON.parse(fs.readFileSync(sp, "utf8"));
    } else {
      state.baseline = snapshotDirtyStats(repoRoot);
    }
    state.didMutate = true;
    fs.mkdirSync(path.dirname(sp), { recursive: true });
    fs.writeFileSync(sp, JSON.stringify(state) + "\n", "utf8");
  } catch {
    // ignore
  }
}

export function recordSessionTouchedFiles(repoRoot, artifactDir, targetPaths, sessionId = "") {
  const sp = getSessionStatePath(artifactDir, sessionId);
  if (!sp || !Array.isArray(targetPaths) || targetPaths.length === 0) return;
  try {
    let state = { baseline: null, touched: [], didMutate: false, honestyAuditedFiles: [] };
    if (fs.existsSync(sp)) {
      state = JSON.parse(fs.readFileSync(sp, "utf8"));
    } else {
      state.baseline = snapshotDirtyStats(repoRoot);
    }
    const set = new Set(Array.isArray(state.touched) ? state.touched : []);
    for (const p of targetPaths) {
      const rel = normRelPath(p, repoRoot);
      if (rel && !rel.startsWith("..")) set.add(rel);
    }
    state.touched = [...set];
    state.didMutate = true;
    fs.mkdirSync(path.dirname(sp), { recursive: true });
    fs.writeFileSync(sp, JSON.stringify(state) + "\n", "utf8");
  } catch {
    // ignore
  }
}

export function getSessionChangedFiles(repoRoot, artifactDir, sessionId = "") {
  const sp = getSessionStatePath(artifactDir, sessionId);
  const current = snapshotDirtyStats(repoRoot);
  if (!sp) {
    // No artifactDir or sessionId (e.g. unit test without session dir) -> check current git changes
    return Object.keys(current);
  }
  if (!fs.existsSync(sp)) {
    // Already-open / resumed Antigravity chat where SessionStart never ran -> capture baseline now and do not blame pre-existing dirty files
    initSessionBaseline(repoRoot, artifactDir, sessionId);
    return [];
  }
  try {
    const state = JSON.parse(fs.readFileSync(sp, "utf8"));
    const touched = Array.isArray(state.touched) ? state.touched : [];
    // If THIS conversation never executed any write/edit/patch or mutating shell command,
    // never blame it for files edited concurrently by a parent or sibling worker in the same repo!
    if (!state.didMutate && touched.length === 0) {
      return [];
    }
    const baseline = state.baseline || {};
    const changed = new Set();
    for (const [rel, sig] of Object.entries(current)) {
      if (baseline[rel] !== sig) changed.add(rel);
    }
    for (const rel of touched) {
      if (rel && fs.existsSync(path.join(repoRoot, rel))) changed.add(rel);
    }
    return [...changed];
  } catch {
    return Object.keys(current);
  }
}

export function detectNewCompaction(transcriptPath, artifactDir) {
  if (!transcriptPath || !artifactDir || !fs.existsSync(transcriptPath)) {
    return { compacted: false, count: 0 };
  }
  const statePath = path.join(artifactDir, "scratch", "yokhan_compaction_state.json");
  let prev = { size: 0, checkpoints: 0, lastInjectedCount: 0 };
  if (fs.existsSync(statePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(statePath, "utf8"));
      prev = {
        size: Number(parsed.size || 0),
        checkpoints: Number(parsed.checkpoints || 0),
        lastInjectedCount: Number(parsed.lastInjectedCount ?? parsed.checkpoints ?? 0),
      };
    } catch {
      prev = { size: 0, checkpoints: 0, lastInjectedCount: 0 };
    }
  }
  let stat;
  try {
    stat = fs.statSync(transcriptPath);
  } catch {
    return { compacted: false, count: prev.checkpoints };
  }
  // Fast exit if transcript hasn't grown
  if (stat.size === prev.size) {
    return { compacted: false, count: prev.checkpoints };
  }

  let checkpoints = prev.checkpoints;
  let fd = null;
  try {
    fd = fs.openSync(transcriptPath, "r");
    if (stat.size > prev.size && prev.size > 0) {
      // Delta-read ONLY newly appended bytes (avoids loading 30MB+ transcripts into RAM on every PreInvocation!)
      const deltaLen = stat.size - prev.size;
      const buf = Buffer.alloc(deltaLen);
      fs.readSync(fd, buf, 0, deltaLen, prev.size);
      const deltaMatches = buf.toString("utf8").match(/"type"\s*:\s*"CHECKPOINT"/g);
      checkpoints = prev.checkpoints + (deltaMatches ? deltaMatches.length : 0);
    } else {
      // First scan or truncated transcript -> full count once
      const raw = fs.readFileSync(transcriptPath, "utf8");
      const matches = raw.match(/"type"\s*:\s*"CHECKPOINT"/g);
      checkpoints = matches ? matches.length : 0;
    }
  } catch {
    return { compacted: false, count: prev.checkpoints };
  } finally {
    if (fd !== null) { try { fs.closeSync(fd); } catch {} }
  }

  const isNew = checkpoints > prev.lastInjectedCount;
  const nextLastInjected = isNew ? checkpoints : prev.lastInjectedCount;
  try {
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(
      statePath,
      JSON.stringify({ size: stat.size, checkpoints, lastInjectedCount: nextLastInjected }) + "\n",
      "utf8"
    );
  } catch {
    // non-fatal
  }

  return {
    compacted: isNew,
    count: checkpoints,
  };
}

export function resolveRepoRoot(payload) {
  const candidates = [];
  if (payload?.cwd) candidates.push(payload.cwd);
  if (Array.isArray(payload?.workspacePaths) && payload.workspacePaths[0]) {
    candidates.push(payload.workspacePaths[0]);
  }
  candidates.push(process.cwd());

  for (const start of candidates) {
    let dir = path.resolve(start);
    for (let i = 0; i < 8; i++) {
      if (
        fs.existsSync(path.join(dir, ".git")) ||
        fs.existsSync(path.join(dir, "AGENTS.md")) ||
        fs.existsSync(path.join(dir, "tasks", "pinboard.md"))
      ) {
        return dir;
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return path.resolve(candidates[0] || process.cwd());
}

export function handleCoreEvent(payload) {
  const eventName = String(payload?.hookEventName || "");
  const repoRoot = resolveRepoRoot(payload);
  const artifactDir = String(payload?.artifactDirectoryPath || "");
  const sessionId = String(payload?.sessionId || payload?.session_id || "");
  const isSubagent = detectSubagentSession(payload, artifactDir);

  if (eventName === "SessionStart") {
    initSessionBaseline(repoRoot, artifactDir, sessionId);
    // Skip heavy pinboard/git-status injection inside short subagents (parent supplies bounded prompt)
    if (isSubagent) return { action: "noop" };

    const pinboard = readPinboard(repoRoot);
    const gitStat = getShortGitStatus(repoRoot);
    const parts = [];
    if (pinboard) {
      parts.push("ACTIVE PROJECT PINBOARD (`tasks/pinboard.md` — respect locked decisions and bans):\n" + pinboard);
    }
    if (gitStat && gitStat !== "(clean worktree)") {
      parts.push("Current worktree changes (`git status --short` — preserve unrelated dirty work):\n" + gitStat);
    }
    // Proactive 1-line signposts so agents don't hit avoidable hook denials or invent outdated styles
    const artContract = path.join(repoRoot, ".agents", "art-style-contract.json");
    if (fs.existsSync(artContract)) {
      parts.push("ART-STYLE CONTRACT ACTIVE: Read `.agents/art-style-contract.json` BEFORE calling `image-generator`/`generate_image` (prompts must match its JSON schema).");
    }
    const dsHints = [".storybook", "src/styles/tokens.css", "src/css/tokens.css", "tokens.css", "src/tokens.css"].filter((rel) =>
      fs.existsSync(path.join(repoRoot, rel))
    );
    if (dsHints.length > 0) {
      parts.push(`DESIGN SYSTEM PRESENT (${dsHints.join(", ")}): Load design-system-guard; inspect tokens/Storybook first, and after accepted component improvements propose sibling-molecule parity reviews.`);
    }
    const adaptiveSummary = formatOverridesForSessionStart(repoRoot);
    if (adaptiveSummary) {
      parts.push(adaptiveSummary);
    }
    if (parts.length === 0) return { action: "noop" };
    return { action: "inject", gate: "session-start", message: parts.join("\n\n") };
  }

  if (eventName === "PreInvocation") {
    ensureSessionBaseline(repoRoot, artifactDir, sessionId);
    // Claude Code PreCompact always fires right before compaction (no Antigravity CHECKPOINT scan needed)
    if (String(payload?.rawEventName || "") === "PreCompact") {
      const pinboard = readPinboard(repoRoot);
      if (!pinboard) return { action: "noop" };
      return {
        action: "inject",
        gate: "compaction-rehydrate",
        message: "COMPACTION REHYDRATION: Preserve these active goals, decisions, and bans across compaction:\n\n" + pinboard,
      };
    }
    const comp = detectNewCompaction(payload?.transcriptPath, artifactDir);
    if (!comp.compacted) return { action: "noop" };
    const pinboard = readPinboard(repoRoot);
    const lines = [
      `COMPACTION DETECTED (checkpoint #${comp.count}): Context was compacted. Silently re-anchoring active project state (do NOT nag the user to open a new chat):`,
    ];
    if (pinboard) {
      lines.push(pinboard);
    } else {
      lines.push("(No `tasks/pinboard.md` found. Pin key decisions and bans in `tasks/pinboard.md` if needed.)");
    }
    return { action: "inject", gate: "compaction-rehydrate", message: lines.join("\n\n") };
  }

  if (eventName === "PreToolUse") {
    const toolCall = payload?.toolCall || {};
    const toolName = String(toolCall.name || "").toLowerCase();
    const args = toolCall.args || {};

    // Shell command safety
    if (["run_command", "bash", "shell", "exec_command", "functions.exec_command"].includes(toolName)) {
      const cmd = String(args.CommandLine || args.commandLine || args.command || args.cmd || "");
      const verdict = checkCommandSafety(cmd);
      if (!verdict.allow) {
        return { action: "deny", gate: "safety-guard", reason: verdict.reason };
      }
      markSessionCommandMutation(repoRoot, artifactDir, cmd, sessionId);
      return { action: "allow" };
    }

    // File read/write safety + Golden Lock + Preventive Mojibake Guard (including Codex apply_patch & Claude MultiEdit)
    if (["write_file", "edit_file", "write", "edit", "multiedit", "apply_patch", "read_file", "read"].includes(toolName)) {
      const targetPaths = [];
      const singlePath = String(args.Path || args.path || args.file_path || args.filePath || args.TargetFile || args.targetFile || "").trim();
      if (singlePath) targetPaths.push(singlePath);
      if (toolName === "apply_patch") {
        const patchText = String(args.patch || args.input || args.raw || "");
        const patchMatches = patchText.matchAll(/^\*\*\*\s+(?:Update|Add|Delete)\s+File:\s+(.+)$/gm);
        for (const m of patchMatches) {
          if (m[1]?.trim()) targetPaths.push(m[1].trim());
        }
      }
      const isWrite = ["write_file", "edit_file", "write", "edit", "multiedit", "apply_patch"].includes(toolName);
      for (const filePath of targetPaths) {
        if (isSensitivePath(filePath)) {
          return {
            action: "deny",
            gate: "safety-guard",
            reason: `SAFETY GUARD BLOCKED: Access to sensitive secret/credential path "${filePath}" is denied.`,
          };
        }
        if (isWrite) {
          const lock = matchGoldenLock(filePath, repoRoot);
          if (lock) {
            return {
              action: "ask",
              gate: "golden-lock",
              reason:
                `GOLDEN LOCK PROTECTION: "${lock.path}" is marked as an accepted artifact` +
                (lock.reason ? ` (${lock.reason})` : "") +
                ". Confirm that the user explicitly asked to modify it.",
            };
          }
          // Preventive mojibake check BEFORE corrupted UTF-8/CP1251/CP866 hits disk
          const normBase = path.basename(filePath).toLowerCase();
          if (isTextFile(filePath) && normBase !== "text-policy.mjs" && normBase !== "test-template.mjs") {
            const textsToCheck = [];
            if (typeof args.Content === "string") textsToCheck.push(args.Content);
            if (typeof args.content === "string") textsToCheck.push(args.content);
            if (typeof args.Replacement === "string") textsToCheck.push(args.Replacement);
            if (typeof args.new_string === "string") textsToCheck.push(args.new_string);
            if (Array.isArray(args.Edits)) {
              for (const ed of args.Edits) {
                if (typeof ed?.Replacement === "string") textsToCheck.push(ed.Replacement);
              }
            }
            if (textsToCheck.some((t) => hasMojibake(t))) {
              return {
                action: "deny",
                gate: "mojibake-prevent",
                reason: `TEXT POLICY GUARD BLOCKED: Write to "${filePath}" contains corrupted encoding / mojibake (U+FFFD or CP1251/CP866-decoded UTF-8). Rewrite in clean UTF-8 without mojibake.`,
              };
            }
          }
        }
      }
      if (isWrite && targetPaths.length > 0) {
        recordSessionTouchedFiles(repoRoot, artifactDir, targetPaths, sessionId);
      }
      return { action: "allow" };
    }

    return { action: "allow" };
  }

  if (eventName === "Stop") {
    const reason = String(payload?.terminationReason || "");
    const continuationActive = Boolean(payload?.continuationActive);
    if ((reason && reason !== "NO_TOOL_CALL") || continuationActive) {
      return { action: "noop" };
    }

    // Only check files modified/created during THIS session (never false-block read-only subagents on pre-existing dirty repos)
    const sessionChanged = getSessionChangedFiles(repoRoot, artifactDir, sessionId);
    if (sessionChanged.length === 0) {
      return { action: "noop" };
    }

    const textFailures = checkFilesTextPolicy(sessionChanged, repoRoot);
    if (textFailures.length > 0) {
      const details = textFailures
        .map((f) => `- ${f.file}: ${f.errors.map((e) => e.message).join("; ")}`)
        .join("\n");
      return {
        action: "continue",
        gate: "text-policy",
        reason: `TEXT POLICY GATE: File(s) modified in this session violate UTF-8/LF policy:\n${details}\nFix encoding/line endings before finishing.`,
      };
    }

    // Cross-project sync gate (0ms no-op if .agents/linked-projects.json is absent; advisory watch-only skips subagents & default Stop)
    const linkVerdict = evaluateLinkedProjectsForStop(repoRoot, artifactDir, sessionChanged, { isSubagent });
    if (linkVerdict.action !== "noop") {
      return linkVerdict;
    }

    // 1-shot DS Sibling-Molecule Ripple Gate (main chats in DS repos only; triggers once per edited DS component/primitive set)
    const dsRippleVerdict = evaluateDsRippleGateForStop(repoRoot, artifactDir, sessionId, isSubagent);
    if (dsRippleVerdict.action !== "noop") {
      return dsRippleVerdict;
    }

    // Smart one-shot Honesty Self-Audit Gate (main chats only; counts strictly agent-authored state.touched >=5 non-doc files)
    const honestyVerdict = evaluateHonestyGateForStop(repoRoot, artifactDir, sessionId, isSubagent);
    if (honestyVerdict.action !== "noop") {
      return honestyVerdict;
    }

    return { action: "noop" };
  }

  return { action: "noop" };
}
