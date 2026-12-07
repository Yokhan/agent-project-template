import fs from "node:fs";
import path from "node:path";

const TEXT_EXTS = new Set([
  ".md", ".txt", ".json", ".jsonc", ".toml", ".yaml", ".yml",
  ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".css", ".scss", ".html",
  ".vue", ".svelte", ".svg", ".xml", ".sh", ".ps1",
  ".py", ".rs", ".kt", ".kts", ".java", ".cs", ".cpp", ".h", ".wgsl", ".glsl", ".gd",
  ".ini", ".cfg", ".env.example", ".editorconfig", ".gitattributes", ".gitignore",
]);

const SKIP_DIRS = new Set([".git", "node_modules", ".session-cache", "dist", "build", "coverage", "target", ".worktrees"]);

// Replacement char (U+FFFD), UTF-8-as-Latin1, Windows CP1251-decoded UTF-8 (2+ pairs to avoid false positives like "Рёбра" / "СССР…"),
// and Windows PowerShell 5.1 CP866-decoded UTF-8 (box-drawing U+2550..U+256F adjacent to Cyrillic).
const CP1251_MOJI_PAIR = "[\\u0420\\u0421][\\u00B0\\u00B1\\u00B5\\u00B7\\u00BB\\u0402-\\u040F\\u0451-\\u045F\\u0490\\u0491\\u2018-\\u2026\\u2030\\u2039\\u203A\\u2116\\u2122]";
const MOJIBAKE_RE = new RegExp(
  `\\uFFFD|\\u00D0[\\u0090-\\u00BF]|\\u00D1[\\u0080-\\u008F]|(?:${CP1251_MOJI_PAIR}){2}|[\\u2550-\\u256F][\\u0400-\\u04FF]|[\\u0400-\\u04FF][\\u2550-\\u256F]`
);

export function hasMojibake(text) {
  if (!text || typeof text !== "string") return false;
  return MOJIBAKE_RE.test(text);
}

export function isTextFile(filePath) {
  const base = path.basename(filePath);
  if (TEXT_EXTS.has(base)) return true;
  const ext = path.extname(filePath).toLowerCase();
  return TEXT_EXTS.has(ext);
}

export function checkFileTextPolicy(filePath) {
  const errors = [];
  if (!fs.existsSync(filePath)) return errors;
  const buf = fs.readFileSync(filePath);
  if (buf.length === 0) return errors;

  // 1. UTF-8 BOM check
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    errors.push({ code: "bom", message: "UTF-8 BOM is forbidden" });
  }

  // 2. Valid UTF-8 check
  let text = "";
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    errors.push({ code: "invalid-utf8", message: "File is not valid UTF-8" });
    return errors;
  }

  // 3. Replacement char / mojibake check (skip validator & test harness files)
  const normBase = path.basename(filePath).toLowerCase();
  if (normBase !== "text-policy.mjs" && normBase !== "test-template.mjs" && hasMojibake(text)) {
    errors.push({ code: "mojibake", message: "Contains U+FFFD replacement char or mojibake" });
  }

  // 4. Mixed CRLF / LF check
  const hasCrlf = text.includes("\r\n");
  const stripped = text.replace(/\r\n/g, "");
  const hasLfOnly = stripped.includes("\n");
  if (hasCrlf && hasLfOnly) {
    errors.push({ code: "line-endings", message: "Mixed CRLF and LF line endings are forbidden" });
  }

  return errors;
}

export function walkTextFiles(rootDir, out = []) {
  if (!fs.existsSync(rootDir)) return out;
  for (const ent of fs.readdirSync(rootDir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const full = path.join(rootDir, ent.name);
    if (ent.isDirectory()) {
      walkTextFiles(full, out);
    } else if (ent.isFile() && isTextFile(full)) {
      out.push(full);
    }
  }
  return out;
}

export function checkFilesTextPolicy(files, rootDir) {
  const failures = [];
  for (const f of files) {
    const abs = path.isAbsolute(f) ? f : path.join(rootDir, f);
    if (!isTextFile(abs) || !fs.existsSync(abs)) continue;
    const errs = checkFileTextPolicy(abs);
    if (errs.length > 0) {
      failures.push({
        file: path.relative(rootDir, abs).replace(/\\/g, "/"),
        errors: errs,
      });
    }
  }
  return failures;
}
