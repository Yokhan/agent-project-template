import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const IGNORED_DIRS = new Set([".git", "node_modules", "dist", "build", ".next", ".turbo", "__pycache__"]);

export function loadLinkedProjectsConfig(repoRoot) {
  const cfgPath = path.join(repoRoot, ".agents", "linked-projects.json");
  if (!fs.existsSync(cfgPath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    return {
      path: cfgPath,
      schemaVersion: parsed.schemaVersion || 1,
      strictAdvisory: Boolean(parsed.strictAdvisory),
      links: Array.isArray(parsed.links) ? parsed.links : [],
    };
  } catch (err) {
    return {
      path: cfgPath,
      parseError: err.message,
      links: [],
    };
  }
}

export function getChangedFiles(repoRoot) {
  try {
    const out = execFileSync("git", ["-c", "core.quotepath=false", "status", "--porcelain", "-uall"], {
      cwd: repoRoot,
      encoding: "utf8",
      timeout: 2500,
      stdio: ["ignore", "pipe", "ignore"],
    });
    if (!out.trim()) return [];
    const files = [];
    for (const rawLine of out.split(/\r?\n/)) {
      if (!rawLine || rawLine.length < 4) continue;
      let rel = rawLine.slice(3).trim();
      const arrow = rel.indexOf(" -> ");
      if (arrow >= 0) rel = rel.slice(arrow + 4).trim();
      rel = rel.replace(/^"|"$/g, "").replace(/\\/g, "/");
      if (rel) files.push(rel);
    }
    return [...new Set(files)];
  } catch {
    return [];
  }
}

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function walkFilesRel(rootDir, cur = rootDir, out = []) {
  if (!fs.existsSync(cur)) return out;
  for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(ent.name)) continue;
    const abs = path.join(cur, ent.name);
    if (ent.isDirectory()) walkFilesRel(rootDir, abs, out);
    else out.push(path.relative(rootDir, abs).replace(/\\/g, "/"));
  }
  return out;
}

export function matchesWatch(relFile, watchPatterns) {
  if (!Array.isArray(watchPatterns) || watchPatterns.length === 0) return true;
  const norm = String(relFile || "").replace(/\\/g, "/").replace(/^\.\//, "");
  const lower = norm.toLowerCase();
  for (const rawPat of watchPatterns) {
    const pat = String(rawPat || "").trim().replace(/\\/g, "/").replace(/^\.\//, "").toLowerCase();
    if (!pat) continue;
    if (pat === "*" || pat === "**") return true;
    if (pat.startsWith("*.")) {
      if (lower.endsWith(pat.slice(1))) return true;
      continue;
    }
    if (pat.endsWith("/")) {
      if (lower.startsWith(pat) || lower.includes(`/${pat}`)) return true;
      continue;
    }
    if (pat.includes("*")) {
      const reStr = "^" + pat
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*\*/g, "___GLOBSTAR___")
        .replace(/\*/g, "[^/]*")
        .replace(/___GLOBSTAR___/g, ".*") + "$";
      if (new RegExp(reStr).test(lower)) return true;
      continue;
    }
    if (lower === pat || lower.startsWith(`${pat}/`)) return true;
  }
  return false;
}

function compareMirror(repoRoot, targetRepoRoot, mirror) {
  const srcRel = String(mirror.source || "").replace(/\\/g, "/");
  const dstRel = String(mirror.target || mirror.source || "").replace(/\\/g, "/");
  const srcAbs = path.resolve(repoRoot, srcRel);
  const dstAbs = path.resolve(targetRepoRoot, dstRel);
  const drifts = [];

  if (!fs.existsSync(srcAbs)) {
    drifts.push({ type: "missing-source", source: srcRel, target: dstRel, srcAbs, dstAbs });
    return drifts;
  }

  const srcStat = fs.statSync(srcAbs);
  if (srcStat.isFile()) {
    if (!fs.existsSync(dstAbs)) {
      drifts.push({ type: "missing-target", source: srcRel, target: dstRel, srcAbs, dstAbs });
    } else if (sha256File(srcAbs) !== sha256File(dstAbs)) {
      drifts.push({ type: "content-drift", source: srcRel, target: dstRel, srcAbs, dstAbs });
    }
    return drifts;
  }

  if (srcStat.isDirectory()) {
    const relFiles = walkFilesRel(srcAbs);
    for (const rel of relFiles) {
      const sFile = path.join(srcAbs, rel);
      const dFile = path.join(dstAbs, rel);
      const sLabel = `${srcRel.replace(/\/$/, "")}/${rel}`;
      const dLabel = `${dstRel.replace(/\/$/, "")}/${rel}`;
      if (!fs.existsSync(dFile)) {
        drifts.push({ type: "missing-target", source: sLabel, target: dLabel, srcAbs: sFile, dstAbs: dFile });
      } else if (sha256File(sFile) !== sha256File(dFile)) {
        drifts.push({ type: "content-drift", source: sLabel, target: dLabel, srcAbs: sFile, dstAbs: dFile });
      }
    }
  }
  return drifts;
}

function checkPackageFileLinks(repoRoot) {
  const pkgPath = path.join(repoRoot, "package.json");
  if (!fs.existsSync(pkgPath)) return [];
  const broken = [];
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    for (const sec of ["dependencies", "devDependencies", "optionalDependencies"]) {
      const deps = pkg[sec];
      if (!deps || typeof deps !== "object") continue;
      for (const [depName, spec] of Object.entries(deps)) {
        if (typeof spec !== "string" || !spec.startsWith("file:")) continue;
        const relTarget = spec.slice(5).trim();
        if (!relTarget || !relTarget.startsWith("..")) continue;
        const absTarget = path.resolve(repoRoot, relTarget);
        if (!fs.existsSync(absTarget)) {
          broken.push({ depName, spec, resolved: absTarget });
        }
      }
    }
  } catch {
    // ignore malformed package.json
  }
  return broken;
}

