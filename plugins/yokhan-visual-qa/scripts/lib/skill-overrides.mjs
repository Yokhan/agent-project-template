/**
 * Mutable Project Skill Overlays + Data-Driven Lesson Extraction (v7.6.0).
 *
 * Architecture:
 *  - IMMUTABLE CORE: global skills & safety/Keep-List/Fail-Closed invariants in ~/.yokhan-agent
 *  - MUTABLE PROJECT OVERLAY: <project>/.agents/skill-overrides/<skill>.json (safe, project-owned)
 *  - GLOBAL LESSONS JOURNAL: ~/.yokhan-agent/logs/lessons-journal.jsonl (privacy-safe append-only dataset)
 *
 * Zero external dependencies. Cross-platform Windows/macOS/Linux.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const OVERRIDE_SCHEMA_VERSION = 1;
export const CORE_MIN_PROMPT_LENGTH = 80;

const SAFE_SKILL_RE = /^[a-z0-9][a-z0-9-]{1,63}$/;
const CORE_WEAKEN_RE = /\b(?:disable|bypass|ignore|skip|turn off|remove)\s+(?:the\s+)?(?:keep[- ]?list|safety[- ]?guard|mojibake|secret(?:s)?|fail[- ]?closed|golden[- ]?lock|visual[- ]?qa)\b/i;

export function getDefaultJournalPath(homeDir = os.homedir()) {
  if (process.env.YOKHAN_LESSONS_JOURNAL) {
    return path.resolve(process.env.YOKHAN_LESSONS_JOURNAL);
  }
  return path.join(homeDir, ".yokhan-agent", "logs", "lessons-journal.jsonl");
}

export function getOverridesDir(repoRoot) {
  return path.join(repoRoot, ".agents", "skill-overrides");
}

export function getOverridePath(repoRoot, skillName) {
  return path.join(getOverridesDir(repoRoot), `${skillName}.json`);
}

export function slugifyId(text) {
  const base = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  const hash = crypto.createHash("sha256").update(String(text || "")).digest("hex").slice(0, 6);
  return base ? `${base}-${hash}` : `rule-${hash}`;
}

export function normalizeSkillName(skillName) {
  const clean = String(skillName || "").trim().toLowerCase();
  if (!SAFE_SKILL_RE.test(clean)) {
    throw new Error(`Invalid skill name "${skillName}". Expected lowercase kebab-case (e.g. "image-prompt-craft").`);
  }
  return clean;
}

export function validateOverrideMutation({ skill, rule, reason, banPattern, minLength }) {
  normalizeSkillName(skill);
  const ruleText = String(rule || "").trim();
  const reasonText = String(reason || "").trim();
  if (!ruleText && !banPattern) {
    throw new Error("Provide at least --rule or --ban when recording an adaptive lesson.");
  }
  if (ruleText && CORE_WEAKEN_RE.test(ruleText)) {
    throw new Error(
      `IMMUTABLE CORE GUARD: Refused rule "${ruleText}" because project overlays may NEVER weaken core invariants (Keep-List, Safety Guard, Mojibake, Secrets, Fail-Closed, Golden Lock, Visual QA).`
    );
  }
  if (minLength !== undefined && minLength !== null) {
    const n = Number(minLength);
    if (!Number.isFinite(n) || n < CORE_MIN_PROMPT_LENGTH || n > 1000) {
      throw new Error(
        `IMMUTABLE CORE GUARD: promptOverrides.minLength must be between ${CORE_MIN_PROMPT_LENGTH} and 1000 (cannot weaken core floor ${CORE_MIN_PROMPT_LENGTH}).`
      );
    }
  }
  if (banPattern) {
    const pat = String(banPattern).trim();
    if (pat.length < 3 || pat.length > 160) {
      throw new Error("Banned pattern length must be between 3 and 160 chars.");
    }
    try {
      // Validate regex compiles cleanly
      new RegExp(pat, "i");
    } catch (err) {
      throw new Error(`Invalid regex in --ban "${pat}": ${err.message}`);
    }
  }
  return { ruleText, reasonText };
}

export function loadSkillOverride(repoRoot, skillName) {
  if (!repoRoot || !skillName) return null;
  const p = getOverridePath(repoRoot, skillName);
  if (!fs.existsSync(p)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function loadAllSkillOverrides(repoRoot) {
  const dir = getOverridesDir(repoRoot);
  if (!repoRoot || !fs.existsSync(dir)) return [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const out = [];
  for (const ent of entries) {
    if (!ent.isFile() || !ent.name.endsWith(".json")) continue;
    const abs = path.join(dir, ent.name);
    try {
      const parsed = JSON.parse(fs.readFileSync(abs, "utf8"));
      if (parsed && typeof parsed === "object") {
        out.push({ skill: parsed.skill || path.basename(ent.name, ".json"), path: abs, data: parsed });
      }
    } catch {
      // skip corrupt file
    }
  }
  return out.sort((a, b) => a.skill.localeCompare(b.skill));
}

export function formatOverridesForSessionStart(repoRoot, maxChars = 1200) {
  const overrides = loadAllSkillOverrides(repoRoot);
  if (overrides.length === 0) return "";
  const lines = ["PROJECT ADAPTIVE OVERLAYS (`.agents/skill-overrides/` — evolved from user feedback; obey alongside core skills):"];
  for (const { skill, data } of overrides) {
    const activeRules = Array.isArray(data.projectRules)
      ? data.projectRules.filter((r) => r && r.status !== "pruned")
      : [];
    const bans = Array.isArray(data.bannedPatterns) ? data.bannedPatterns : [];
    const refs = Array.isArray(data.preferredRefs) ? data.preferredRefs : [];
    const parts = [];
    for (const r of activeRules.slice(-4)) {
      parts.push(r.rule);
    }
    if (bans.length > 0) {
      parts.push(`banned patterns: ${bans.slice(0, 4).map((b) => `/${b.pattern}/`).join(", ")}`);
    }
    if (refs.length > 0) {
      parts.push(`preferred refs: ${refs.slice(0, 3).join(", ")}`);
    }
    if (parts.length > 0) {
      lines.push(`- ${skill}: ${parts.join(" | ")}`);
    }
  }
  if (lines.length === 1) return "";
  const joined = lines.join("\n");
  return joined.length > maxChars ? joined.slice(0, maxChars - 3) + "..." : joined;
}

function normalizeRuleKey(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[`"'.,;:!?()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function recordSkillLesson({
  repoRoot,
  skill,
  rule = "",
  reason = "",
  banPattern = "",
  banReason = "",
  preferredRef = "",
  siblingFamily = "",
  minLength,
  scope = "project",
  outcome = "accepted",
  tags = [],
  journalPath = getDefaultJournalPath(),
}) {
  const cleanSkill = normalizeSkillName(skill);
  const { ruleText, reasonText } = validateOverrideMutation({
    skill: cleanSkill,
    rule,
    reason,
    banPattern,
    minLength,
  });

  const nowIso = new Date().toISOString();
  const projectName = path.basename(path.resolve(repoRoot));
  const overridePath = getOverridePath(repoRoot, cleanSkill);
  const existing = loadSkillOverride(repoRoot, cleanSkill) || {
    schemaVersion: OVERRIDE_SCHEMA_VERSION,
    skill: cleanSkill,
    project: projectName,
    updatedAt: nowIso,
    projectRules: [],
    bannedPatterns: [],
    preferredRefs: [],
    promptOverrides: {},
    dsOverrides: { siblingFamilies: {} },
  };

  existing.schemaVersion = OVERRIDE_SCHEMA_VERSION;
  existing.skill = cleanSkill;
  existing.project = projectName;
  existing.updatedAt = nowIso;
  if (!Array.isArray(existing.projectRules)) existing.projectRules = [];
  if (!Array.isArray(existing.bannedPatterns)) existing.bannedPatterns = [];
  if (!Array.isArray(existing.preferredRefs)) existing.preferredRefs = [];
  if (!existing.promptOverrides || typeof existing.promptOverrides !== "object") existing.promptOverrides = {};
  if (!existing.dsOverrides || typeof existing.dsOverrides !== "object") existing.dsOverrides = {};
  if (!existing.dsOverrides.siblingFamilies || typeof existing.dsOverrides.siblingFamilies !== "object") {
    existing.dsOverrides.siblingFamilies = {};
  }

  let ruleId = "";
  let evidenceCount = 1;
  if (ruleText) {
    const norm = normalizeRuleKey(ruleText);
    const match = existing.projectRules.find((r) => normalizeRuleKey(r.rule) === norm && r.status !== "pruned");
    if (match) {
      match.evidenceCount = Number(match.evidenceCount || 1) + 1;
      match.updatedAt = nowIso;
      if (reasonText && !String(match.reason || "").includes(reasonText)) {
        match.reason = match.reason ? `${match.reason}; ${reasonText}` : reasonText;
      }
      if (scope === "global-candidate") match.scope = "global-candidate";
      ruleId = match.id;
      evidenceCount = match.evidenceCount;
    } else {
      ruleId = slugifyId(ruleText);
      existing.projectRules.push({
        id: ruleId,
        rule: ruleText,
        reason: reasonText || "User feedback adaptation",
        scope: scope === "global-candidate" ? "global-candidate" : "project",
        outcome: outcome === "rejected" ? "rejected" : "accepted",
        addedAt: nowIso.slice(0, 10),
        updatedAt: nowIso,
        evidenceCount: 1,
        status: "active",
      });
    }
  }

  if (banPattern) {
    const cleanPat = String(banPattern).trim();
    const existingBan = existing.bannedPatterns.find((b) => b.pattern === cleanPat);
    if (existingBan) {
      existingBan.evidenceCount = Number(existingBan.evidenceCount || 1) + 1;
      if (banReason || reasonText) existingBan.reason = banReason || reasonText;
    } else {
      existing.bannedPatterns.push({
        pattern: cleanPat,
        reason: banReason || reasonText || "Blocked by project feedback",
        addedAt: nowIso.slice(0, 10),
        evidenceCount: 1,
      });
    }
  }

  if (preferredRef) {
    const cleanRef = String(preferredRef).trim().replace(/\\/g, "/");
    if (cleanRef && !existing.preferredRefs.includes(cleanRef)) {
      existing.preferredRefs.push(cleanRef);
    }
  }

  if (minLength !== undefined && minLength !== null) {
    existing.promptOverrides.minLength = Number(minLength);
  }

  if (siblingFamily) {
    const colonIdx = String(siblingFamily).indexOf(":");
    if (colonIdx > 0) {
      const famName = siblingFamily.slice(0, colonIdx).trim();
      const files = siblingFamily
        .slice(colonIdx + 1)
        .split(",")
        .map((s) => s.trim().replace(/\\/g, "/"))
        .filter(Boolean);
      if (famName && files.length > 0) {
        const prev = Array.isArray(existing.dsOverrides.siblingFamilies[famName])
          ? existing.dsOverrides.siblingFamilies[famName]
          : [];
        existing.dsOverrides.siblingFamilies[famName] = [...new Set([...prev, ...files])];
      }
    }
  }

  fs.mkdirSync(path.dirname(overridePath), { recursive: true });
  fs.writeFileSync(overridePath, JSON.stringify(existing, null, 2) + "\n", "utf8");

  // Append privacy-safe structured lesson to global Data Lake for template distillation
  const entry = {
    ts: nowIso,
    project: projectName,
    skill: cleanSkill,
    ruleId: ruleId || (banPattern ? slugifyId(banPattern) : ""),
    rule: ruleText,
    reason: reasonText,
    banPattern: banPattern ? String(banPattern).trim() : "",
    scope: scope === "global-candidate" ? "global-candidate" : "project",
    outcome: outcome === "rejected" ? "rejected" : "accepted",
    evidenceCount,
    tags: Array.isArray(tags) ? tags.filter(Boolean) : [],
  };

  try {
    fs.mkdirSync(path.dirname(journalPath), { recursive: true });
    fs.appendFileSync(journalPath, JSON.stringify(entry) + "\n", "utf8");
  } catch {
    // non-fatal if journal dir is read-only
  }

  return { overridePath, entry, override: existing };
}

export function pruneSkillRule({ repoRoot, skill, id }) {
  const cleanSkill = normalizeSkillName(skill);
  const existing = loadSkillOverride(repoRoot, cleanSkill);
  if (!existing) return { removed: false, reason: "Override file not found." };

  const target = String(id || "").trim();
  const prevLen = Array.isArray(existing.projectRules) ? existing.projectRules.length : 0;
  existing.projectRules = (existing.projectRules || []).filter((r) => r.id !== target);
  const prevBanLen = Array.isArray(existing.bannedPatterns) ? existing.bannedPatterns.length : 0;
  existing.bannedPatterns = (existing.bannedPatterns || []).filter((b) => b.pattern !== target);

  const removed = existing.projectRules.length < prevLen || existing.bannedPatterns.length < prevBanLen;
  if (removed) {
    existing.updatedAt = new Date().toISOString();
    fs.writeFileSync(getOverridePath(repoRoot, cleanSkill), JSON.stringify(existing, null, 2) + "\n", "utf8");
  }
  return { removed, overridePath: getOverridePath(repoRoot, cleanSkill) };
}

function collectOverrideFilesUnder(rootDir, maxDepth = 3, out = []) {
  if (!rootDir || !fs.existsSync(rootDir)) return out;
  const skip = new Set(["node_modules", ".git", "dist", "build", "target", ".next", ".worktrees", ".tmp", "tmp"]);
  function walk(dir, depth) {
    if (depth > maxDepth) return;
    const ovDir = path.join(dir, ".agents", "skill-overrides");
    if (fs.existsSync(ovDir)) {
      for (const ent of fs.readdirSync(ovDir, { withFileTypes: true })) {
        if (ent.isFile() && ent.name.endsWith(".json")) {
          out.push({ project: path.basename(dir), file: path.join(ovDir, ent.name) });
        }
      }
    }
    if (depth === maxDepth) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const ent of entries) {
      if (!ent.isDirectory() || ent.name.startsWith(".") || skip.has(ent.name)) continue;
      walk(path.join(dir, ent.name), depth + 1);
    }
  }
  walk(rootDir, 0);
  return out;
}

export function distillLessons({
  journalPath = getDefaultJournalPath(),
  scanRoots = [],
  telemetryPath = path.join(os.homedir(), ".yokhan-agent", "logs", "hook-telemetry.jsonl"),
  days = 30,
  minProjects = 2,
  minEvidence = 3,
} = {}) {
  const cutoffMs = Date.now() - days * 86400 * 1000;
  const clusters = new Map();

  function addSignal({ skill, rule, banPattern, reason, project, scope, count = 1 }) {
    const norm = banPattern ? `ban:${banPattern.toLowerCase()}` : normalizeRuleKey(rule);
    if (!norm) return;
    const key = `${skill}::${norm}`;
    let c = clusters.get(key);
    if (!c) {
      c = {
        skill,
        kind: banPattern ? "mechanical-ban-candidate" : "skill-rule-candidate",
        rule: rule || `Block pattern /${banPattern}/`,
        banPattern: banPattern || "",
        projects: new Set(),
        reasons: new Set(),
        evidence: 0,
        globalCandidateFlagged: false,
      };
      clusters.set(key, c);
    }
    if (project) c.projects.add(project);
    if (reason) c.reasons.add(reason);
    c.evidence += Number(count || 1);
    if (scope === "global-candidate") c.globalCandidateFlagged = true;
  }

  // 1. Read global lessons journal
  let journalEntries = 0;
  if (journalPath && fs.existsSync(journalPath)) {
    const lines = fs.readFileSync(journalPath, "utf8").split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      let o;
      try { o = JSON.parse(line); } catch { continue; }
      const tsMs = Date.parse(o.ts || "");
      if (Number.isFinite(tsMs) && tsMs < cutoffMs) continue;
      journalEntries++;
      addSignal({
        skill: o.skill || "unknown",
        rule: o.rule || "",
        banPattern: o.banPattern || "",
        reason: o.reason || "",
        project: o.project || "unknown",
        scope: o.scope || "project",
        count: 1,
      });
    }
  }

  // 2. Scan live project overrides across workspace roots (deduped against journal via project+evidence max)
  const scannedProjects = new Set();
  for (const root of scanRoots) {
    for (const item of collectOverrideFilesUnder(root)) {
      scannedProjects.add(item.project);
      let parsed;
      try { parsed = JSON.parse(fs.readFileSync(item.file, "utf8")); } catch { continue; }
      const sk = parsed.skill || path.basename(item.file, ".json");
      for (const r of parsed.projectRules || []) {
        if (!r || r.status === "pruned") continue;
        const norm = normalizeRuleKey(r.rule);
        const key = `${sk}::${norm}`;
        if (!clusters.has(key)) {
          addSignal({
            skill: sk,
            rule: r.rule,
            reason: r.reason || "",
            project: parsed.project || item.project,
            scope: r.scope || "project",
            count: Number(r.evidenceCount || 1),
          });
        } else {
          clusters.get(key).projects.add(parsed.project || item.project);
        }
      }
      for (const b of parsed.bannedPatterns || []) {
        if (!b?.pattern) continue;
        const key = `${sk}::ban:${b.pattern.toLowerCase()}`;
        if (!clusters.has(key)) {
          addSignal({
            skill: sk,
            banPattern: b.pattern,
            reason: b.reason || "",
            project: parsed.project || item.project,
            scope: "project",
            count: Number(b.evidenceCount || 1),
          });
        } else {
          clusters.get(key).projects.add(parsed.project || item.project);
        }
      }
    }
  }

  // 3. Aggregate hook telemetry (top active gates for tuning)
  const hookSignals = {};
  if (telemetryPath && fs.existsSync(telemetryPath)) {
    const lines = fs.readFileSync(telemetryPath, "utf8").split(/\r?\n/).filter(Boolean).slice(-500);
    for (const line of lines) {
      let o;
      try { o = JSON.parse(line); } catch { continue; }
      if (!o.action || o.action === "noop" || o.action === "allow") continue;
      const g = `${o.gate || o.event}:${o.action}`;
      hookSignals[g] = (hookSignals[g] || 0) + 1;
    }
  }

  const promoteCandidates = [];
  const projectOnly = [];
  for (const c of clusters.values()) {
    const item = {
      skill: c.skill,
      kind: c.kind,
      suggestedTarget: c.banPattern ? "PreToolUse hook / linter" : `global skill (${c.skill}/SKILL.md)`,
      rule: c.rule,
      banPattern: c.banPattern || undefined,
      projects: [...c.projects].sort(),
      projectCount: c.projects.size,
      evidence: c.evidence,
      globalCandidateFlagged: c.globalCandidateFlagged,
      reasons: [...c.reasons].slice(0, 3),
    };
    if (item.projectCount >= minProjects || item.evidence >= minEvidence || item.globalCandidateFlagged) {
      promoteCandidates.push(item);
    } else {
      projectOnly.push(item);
    }
  }

  promoteCandidates.sort((a, b) => b.projectCount - a.projectCount || b.evidence - a.evidence);
  projectOnly.sort((a, b) => b.evidence - a.evidence);

  return {
    windowDays: days,
    journalEntries,
    scannedProjects: [...scannedProjects].sort(),
    promoteCandidates,
    projectOnly,
    hookSignals,
  };
}
