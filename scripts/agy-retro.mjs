#!/usr/bin/env node
/**
 * Antigravity Weekly Retrospective & Template Health Dashboard (v7.4.0, privacy-safe:
 * outputs only aggregate counts and categories, never raw prompts or private client content).
 * Splits main user chats vs subagents and tracks hook signal-to-noise metrics.
 *
 * Usage: node scripts/agy-retro.mjs [--days 7] [--json]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { distillLessons } from "./lib/skill-overrides.mjs";

const args = process.argv.slice(2);
const daysIdx = args.indexOf("--days");
const days = daysIdx >= 0 ? Number(args[daysIdx + 1] || 7) : 7;
const asJson = args.includes("--json");

const brainDir = path.join(os.homedir(), ".gemini", "antigravity", "brain");
if (!fs.existsSync(brainDir)) {
  console.log(`No Antigravity brain directory found at ${brainDir}`);
  process.exit(0);
}

const cutoffMs = Date.now() - days * 86400 * 1000;
const frictionRe = /(?:почему|зачем|опять|снова|не так|не работает|сломал|забыл|не надо|хватит|стоп|плохо|ужас|переделай|криво|завис|не просил|неправильно|не проверил|пропустил|фейк|халтур|спам|бред)/i;

const stats = {
  windowDays: days,
  sessionsAnalyzed: 0,
  mainChats: 0,
  subagentSessions: 0,
  userMessages: 0,
  frictionMessages: 0,
  compactionsMain: 0,
  compactionsSubagent: 0,
  commandsTotal: 0,
  commandsFailed: 0,
  powershellQuotingOrBashErrors: 0,
  subagentsTotal: 0,
  subagentsFlash: 0,
  subagentsInherit: 0,
  browserCallsMain: 0,
  hooks: {
    sessionStartMain: 0,
    sessionStartSubagent: 0,
    compactionInject: 0,
    chatHygieneSpam: 0,
    honestyGateMain: 0,
    honestyGateSubagent: 0,
    visualQaPreInv: 0,
    visualQaStop: 0,
    visualQaDeny: 0,
    crossSyncFail: 0,
    crossSyncAdvisoryMain: 0,
    crossSyncAdvisorySubagent: 0,
    textPolicyGate: 0,
    mojibakePrevent: 0,
    artStyleDenied: 0,
    imagePromptDenied: 0,
    dsRippleGate: 0,
    goldenLockAsk: 0,
    safetyDeny: 0,
  },
  frictionCategories: {
    visualQa: 0,
    designSystem: 0,
    regressions: 0,
    fakeDone: 0,
    hangs: 0,
    contextLoss: 0,
    scopeOverstep: 0,
  },
};

for (const ent of fs.readdirSync(brainDir, { withFileTypes: true })) {
  if (!ent.isDirectory()) continue;
  const tPath = path.join(brainDir, ent.name, ".system_generated", "logs", "transcript.jsonl");
  if (!fs.existsSync(tPath)) continue;
  const st = fs.statSync(tPath);
  if (st.mtimeMs < cutoffMs) continue;

  stats.sessionsAnalyzed++;
  const lines = fs.readFileSync(tPath, "utf8").split(/\r?\n/).filter(Boolean);
  const firstHead = lines.slice(0, 2).join("\n");
  const isSubagent =
    firstHead.includes('"source":"SYSTEM_SDK"') ||
    (firstHead.includes('"type":"SYSTEM_MESSAGE"') && !firstHead.includes('"source":"USER_EXPLICIT"') && !firstHead.includes('"type":"USER_INPUT"'));

  if (isSubagent) stats.subagentSessions++;
  else stats.mainChats++;

  let chatUserIdx = 0;
  for (const line of lines) {
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (o.type === "CHECKPOINT") {
      if (isSubagent) stats.compactionsSubagent++;
      else stats.compactionsMain++;
    } else if (!isSubagent && o.type === "USER_INPUT" && typeof o.content === "string" && !o.content.includes("<SYSTEM_MESSAGE>")) {
      chatUserIdx++;
      stats.userMessages++;
      const clean = o.content
        .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, "")
        .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/g, "");
      if (chatUserIdx > 1 && frictionRe.test(clean)) {
        stats.frictionMessages++;
        if (/визуально|скрин|реф|пропорц|криво|пересвет|обрезан|ореол|сетк/i.test(clean)) stats.frictionCategories.visualQa++;
        if (/дизайн-систем|DS |токен|шрифт|компонент|фрейм/i.test(clean)) stats.frictionCategories.designSystem++;
        if (/опять|снова|сломал|разъезжа|вернул стар/i.test(clean)) stats.frictionCategories.regressions++;
        if (/фейк|халтур|не доделал|поверхност|мало поменял|сыро/i.test(clean)) stats.frictionCategories.fakeDone++;
        if (/завис|висит|висящ|долго|виснет/i.test(clean)) stats.frictionCategories.hangs++;
        if (/теряешь контекст|забыл|уже меняли|куда дел/i.test(clean)) stats.frictionCategories.contextLoss++;
        if (/не просил|зачем ты|не надо|лишн|спам/i.test(clean)) stats.frictionCategories.scopeOverstep++;
      }
    } else if (o.type === "PLANNER_RESPONSE" && Array.isArray(o.tool_calls)) {
      for (const tc of o.tool_calls) {
        if (tc.name === "run_command") stats.commandsTotal++;
        if (tc.name === "invoke_subagent") {
          stats.subagentsTotal++;
          let a = tc.arguments || tc.args || {};
          if (typeof a === "string") { try { a = JSON.parse(a); } catch {} }
          const m = String(a.Model || "inherit").replace(/^["']|["']$/g, "").toLowerCase();
          if (m === "flash" || m === "flash_lite") stats.subagentsFlash++;
          else stats.subagentsInherit++;
          if (!isSubagent && String(a.TypeName || "").toLowerCase() === "browser") stats.browserCallsMain++;
        }
      }
    } else if (o.type === "GENERIC" && typeof o.content === "string") {
      if (/Command exited with code [1-9]/i.test(o.content)) {
        stats.commandsFailed++;
        if (/SyntaxError|ParserError|Unexpected token|not recognized|CommandNotFoundException/i.test(o.content)) {
          stats.powershellQuotingOrBashErrors++;
        }
      }
    }

    // Hook signal-to-noise counters
    if (line.includes("ACTIVE PROJECT PINBOARD")) {
      if (isSubagent) stats.hooks.sessionStartSubagent++;
      else stats.hooks.sessionStartMain++;
    }
    if (line.includes("COMPACTION DETECTED")) stats.hooks.compactionInject++;
    if (line.includes("CHAT HYGIENE NOTE")) stats.hooks.chatHygieneSpam++;
    if (line.includes("HONESTY SELF-AUDIT GATE")) {
      if (isSubagent) stats.hooks.honestyGateSubagent++;
      else stats.hooks.honestyGateMain++;
    }
    if (line.includes("VISUAL QA GATE") && line.includes("Stop hook blocked")) stats.hooks.visualQaStop++;
    else if (line.includes("VISUAL QA GATE")) stats.hooks.visualQaPreInv++;
    if (line.includes("VISUAL QA GATE BLOCKED")) stats.hooks.visualQaDeny++;
    if (line.includes("CROSS-PROJECT SYNC GATE FAILED")) stats.hooks.crossSyncFail++;
    if (line.includes("CROSS-PROJECT SYNC CHECK")) {
      if (isSubagent) stats.hooks.crossSyncAdvisorySubagent++;
      else stats.hooks.crossSyncAdvisoryMain++;
    }
    if (line.includes("TEXT POLICY GATE")) stats.hooks.textPolicyGate++;
    if (line.includes("TEXT POLICY GUARD BLOCKED")) stats.hooks.mojibakePrevent++;
    if (line.includes("ART-STYLE JSON HOOK BLOCKED") || line.includes("STYLE-DNA GUARD BLOCKED")) stats.hooks.artStyleDenied++;
    if (line.includes("IMAGE PROMPT GUARD BLOCKED") || line.includes("IMAGE PROMPT PROJECT OVERLAY BLOCKED")) stats.hooks.imagePromptDenied++;
    if (line.includes("DS SIBLING-MOLECULE RIPPLE GATE")) stats.hooks.dsRippleGate++;
    if (line.includes("GOLDEN LOCK PROTECTION")) stats.hooks.goldenLockAsk++;
    if (line.includes("SAFETY GUARD BLOCKED")) stats.hooks.safetyDeny++;
  }
}

const pct = (a, b) => (b > 0 ? Number(((a / b) * 100).toFixed(1)) : 0);
const lessonsReport = distillLessons({ days });
const summary = {
  ...stats,
  lessons: {
    journalEntries: lessonsReport.journalEntries,
    promoteCandidatesReady: lessonsReport.promoteCandidates.length,
    projectOnly: lessonsReport.projectOnly.length,
  },
  rates: {
    frictionRatePct: pct(stats.frictionMessages, stats.userMessages),
    commandFailRatePct: pct(stats.commandsFailed, stats.commandsTotal),
    shellSyntaxShareOfFailuresPct: pct(stats.powershellQuotingOrBashErrors, stats.commandsFailed),
    flashSubagentSharePct: pct(stats.subagentsFlash, stats.subagentsTotal),
    browserCallsPerMainChat: stats.mainChats > 0 ? Number((stats.browserCallsMain / stats.mainChats).toFixed(2)) : 0,
  },
};

if (asJson) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  console.log(`=== Antigravity Retro & Template Health (last ${days}d) ===`);
  console.log(`Sessions: ${stats.sessionsAnalyzed} total (${stats.mainChats} main chats, ${stats.subagentSessions} subagents)`);
  console.log(`Main user turns: ${stats.userMessages} | Friction: ${stats.frictionMessages} (${summary.rates.frictionRatePct}%) | Compactions (main/sub): ${stats.compactionsMain}/${stats.compactionsSubagent}`);
  console.log(`Commands: ${stats.commandsTotal} | Failed: ${stats.commandsFailed} (${summary.rates.commandFailRatePct}%) | PowerShell/bash syntax: ${stats.powershellQuotingOrBashErrors}`);
  console.log(`Subagents spawned: ${stats.subagentsTotal} | Flash tier: ${stats.subagentsFlash} (${summary.rates.flashSubagentSharePct}%) | Browser calls (main): ${stats.browserCallsMain} (${summary.rates.browserCallsPerMainChat}/chat)`);
  console.log(`Hooks — Honesty(main/sub): ${stats.hooks.honestyGateMain}/${stats.hooks.honestyGateSubagent} | DSRipple: ${stats.hooks.dsRippleGate} | HygieneSpam: ${stats.hooks.chatHygieneSpam} | VisQA(pre/stop/deny): ${stats.hooks.visualQaPreInv}/${stats.hooks.visualQaStop}/${stats.hooks.visualQaDeny}`);
  console.log(`Hooks — CrossSync(fail/advMain/advSub): ${stats.hooks.crossSyncFail}/${stats.hooks.crossSyncAdvisoryMain}/${stats.hooks.crossSyncAdvisorySubagent} | TextPolicy/Mojibake: ${stats.hooks.textPolicyGate}/${stats.hooks.mojibakePrevent} | ArtStyle/ImgPrompt: ${stats.hooks.artStyleDenied}/${stats.hooks.imagePromptDenied}`);
  console.log(`Adaptive Learning — Lessons recorded: ${summary.lessons.journalEntries} | Global promotion candidates: ${summary.lessons.promoteCandidatesReady} (run \`tpl.mjs evolve distill\`)`);
  console.log("Friction categories:", Object.entries(stats.frictionCategories).map(([k, v]) => `${k}=${v}`).join(", "));
}