function checkReferenceFiles(repoRoot, targetRepoRoot, refs) {
  const broken = [];
  if (!Array.isArray(refs)) return broken;
  for (const ref of refs) {
    if (typeof ref === "string") {
      const abs = path.resolve(targetRepoRoot, ref);
      if (!fs.existsSync(abs)) {
        broken.push({ targetFile: ref, reason: "Missing referenced file in linked repo" });
      }
      continue;
    }
    if (ref && typeof ref === "object") {
      const targetFile = String(ref.targetFile || "");
      if (!targetFile) continue;
      const absTarget = path.resolve(targetRepoRoot, targetFile);
      if (!fs.existsSync(absTarget)) {
        broken.push({ targetFile, reason: "Missing target file in linked repo" });
        continue;
      }
      if (ref.mustContain) {
        const text = fs.readFileSync(absTarget, "utf8");
        if (!text.includes(String(ref.mustContain))) {
          broken.push({ targetFile, reason: `Expected reference "${ref.mustContain}" not found` });
        }
      }
    }
  }
  return broken;
}

export function evaluateLinkedProjects(repoRoot, { changedFiles = null, runScripts = true } = {}) {
  const cfg = loadLinkedProjectsConfig(repoRoot);
  const errors = [];
  const warnings = [];
  const advisoryMatches = [];
  const mirrorDrifts = [];
  const isCI = Boolean(process.env.CI);

  // Even without linked-projects.json, check local file:../ package links
  if (!isCI) {
    for (const b of checkPackageFileLinks(repoRoot)) {
      warnings.push(`Broken local package.json link "${b.depName}": "${b.spec}" (target missing on disk)`);
    }
  }

  if (!cfg) {
    return { configured: false, errors, warnings, advisoryMatches, mirrorDrifts };
  }
  if (cfg.parseError) {
    errors.push(`Invalid JSON in .agents/linked-projects.json: ${cfg.parseError}`);
    return { configured: true, errors, warnings, advisoryMatches, mirrorDrifts };
  }

  const changed = Array.isArray(changedFiles) ? changedFiles : null;

  for (const link of cfg.links) {
    const linkName = String(link.name || link.repo || "unnamed-link");
    const repoRel = String(link.repo || "").trim();
    if (!repoRel) {
      errors.push(`Link "${linkName}" is missing "repo" path.`);
      continue;
    }
    const targetRepoRoot = path.isAbsolute(repoRel) ? path.resolve(repoRel) : path.resolve(repoRoot, repoRel);
    const repoExists = fs.existsSync(targetRepoRoot);

    if (!repoExists) {
      if (isCI && !link.requiredInCI) continue;
      const msg = `Linked repo "${linkName}" (${repoRel}) not found on disk`;
      if (link.required) errors.push(msg);
      else warnings.push(msg);
      continue;
    }

    const matchedChanged = changed
      ? changed.filter((f) => matchesWatch(f, link.watch))
      : [];

    // 1. Deterministic mirror checks (in Stop mode when changedFiles is given, only check if watched/mirrored files changed)
    let hasDeterministicRule = false;
    if (Array.isArray(link.mirrors) && link.mirrors.length > 0) {
      hasDeterministicRule = true;
      const mirrorWatch = [
        ...(Array.isArray(link.watch) ? link.watch : []),
        ...link.mirrors.map((m) => String(m.source || "")).filter(Boolean),
      ];
      const shouldCheckMirrors = changed === null || changed.some((f) => matchesWatch(f, mirrorWatch));
      if (shouldCheckMirrors) {
        for (const m of link.mirrors) {
          const drifts = compareMirror(repoRoot, targetRepoRoot, m);
          for (const d of drifts) {
            mirrorDrifts.push({ linkName, repo: repoRel, ...d });
            errors.push(
              `Mirror drift [${linkName} -> ${repoRel}]: "${d.source}" -> "${d.target}" (${d.type})`
            );
          }
        }
      }
    }

    // 2. Reference checks (in Stop mode, run when watched files changed)
    if (Array.isArray(link.references) && link.references.length > 0) {
      hasDeterministicRule = true;
      const shouldCheckRefs = changed === null || matchedChanged.length > 0;
      if (shouldCheckRefs) {
        const brokenRefs = checkReferenceFiles(repoRoot, targetRepoRoot, link.references);
        for (const br of brokenRefs) {
          errors.push(`Broken reference [${linkName} -> ${repoRel}]: ${br.targetFile} (${br.reason})`);
        }
      }
    }

    // 3. Downstream checkScript (run when not filtered by changedFiles, or when watched files changed)
    if (link.checkScript && runScripts) {
      hasDeterministicRule = true;
      const shouldRun = changed === null || matchedChanged.length > 0;
      if (shouldRun) {
        const scriptAbs = path.resolve(repoRoot, String(link.checkScript));
        if (!fs.existsSync(scriptAbs)) {
          warnings.push(`Link "${linkName}" checkScript not found: ${link.checkScript}`);
        } else {
          try {
            execFileSync(process.execPath, [scriptAbs], {
              cwd: repoRoot,
              encoding: "utf8",
              timeout: 5000,
              stdio: ["ignore", "pipe", "pipe"],
            });
          } catch (err) {
            const detail = String(err.stderr || err.stdout || err.message || "").trim().slice(0, 400);
            errors.push(`Linked checkScript failed [${linkName}: ${link.checkScript}]: ${detail}`);
          }
        }
      }
    }

    // 4. Advisory watch-trigger reminder (only when changed files matched watch and no deterministic rule already failed)
    if (changed !== null && matchedChanged.length > 0 && !hasDeterministicRule) {
      advisoryMatches.push({
        linkName,
        repo: repoRel,
        direction: link.direction || "sibling",
        note: link.note || "",
        strictAdvisory: Boolean(link.strictAdvisory || cfg.strictAdvisory),
        matchedFiles: matchedChanged.slice(0, 8),
        totalMatched: matchedChanged.length,
      });
    }
  }

  return { configured: true, errors, warnings, advisoryMatches, mirrorDrifts };
}

