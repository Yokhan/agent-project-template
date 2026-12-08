#!/usr/bin/env node
/**
 * Deterministic Design-System & Interactive Canvas Health Check (v7.5.0).
 * Catches recurring DS/Storybook defects mechanically in <1s:
 *   1. Circle / pill aspect-ratio risks (border-radius: 50% / 9999px without aspect-ratio or equal width/height + flex-shrink: 0).
 *   2. Storybook / Vite watcher reload-loop risk (auto-sync/review plugin without watch.ignored).
 *   3. Raw hardcoded hex colors in component CSS outside tokens.css.
 *   4. Missing .agents/visual-qa.json viewport focus declaration in UI repos.
 *
 * Usage: node scripts/tpl.mjs ds-check [--root <dir>] [--strict]
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const rootIdx = args.indexOf("--root");
const ROOT = path.resolve(rootIdx >= 0 && args[rootIdx + 1] ? args[rootIdx + 1] : process.cwd());
const strict = args.includes("--strict");

const SKIP_DIRS = new Set([".git", "node_modules", "dist", "build", "storybook-static", ".next", ".turbo", "coverage", "target", ".worktrees", ".session-cache", ".tmp", "tmp", ".cache", "vendor"]);
const CSS_EXTS = new Set([".css", ".scss"]);
const CIRCLE_NAME_RE = /(?:circle|avatar|dot|badge-num|num-circle|icon-btn|icon-button|round-btn|step-num|stepper-dot)/i;
const RAW_HEX_RE = /#[0-9a-fA-F]{3,8}\b/g;

const warnings = [];
const errors = [];
let cssFilesChecked = 0;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    if (ent.name.startsWith(".") && ent.name !== ".storybook") continue;
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(abs, out);
    else out.push(abs);
  }
  return out;
}

const allFiles = walk(ROOT);
const cssFiles = allFiles.filter((f) => CSS_EXTS.has(path.extname(f).toLowerCase()));
const hasTokensFile = cssFiles.some((f) => /(?:^|[\\/])(?:gv-)?tokens\.css$/i.test(f));

// 1. CSS static checks: circle aspect-ratio guard & off-DS raw hex check
for (const abs of cssFiles) {
  cssFilesChecked++;
  const rel = path.relative(ROOT, abs).replace(/\\/g, "/");
  const isTokenFile = /(?:^|\/)(?:gv-)?tokens\.css$/i.test(rel) || /(?:^|\/)variables\.css$/i.test(rel);
  const raw = fs.readFileSync(abs, "utf8");
  const stripped = raw.replace(/\/\*[\s\S]*?\*\//g, "");

  // Parse simple top-level/nested rule blocks for circle aspect-ratio hygiene
  const ruleRe = /([^{};]+)\{([^{}]+)\}/g;
  let m;
  while ((m = ruleRe.exec(stripped)) !== null) {
    const sel = m[1].trim();
    const body = m[2];
    const isRound = /border-radius\s*:\s*(?:50%|9999px)/i.test(body);
    if (isRound && CIRCLE_NAME_RE.test(sel)) {
      const hasAspect = /aspect-ratio\s*:\s*1\b/i.test(body);
      const wM = body.match(/(?:^|;|\s)width\s*:\s*([^;]+)/i);
      const hM = body.match(/(?:^|;|\s)height\s*:\s*([^;]+)/i);
      const hasEqualWH = Boolean(wM && hM && wM[1].trim() === hM[1].trim());
      const hasNoShrink = /flex-shrink\s*:\s*0\b/i.test(body);
      if (!hasAspect && !hasEqualWH) {
        warnings.push(`Circle proportion risk [${rel}] (${sel.slice(0, 60)}): border-radius 50%/9999px without aspect-ratio: 1 or equal width/height.`);
      } else if (!hasNoShrink) {
        warnings.push(`Circle flex-shrink risk [${rel}] (${sel.slice(0, 60)}): add flex-shrink: 0 so flex containers cannot squash circle into an oval.`);
      }
    }
  }

  // Raw hex colors outside tokens.css (when project has a tokens file)
  if (hasTokensFile && !isTokenFile && !rel.startsWith(".storybook/")) {
    const withoutVars = stripped.replace(/var\([^)]*\)/g, "");
    const hexes = withoutVars.match(RAW_HEX_RE) || [];
    if (hexes.length > 0) {
      const unique = [...new Set(hexes)].slice(0, 5).join(", ");
      warnings.push(`Off-DS raw hex color(s) in [${rel}]: ${unique}${hexes.length > 5 ? ` (+${hexes.length - 5} more)` : ""} — prefer design tokens.`);
    }
  }
}

// 2. Storybook / Vite watcher reload-loop check
const sbMainCandidates = [".storybook/main.ts", ".storybook/main.js", ".storybook/main.mjs"].map((r) => path.join(ROOT, r));
const sbMain = sbMainCandidates.find((p) => fs.existsSync(p));
if (sbMain) {
  const txt = fs.readFileSync(sbMain, "utf8");
  const hasAddonServer = /workbench-addon|review-addon|user-flow|auto-?sync/i.test(txt);
  const hasWatchIgnored = /watch[\s\S]{0,160}ignored/i.test(txt);
  if (hasAddonServer && !hasWatchIgnored) {
    warnings.push(`Storybook reload-loop risk [${path.relative(ROOT, sbMain).replace(/\\/g, "/")}]: custom sync/review addon detected without vite server.watch.ignored.`);
  }
}

// 3. Visual QA viewport focus declaration check for UI/DS repos
const isUiRepo = Boolean(sbMain || hasTokensFile || cssFilesChecked >= 3);
const vqPath = path.join(ROOT, ".agents", "visual-qa.json");
if (isUiRepo) {
  if (!fs.existsSync(vqPath)) {
    warnings.push("Missing .agents/visual-qa.json with explicit \"viewports\" ([\"desktop\"] | [\"mobile\"] | [\"desktop\", \"mobile\"]).");
  } else {
    try {
      const cfg = JSON.parse(fs.readFileSync(vqPath, "utf8"));
      if (!Array.isArray(cfg.viewports) || cfg.viewports.length === 0) {
        warnings.push(".agents/visual-qa.json is missing \"viewports\" — set project focus to avoid unnecessary dual-viewport browser runs.");
      }
    } catch (e) {
      errors.push(`Invalid JSON in .agents/visual-qa.json: ${e.message}`);
    }
  }
}

console.log(`=== Design-System & Canvas Health Check (${path.basename(ROOT)}) ===`);
console.log(`CSS files scanned: ${cssFilesChecked} | tokens.css: ${hasTokensFile} | Storybook: ${Boolean(sbMain)} | Warnings: ${warnings.length} | Errors: ${errors.length}`);
for (const w of warnings.slice(0, 25)) console.log(`  WARN: ${w}`);
if (warnings.length > 25) console.log(`  ...(+${warnings.length - 25} more warnings)`);
for (const e of errors) console.log(`  ERROR: ${e}`);

if (errors.length > 0 || (strict && warnings.length > 0)) {
  process.exit(1);
}
console.log("PASS: DS health check completed.");
