import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { resolveRepoRoot, getSessionChangedFiles } from "./hook-core.mjs";
import { CORE_MIN_PROMPT_LENGTH, loadSkillOverride } from "./skill-overrides.mjs";

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const IGNORED_PREVIEW_RE = /(?:^|[_-])(?:preview|sheet|board|compare|comparison|proof|grid|contact|before|after|composite|diff|mockup|collage|screenshot|screen|step\d*|crop|render|turntable|debug|tmp|test|check|frame|clay|overlay|wireframe|diag|audit)(?:[_.-]|$)/i;
const UI_EXTS = new Set([".css", ".scss", ".tsx", ".jsx", ".vue", ".svelte", ".html"]);

const DEFAULT_AXES = [
  "User Keep-List & Constraints Match: preserves every frozen input (pose/camera, architecture, chosen assets, palette, no unrequested mutations).",
  "Proportions & Real Code Geometry: matches reference proportions and real production dimensions (not a guessed mockup).",
  "Directional Lighting & Surface Quality: clear 3D form lighting (no flat +Z cardboard washout, noisy brick grain, or glossy CGI soap blur).",
  "Anatomy & Artifacts: no extra/fused limbs, broken text, wrong facing direction, or visual glitches.",
  "Background & Edges: clean edges, zero color-bleed/white/purple cutout halos, zero unwanted shadows.",
  "Live-Use Fit: reads clearly at the project's target viewport(s) without clipping or visual clutter.",
];

function hasCustomWorkspaceVisualQaHook(repoRoot) {
  const hp = path.join(repoRoot, ".agents", "hooks.json");
  if (!fs.existsSync(hp)) return false;
  try {
    const raw = fs.readFileSync(hp, "utf8");
    return /enforce-asset-critical-qa|asset-critical-qa/i.test(raw);
  } catch {
    return false;
  }
}