export function syncLinkedMirrors(repoRoot, { dryRun = false } = {}) {
  const res = evaluateLinkedProjects(repoRoot, { changedFiles: null, runScripts: false });
  const synced = [];
  for (const d of res.mirrorDrifts) {
    if (d.type === "missing-source") continue;
    if (!dryRun) {
      fs.mkdirSync(path.dirname(d.dstAbs), { recursive: true });
      fs.copyFileSync(d.srcAbs, d.dstAbs);
    }
    synced.push({ linkName: d.linkName, source: d.source, target: d.target, repo: d.repo, type: d.type });
  }
  return { synced, errors: res.errors.filter((e) => e.includes("missing-source")), warnings: res.warnings };
}

export function evaluateLinkedProjectsForStop(repoRoot, artifactDir, sessionChangedFiles = null, { isSubagent = false } = {}) {
  const cfg = loadLinkedProjectsConfig(repoRoot);
  if (!cfg || cfg.links.length === 0) {
    return { action: "noop" };
  }
  const changed = Array.isArray(sessionChangedFiles) ? sessionChangedFiles : getChangedFiles(repoRoot);
  if (changed.length === 0) {
    return { action: "noop" };
  }

  const res = evaluateLinkedProjects(repoRoot, { changedFiles: changed, runScripts: true });

  // Hard gate: mirror drift, broken references, or failing checkScript (applies everywhere)
  if (res.errors.length > 0) {
    const syncHint = res.mirrorDrifts.length > 0
      ? "\nRun `node scripts/tpl.mjs links --sync` (or update the linked files manually) and re-verify before finishing."
      : "\nFix cross-project drift or update the linked project before finishing.";
    return {
      action: "continue",
      gate: "cross-project-sync-fail",
      reason: `CROSS-PROJECT SYNC GATE FAILED:\n${res.errors.map((e) => `- ${e}`).join("\n")}${syncHint}`,
    };
  }

  // Advisory watch-only links do NOT block Stop by default (zero noise in subagents & routine work);
  // they fire once per session ONLY in main chats when explicitly opted-in via `"strictAdvisory": true`.
  const optedInAdvisories = isSubagent ? [] : res.advisoryMatches.filter((m) => m.strictAdvisory);
  if (optedInAdvisories.length > 0) {
    const stateDir = artifactDir
      ? path.join(artifactDir, "scratch")
      : path.join(os.tmpdir(), "yokhan-hooks", crypto.createHash("sha256").update(path.resolve(repoRoot).toLowerCase()).digest("hex").slice(0, 12));
    const statePath = path.join(stateDir, "yokhan_linked_projects_ack.json");

    let promptedLinks = new Set();
    if (fs.existsSync(statePath)) {
      try {
        const prev = JSON.parse(fs.readFileSync(statePath, "utf8"));
        if (Array.isArray(prev.promptedLinks)) {
          promptedLinks = new Set(prev.promptedLinks);
        }
      } catch {
        // ignore corrupt state
      }
    }

    const freshAdvisories = optedInAdvisories.filter((m) => !promptedLinks.has(m.linkName));
    if (freshAdvisories.length === 0) {
      return { action: "noop" };
    }

    for (const m of freshAdvisories) promptedLinks.add(m.linkName);
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(
      statePath,
      JSON.stringify({ promptedLinks: [...promptedLinks], promptedAt: new Date().toISOString() }, null, 2) + "\n",
      "utf8"
    );

    const lines = freshAdvisories.map((m) => {
      const filesPreview = m.matchedFiles.join(", ") + (m.totalMatched > m.matchedFiles.length ? ` (+${m.totalMatched - m.matchedFiles.length} more)` : "");
      return `- [${m.linkName}] -> \`${m.repo}\` (${m.direction}): changed [${filesPreview}]${m.note ? ` — ${m.note}` : ""}`;
    });

    return {
      action: "continue",
      gate: "cross-project-sync-advisory",
      reason:
        "CROSS-PROJECT SYNC CHECK (one-time per session): You modified shared assets/design/contract files watched by linked project(s):\n" +
        lines.join("\n") +
        "\nVerify whether references, images, or design-system files in those linked project(s) need to be updated before finishing.",
    };
  }

  return { action: "noop" };
}
