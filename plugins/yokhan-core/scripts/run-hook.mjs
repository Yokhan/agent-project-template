#!/usr/bin/env node
/**
 * Unified v7.0.0 Hook Runner for Antigravity, Claude Code, and Codex CLI.
 * Zero external dependencies, cross-platform Windows/macOS/Linux, no bash required.
 *
 * Usage:
 *   node scripts/run-hook.mjs --runtime antigravity|claude|codex [--mode core|visual|both]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { detectSubagentSession, handleCoreEvent } from "./lib/hook-core.mjs";
import { handleVisualQaEvent } from "./lib/visual-qa-core.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TELEMETRY_MAX_BYTES = 1024 * 1024; // 1 MB ring rotation

function appendHookTelemetry(entry) {
  if (process.env.YOKHAN_NO_TELEMETRY === "1" || process.env.CI) return;
  try {
    const logDir = path.join(os.homedir(), ".yokhan-agent", "logs");
    const logFile = path.join(logDir, "hook-telemetry.jsonl");
    fs.mkdirSync(logDir, { recursive: true });
    if (fs.existsSync(logFile) && fs.statSync(logFile).size > TELEMETRY_MAX_BYTES) {
      const prev = logFile + ".1";
      try { fs.rmSync(prev, { force: true }); } catch {}
      fs.renameSync(logFile, prev);
    }
    fs.appendFileSync(logFile, JSON.stringify(entry) + "\n", "utf8");
  } catch {
    // non-fatal
  }
}

function parseArgs(argv) {
  let runtime = "antigravity";
  let mode = "core";
  let event = "";
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--runtime" && argv[i + 1]) runtime = argv[++i].toLowerCase();
    else if (argv[i] === "--mode" && argv[i + 1]) mode = argv[++i].toLowerCase();
    else if (argv[i] === "--event" && argv[i + 1]) event = argv[++i];
  }
  return { runtime, mode, event };
}

function inferEventName(rawPayload) {
  if (!rawPayload || typeof rawPayload !== "object") return "";
  if (rawPayload.toolResult !== undefined || rawPayload.tool_response !== undefined) return "PostToolUse";
  if (rawPayload.toolCall || rawPayload.tool_name) return "PreToolUse";
  if (rawPayload.terminationReason !== undefined || rawPayload.stop_hook_active !== undefined) return "Stop";
  if (rawPayload.transcriptPath || rawPayload.transcript_path) return "PreInvocation";
  return "";
}

function normalizePayload(rawPayload, runtime, cliEvent = "") {
  if (!rawPayload || typeof rawPayload !== "object") {
    return { hookEventName: cliEvent, rawEventName: cliEvent };
  }
  const explicitRaw = String(rawPayload.hook_event_name || rawPayload.hookEventName || cliEvent || inferEventName(rawPayload) || "");
  if (runtime === "antigravity") {
    return { ...rawPayload, hookEventName: explicitRaw, rawEventName: explicitRaw };
  }
  const rawEventName = explicitRaw;
  const eventMap = {
    SessionStart: "SessionStart",
    PreToolUse: "PreToolUse",
    PostToolUse: "PostToolUse",
    Stop: "Stop",
    PreCompact: "PreInvocation",
    UserPromptSubmit: "PreInvocation",
  };
  const hookEventName = eventMap[rawEventName] || rawEventName;
  const toolName = rawPayload.tool_name || rawPayload.toolCall?.name || "";
  const toolArgs = rawPayload.tool_input || rawPayload.toolCall?.args || {};
  return {
    hookEventName,
    rawEventName,
    cwd: rawPayload.cwd || process.cwd(),
    workspacePaths: rawPayload.workspacePaths || [rawPayload.cwd || process.cwd()],
    transcriptPath: rawPayload.transcript_path || rawPayload.transcriptPath || "",
    artifactDirectoryPath: rawPayload.artifactDirectoryPath || "",
    sessionId: rawPayload.session_id || rawPayload.sessionId || "",
    terminationReason: rawPayload.terminationReason || "NO_TOOL_CALL",
    continuationActive: Boolean(rawPayload.stop_hook_active || rawPayload.continuationActive),
    toolCall: toolName ? { name: toolName, args: toolArgs } : rawPayload.toolCall,
  };
}

function formatResponse(result, eventName, runtime, rawEventName = eventName) {
  const action = result?.action || "noop";

  if (runtime === "antigravity") {
    if (eventName === "PreToolUse") {
      if (action === "deny") return { decision: "deny", reason: result.reason || "Blocked by hook." };
      if (action === "ask") return { decision: "ask", reason: result.reason || "Confirmation required." };
      return { decision: "allow" };
    }
    if (eventName === "SessionStart" || eventName === "PreInvocation") {
      if (action === "inject" && result.message) {
        return { injectSteps: [{ systemMessage: { systemMessage: result.message } }] };
      }
      return {};
    }
    if (eventName === "Stop") {
      if (action === "continue") return { decision: "continue", reason: result.reason || "Check failed." };
      return {};
    }
    return {};
  }

  // Claude Code & Codex CLI JSON protocol (preserve original runtime event name!)
  const outEventName = rawEventName || eventName;
  if (eventName === "PreToolUse") {
    if (action === "deny") {
      return {
        hookSpecificOutput: {
          hookEventName: outEventName,
          permissionDecision: "deny",
          permissionDecisionReason: result.reason || "Blocked by hook.",
        },
      };
    }
    if (action === "ask") {
      return {
        hookSpecificOutput: {
          hookEventName: outEventName,
          permissionDecision: "ask",
          permissionDecisionReason: result.reason || "Confirmation required.",
        },
      };
    }
    return {};
  }

  if (eventName === "SessionStart" || eventName === "PreInvocation") {
    if (action === "inject" && result.message) {
      return {
        hookSpecificOutput: {
          hookEventName: outEventName,
          additionalContext: result.message,
        },
      };
    }
    return {};
  }

  if (eventName === "Stop") {
    if (action === "continue") {
      return { decision: "block", reason: result.reason || "Check failed." };
    }
    return {};
  }

  return {};
}

export function executeHook(rawPayload, { runtime = "antigravity", mode = "core", event = "", verdictCli, recordTelemetry = false } = {}) {
  const t0 = performance.now();
  const payload = normalizePayload(rawPayload, runtime, event);
  const eventName = String(payload.hookEventName || "");
  const rawEventName = String(payload.rawEventName || eventName);
  const defaultVerdictCli = verdictCli || `node "${path.join(__dirname, "asset-qa-verdict.mjs")}"`;

  let res = { action: "noop" };
  if (mode === "core" || mode === "both") {
    res = handleCoreEvent(payload);
    if (res.action === "deny" || res.action === "ask" || res.action === "continue") {
      if (recordTelemetry) {
        appendHookTelemetry({
          ts: new Date().toISOString(),
          event: eventName,
          mode,
          action: res.action,
          gate: res.gate || "",
          ms: Math.round(performance.now() - t0),
          subagent: detectSubagentSession(payload, String(payload.artifactDirectoryPath || "")),
        });
      }
      return formatResponse(res, eventName, runtime, rawEventName);
    }
  }
  if (mode === "visual" || mode === "both") {
    const vRes = handleVisualQaEvent(payload, { verdictCli: defaultVerdictCli });
    if (vRes.action === "inject" && res.action === "inject") {
      res = { action: "inject", gate: `${res.gate || "core"}+${vRes.gate || "visual"}`, message: `${res.message}\n\n${vRes.message}` };
    } else if (vRes.action !== "noop" && vRes.action !== "allow") {
      res = vRes;
    }
  }

  if (recordTelemetry && res.action !== "noop" && res.action !== "allow") {
    appendHookTelemetry({
      ts: new Date().toISOString(),
      event: eventName,
      mode,
      action: res.action,
      gate: res.gate || "",
      ms: Math.round(performance.now() - t0),
      subagent: detectSubagentSession(payload, String(payload.artifactDirectoryPath || "")),
    });
  }

  return formatResponse(res, eventName, runtime, rawEventName);
}

function readStdin() {
  return new Promise((resolve) => {
    let buf = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => { buf += chunk; });
    process.stdin.on("end", () => resolve(buf));
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const raw = await readStdin();
  let parsed = {};
  const cleaned = raw.replace(/^\uFEFF/, "").trim();
  if (cleaned) {
    try { parsed = JSON.parse(cleaned); } catch { parsed = {}; }
  }
  const out = executeHook(parsed, { ...opts, recordTelemetry: true });
  process.stdout.write(JSON.stringify(out) + "\n");
}

const isCli = Boolean(process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename));
if (isCli) {
  main().catch(() => {
    process.stdout.write("{}\n");
  });
}