export function normPath(p) {
  if (!p || typeof p !== "string") return "";
  const resolved = path.resolve(p.trim().replace(/^["']|["']$/g, ""));
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

export function loadVisualConfig(repoRoot) {
  const cfgPath = path.join(repoRoot, ".agents", "visual-qa.json");
  if (!fs.existsSync(cfgPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  } catch {
    return null;
  }
}

export function loadArtStyleContract(repoRoot) {
  const p = path.join(repoRoot, ".agents", "art-style-contract.json");
  if (!fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}

export function getQaStatePath(artifactDir) {
  return path.join(artifactDir, "scratch", "yokhan_visual_qa_state.json");
}

export function loadQaState(artifactDir) {
  const p = getQaStatePath(artifactDir);
  if (!fs.existsSync(p)) {
    return { version: 1, lastDispatchAt: 0, baselineFiles: {}, tracked: {}, inspected: {}, prompted: {}, verdicts: {} };
  }
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return { version: 1, lastDispatchAt: 0, baselineFiles: {}, tracked: {}, inspected: {}, prompted: {}, verdicts: {} };
  }
}

export function saveQaState(artifactDir, state) {
  const p = getQaStatePath(artifactDir);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(state, null, 2) + "\n", "utf8");
}

function listTopLevelImages(artifactDir) {
  const out = {};
  if (!artifactDir || !fs.existsSync(artifactDir)) return out;
  const skipSubdirs = new Set(["scratch", ".system_generated", "browser_sandbox", ".user_uploaded", "browser_evidence", "tmp", "renders"]);
  function walk(dir, depth) {
    if (depth > 1) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (!skipSubdirs.has(ent.name) && !ent.name.startsWith(".")) walk(full, depth + 1);
        continue;
      }
      if (!ent.isFile()) continue;
      if (!IMAGE_EXTS.has(path.extname(ent.name).toLowerCase())) continue;
      if (IGNORED_PREVIEW_RE.test(ent.name)) continue;
      try {
        const st = fs.statSync(full);
        out[normPath(full)] = { path: full, name: ent.name, mtimeMs: st.mtimeMs, size: st.size };
      } catch {
        // ignore
      }
    }
  }
  walk(artifactDir, 0);
  return out;
}

const IMAGE_GEN_WINDOW_MS = 5 * 60 * 1000;

function syncNewImages(artifactDir, state) {
  if (!state.lastDispatchAt) return [];
  const current = listTopLevelImages(artifactDir);
  const found = [];
  for (const [k, info] of Object.entries(current)) {
    const base = state.baselineFiles[k];
    const isNew = !base;
    const isUpdated = base && info.mtimeMs > Number(base.mtimeMs || 0) + 250;
    const isAfter = info.mtimeMs >= state.lastDispatchAt - 2000;
    const withinWindow = info.mtimeMs <= state.lastDispatchAt + IMAGE_GEN_WINDOW_MS;
    if ((isNew || isUpdated) && isAfter && withinWindow) {
      if (!state.tracked[k] || isUpdated) {
        state.tracked[k] = { path: info.path, name: info.name, mtimeMs: info.mtimeMs };
        if (isUpdated) {
          delete state.inspected[k];
          delete state.verdicts[k];
          delete state.prompted[k];
        }
        found.push(state.tracked[k]);
      }
    }
  }
  return found;
}

function assetGroupKey(filename) {
  return path
    .basename(filename, path.extname(filename))
    .toLowerCase()
    .replace(/_\d{10,}$/i, "")
    .replace(/_v\d+$/i, "");
}

function getUnresolved(state) {
  const items = Object.entries(state.tracked || {}).map(([key, info]) => ({
    key,
    ...info,
    group: assetGroupKey(info.name || ""),
    inspected: Boolean(state.inspected?.[key]),
    verdict: state.verdicts?.[key] || null,
  }));
  const resolvedGroups = new Set(
    items
      .filter((i) => i.verdict?.verdict === "PASS" || i.verdict?.verdict === "ESCALATE_USER")
      .map((i) => i.group)
  );
  const unaudited = items.filter((i) => !i.verdict && !resolvedGroups.has(i.group));
  return { items, unaudited };
}

function isImageGenCall(toolName, args) {
  const n = String(toolName || "").toLowerCase();
  if (n === "generate_image") return true;
  if (n === "invoke_subagent") {
    return String(args?.TypeName || args?.typeName || "").toLowerCase() === "image-generator";
  }
  return false;
}

function collectPositiveStrings(node, parentKey = "", out = []) {
  if (/negative|banned|ban_list/i.test(parentKey)) return out;
  if (typeof node === "string") out.push({ key: parentKey, text: node });
  else if (Array.isArray(node)) for (const x of node) collectPositiveStrings(x, parentKey, out);
  else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) collectPositiveStrings(v, k, out);
  }
  return out;
}

export function validateStyleContractPrompt(promptText, contract, repoRoot) {
  const errors = [];
  const raw = String(promptText || "").trim();
  if (!raw) return { allow: false, errors: ["Empty prompt for image-generator."] };

  // Check banned phrases/trademarks across plain text or JSON
  let parsed = null;
  if (raw.startsWith("{") && raw.endsWith("}")) {
    try { parsed = JSON.parse(raw); } catch (e) { errors.push(`Invalid JSON prompt: ${e.message}`); }
  } else {
    const m = raw.match(/```json\s*([\s\S]*?)```/i);
    if (m) {
      try { parsed = JSON.parse(m[1].trim()); } catch (e) { errors.push(`Invalid fenced JSON prompt: ${e.message}`); }
    }
  }

  if (contract.requireJson && !parsed) {
    errors.push(`Prompt must be valid JSON matching schema "${contract.schema || "project.art_prompt.v1"}".`);
  }

  if (parsed) {
    if (contract.schema && parsed.schema !== contract.schema) {
      errors.push(`Expected schema "${contract.schema}", got "${parsed.schema || ""}".`);
    }
    if (Array.isArray(contract.allowedStyleIds) && contract.allowedStyleIds.length > 0) {
      const styleId = parsed.art_style_lock?.style_id;
      if (!contract.allowedStyleIds.includes(styleId)) {
        errors.push(`Invalid art_style_lock.style_id="${styleId || ""}". Allowed: ${contract.allowedStyleIds.join(", ")}.`);
      }
    }
    const refs = parsed.art_style_lock?.style_anchor_references;
    if (contract.requireExistingAnchors && Array.isArray(refs)) {
      for (const ref of refs) {
        const abs = path.isAbsolute(ref) ? ref : path.join(repoRoot, ref);
        if (!fs.existsSync(abs)) errors.push(`Style anchor reference missing on disk: ${ref}`);
      }
    }
  }

  const banned = Array.isArray(contract.bannedPositivePhrases) ? contract.bannedPositivePhrases : [];
  const positiveEntries = parsed ? collectPositiveStrings(parsed) : [{ key: "prompt", text: raw }];
  for (const { key, text } of positiveEntries) {
    const lower = text.toLowerCase();
    for (const phrase of banned) {
      const pLower = String(phrase).toLowerCase();
      if (!pLower || !lower.includes(pLower)) continue;
      const escaped = pLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const negRe = new RegExp(`(?:no|zero|without|never|avoid)\\s+(?:\\w+\\s+){0,3}${escaped}`, "i");
      if (!negRe.test(lower)) {
        errors.push(`Banned style/trademark phrase "${phrase}" found in positive field "${key}".`);
      }
    }
  }

  return { allow: errors.length === 0, errors };
}

export function validateImagePromptQuality(promptText, args = {}, repoRoot = "") {
  const raw = String(promptText || "").trim();
  if (!raw) return { allow: false, reason: "Empty prompt for image generation." };
  // Valid JSON prompts are governed by project schemas / prompt compilers -> allow
  if ((raw.startsWith("{") && raw.endsWith("}")) || /```json\s*\{[\s\S]*?\}\s*```/i.test(raw)) {
    return { allow: true };
  }
  const hasRefs = Array.isArray(args.ImagePaths) ? args.ImagePaths.length > 0
    : Array.isArray(args.imagePaths) ? args.imagePaths.length > 0
    : Boolean(args.referenceImage || args.ReferenceImage);

  const override = repoRoot ? loadSkillOverride(repoRoot, "image-prompt-craft") : null;
  const minLen = Math.max(
    CORE_MIN_PROMPT_LENGTH,
    Number(override?.promptOverrides?.minLength || CORE_MIN_PROMPT_LENGTH)
  );

  // 1. Block lazy one-line auto-prompts (<minLen chars without structured detail)
  if (raw.length < minLen) {
    const refHint = Array.isArray(override?.preferredRefs) && override.preferredRefs.length > 0
      ? `\nProject preferred style refs: ${override.preferredRefs.slice(0, 3).join(", ")}`
      : "";
    return {
      allow: false,
      reason:
        `IMAGE PROMPT GUARD BLOCKED: Prompt is too short/vague (${raw.length} chars; floor=${minLen}) — weak auto-prompting produces generic AI slop.\n` +
        "Load `image-prompt-craft` skill and provide either:\n" +
        "  (A) Reference-First: attach style/prop refs in `ImagePaths` (assigning each image's role) + describe literally what enters the frame by planes; OR\n" +
        "  (B) Zero-Ref Blueprint: Subject + Living Action + Background/Midground/Foreground planes + Directional Lighting + Medium/Textures." +
        refHint,
    };
  }

  // 2. Block known Gemini prompt trap: writing "wedge" or "triangle" for dark UI safe-zone gradient
  if (/(?:safe[- ]?zone|title[- ]?zone|bottom|lower[- ]?center)[^\n.]{0,60}\b(?:wedge|triangle)\b|\b(?:wedge|triangle)\b[^\n.]{0,60}(?:safe[- ]?zone|title[- ]?zone|shadow|falloff|dark)/i.test(raw)) {
    return {
      allow: false,
      reason:
        "IMAGE PROMPT GUARD BLOCKED: Prompt uses 'wedge'/'triangle' for a UI safe zone — Gemini literally draws a hard black geometric triangle. " +
        "Replace with 'soft natural shadow falloff across the lower-center zone'.",
    };
  }

  // 3. Block pure buzzword soup without real lighting/composition/material direction when no refs are attached
  const buzzwordHits = (raw.match(/\b(?:masterpiece|best quality|ultra[- ]?detailed|8k|4k|hyper[- ]?realistic|epic vibe|trending on artstation)\b/gi) || []).length;
  const hasConcreteCue = /\b(?:light|lighting|rim|shadow|camera|shot|angle|foreground|midground|background|plane|matte|satin|aluminum|ceramic|watercolor|vector|35mm|85mm|macro|keep|change)\b/i.test(raw);
  if (!hasRefs && buzzwordHits >= 2 && !hasConcreteCue) {
    return {
      allow: false,
      reason:
        "IMAGE PROMPT GUARD BLOCKED: Prompt relies on generic buzzwords without concrete lighting, framing, or plane-by-plane scene description. " +
        "Load `image-prompt-craft` and describe physical objects, planes, directional light, and medium literally.",
    };
  }

  // 4. Enforce project-evolved banned patterns from .agents/skill-overrides/image-prompt-craft.json
  const projectBans = Array.isArray(override?.bannedPatterns) ? override.bannedPatterns : [];
  for (const ban of projectBans) {
    if (!ban?.pattern) continue;
    let re;
    try { re = new RegExp(ban.pattern, "i"); } catch { continue; }
    const m = raw.match(re);
    if (!m) continue;
    const prefix = raw.slice(Math.max(0, m.index - 24), m.index);
    if (/\b(?:no|zero|without|never|avoid)\s+(?:\w+\s+){0,2}$/i.test(prefix)) continue;
    return {
      allow: false,
      reason:
        `IMAGE PROMPT PROJECT OVERLAY BLOCKED: Prompt matched project-banned pattern /${ban.pattern}/` +
        (ban.reason ? ` (${ban.reason})` : "") +
        ". Adapt prompt to obey `.agents/skill-overrides/image-prompt-craft.json`.",
    };
  }

  return { allow: true };
}

export function handleVisualQaEvent(payload, options = {}) {
  const eventName = String(payload?.hookEventName || "");
  const repoRoot = resolveRepoRoot(payload);
  const artifactDir = String(payload?.artifactDirectoryPath || "");
  const verdictCmd = options.verdictCli || "node scripts/asset-qa-verdict.mjs";

  // Yield cleanly if the workspace already runs its own project-specific asset-critical-qa hook (prevents dual verdict hoops)
  if (hasCustomWorkspaceVisualQaHook(repoRoot)) {
    return { action: eventName === "PreToolUse" ? "allow" : "noop" };
  }

  // 1. Style-DNA PreToolUse guard (only when contract file exists!)
  if (eventName === "PreToolUse") {
    const tc = payload?.toolCall || {};
    const name = String(tc.name || "");
    const args = tc.args || {};

    if (isImageGenCall(name, args)) {
      const promptStr = args.Prompt || args.prompt || "";
      const contract = loadArtStyleContract(repoRoot);
      if (contract) {
        const check = validateStyleContractPrompt(promptStr, contract, repoRoot);
        if (!check.allow) {
          return {
            action: "deny",
            gate: "style-dna-guard",
            reason: `STYLE-DNA GUARD BLOCKED IMAGE GENERATION:\n${check.errors.map((e) => `- ${e}`).join("\n")}\nFix the prompt to match .agents/art-style-contract.json.`,
          };
        }
      } else {
        const quality = validateImagePromptQuality(promptStr, args, repoRoot);
        if (!quality.allow) {
          return {
            action: "deny",
            gate: "image-prompt-guard",
            reason: quality.reason,
          };
        }
      }
      if (artifactDir) {
        const state = loadQaState(artifactDir);
        const existing = listTopLevelImages(artifactDir);
        for (const [k, v] of Object.entries(existing)) {
          if (!state.baselineFiles[k] && !state.tracked[k]) {
            state.baselineFiles[k] = { mtimeMs: v.mtimeMs, size: v.size };
          }
        }
        state.lastDispatchAt = Date.now();
        saveQaState(artifactDir, state);
      }
      return { action: "allow" };
    }

    // Fast exit if no images were generated in this session!
    if (!artifactDir || !fs.existsSync(getQaStatePath(artifactDir))) {
      return { action: "allow" };
    }

    const lower = name.toLowerCase();
    if (["run_command", "write_file", "edit_file"].includes(lower)) {
      const cmd = String(args.CommandLine || args.commandLine || "");
      if (lower === "run_command" && /(?:asset-qa-verdict\.mjs|tpl\.mjs\s+asset-verdict)/i.test(cmd)) {
        return { action: "allow" };
      }
      const state = loadQaState(artifactDir);
      syncNewImages(artifactDir, state);
      saveQaState(artifactDir, state);
      const { items, unaudited } = getUnresolved(state);
      if (items.length === 0) return { action: "allow" };

      const cfg = loadVisualConfig(repoRoot);
      let assetsPattern = /src[\\/]assets[\\/]/i;
      if (cfg?.assetsDirPattern) {
        try { assetsPattern = new RegExp(cfg.assetsDirPattern, "i"); } catch { /* fallback to default */ }
      }
      const hay = `${cmd}\n${args.Path || args.path || args.file_path || args.filePath || ""}\n${args.Content || args.Replacement || ""}`;
      const hayNorm = process.platform === "win32" ? hay.toLowerCase() : hay;

      for (const it of items) {
        if (it.verdict?.verdict === "PASS") continue;
        const fnameNorm = process.platform === "win32" ? it.name.toLowerCase() : it.name;
        if (!hayNorm.includes(fnameNorm) && !hayNorm.includes(it.key)) continue;
        if (it.verdict?.verdict === "ESCALATE_USER") {
          return {
            action: "deny",
            reason: `VISUAL QA GATE BLOCKED: "${it.name}" was marked ESCALATE_USER (not approved for shipping). Ask the user or generate a passing asset first.`,
          };
        }
        if (!it.inspected) {
          return {
            action: "deny",
            reason: `VISUAL QA GATE BLOCKED: "${it.name}" has not been visually inspected with read_file yet. Call read_file("${it.path}") and record PASS/FAIL via: ${verdictCmd} --state "${getQaStatePath(artifactDir)}" --file "${it.path}" --verdict PASS|FAIL --defects "..."`,
          };
        }
        if (it.verdict?.verdict === "FAIL") {
          return {
            action: "deny",
            reason: `VISUAL QA GATE BLOCKED: "${it.name}" FAILED QA (${it.verdict.defects || "defects recorded"}). Regenerate with fixes instead of shipping it.`,
          };
        }
        return {
          action: "deny",
          reason: `VISUAL QA GATE BLOCKED: "${it.name}" was read, but no PASS/FAIL verdict was recorded yet via ${verdictCmd}.`,
        };
      }

      if (assetsPattern.test(hay) && unaudited.length > 0) {
        return {
          action: "deny",
          reason: `VISUAL QA GATE BLOCKED: Unaudited generated image(s) pending (${unaudited.map((u) => u.name).join(", ")}). Inspect with read_file and record verdict before modifying project assets.`,
        };
      }
    }
    return { action: "allow" };
  }

  // 2. PostToolUse: fast exit unless image-generator ran in this session
  if (eventName === "PostToolUse") {
    if (!artifactDir || !fs.existsSync(getQaStatePath(artifactDir))) return { action: "noop" };
    const tc = payload?.toolCall || {};
    const lower = String(tc.name || "").toLowerCase();
    const args = tc.args || {};
    if (lower === "read_file") {
      const target = normPath(args.Path || args.path || args.file_path || args.filePath || "");
      if (target) {
        const state = loadQaState(artifactDir);
        syncNewImages(artifactDir, state);
        state.inspected[target] = { at: Date.now() };
        saveQaState(artifactDir, state);
      }
    } else if (isImageGenCall(lower, args)) {
      const state = loadQaState(artifactDir);
      syncNewImages(artifactDir, state);
      saveQaState(artifactDir, state);
    }
    return { action: "noop" };
  }

  // 3. PreInvocation: instant exit unless an image-generator session is active
  if (eventName === "PreInvocation") {
    if (!artifactDir || !fs.existsSync(getQaStatePath(artifactDir))) return { action: "noop" };
    const state = loadQaState(artifactDir);
    syncNewImages(artifactDir, state);
    const { unaudited } = getUnresolved(state);
    const unprompted = unaudited.filter((u) => !state.prompted[u.key]);
    if (unprompted.length === 0) return { action: "noop" };

    for (const u of unprompted) state.prompted[u.key] = Date.now();
    saveQaState(artifactDir, state);

    const sample = unprompted[0].path;
    const listPreview = unprompted.slice(0, 6).map((u) => `\`${u.name}\``).join(", ") + (unprompted.length > 6 ? ` (+${unprompted.length - 6} more)` : "");
    const msg = [
      `VISUAL QA GATE: Inspect ${listPreview} via \`read_file\` against Keep-List & reference (proportions, lighting, edges/halos, live-UI fit).`,
      "After any user rejection (or for hero art), verify with a fresh read-only `visual-critic` (`research`, `flash`).",
      `Before shipping into project assets, record PASS/FAIL: ${verdictCmd} --state "${getQaStatePath(artifactDir)}" --file "${sample}" --verdict PASS|FAIL|ESCALATE_USER --defects "<none or defects>"`,
    ].join("\n");
    return { action: "inject", gate: "visual-qa-preinv", message: msg };
  }

  // 4. Stop: block ONLY if generated images were never opened via read_file (inspected drafts being discussed with user pass; shipping to assets is strictly gated by PreToolUse)
  if (eventName === "Stop") {
    const reason = String(payload?.terminationReason || "");
    if ((reason && reason !== "NO_TOOL_CALL") || Boolean(payload?.continuationActive)) {
      return { action: "noop" };
    }

    if (artifactDir && fs.existsSync(getQaStatePath(artifactDir))) {
      const state = loadQaState(artifactDir);
      syncNewImages(artifactDir, state);
      saveQaState(artifactDir, state);
      const { unaudited } = getUnresolved(state);
      const uninspected = unaudited.filter((u) => !u.inspected);
      if (uninspected.length > 0) {
        return {
          action: "continue",
          gate: "visual-qa-stop",
          reason:
            `VISUAL QA GATE: Generated image(s) (${uninspected.map((u) => u.name).join(", ")}) have not been inspected with read_file yet. ` +
            `Open with read_file (and record PASS/FAIL via ${verdictCmd} before shipping into project assets).`,
        };
      }
    }

    // Optional fast project DS check on Stop ONLY if UI files changed in this session
    const cfg = loadVisualConfig(repoRoot);
    if (cfg?.dsCheckScript) {
      const modified = getSessionChangedFiles(repoRoot, artifactDir);
      const uiChanged = modified.some((f) => UI_EXTS.has(path.extname(f).toLowerCase()));
      if (uiChanged) {
        const scriptPath = path.resolve(repoRoot, cfg.dsCheckScript);
        if (fs.existsSync(scriptPath)) {
          try {
            execFileSync(process.execPath, [scriptPath], {
              cwd: repoRoot,
              encoding: "utf8",
              timeout: 5000,
              stdio: ["ignore", "pipe", "pipe"],
            });
          } catch (err) {
            const detail = String(err.stderr || err.stdout || err.message || "").slice(0, 600);
            return {
              action: "continue",
              reason: `DESIGN-SYSTEM GATE FAILED (${cfg.dsCheckScript}):\n${detail}\nFix DS/token violations before finishing.`,
            };
          }
        }
      }
    }

    return { action: "noop" };
  }

  return { action: "noop" };
}
