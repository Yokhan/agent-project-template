#!/usr/bin/env node
/**
 * Antigravity Weekly Retrospective & Telemetry Analyzer (privacy-safe: outputs only
 * aggregate counts and categories, never raw prompts or private client content).
 *
 * Usage: node scripts/agy-retro.mjs [--days 7] [--json]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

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
const frictionRe = /(?:почему|зачем|опять|снова|не так|не работает|сломал|забыл|не надо|хватит|стоп|плохо|ужас|переделай|криво|завис|не просил|неправильно|не проверил|пропустил|фейк|халтур)/i;

const stats = {
  windowDays: days,
  chatsAnalyzed: 0,
  userMessages: 0,
  frictionMessages: 0,
  compactions: 0,
  megaChatsGe5Compactions: 0,
  commandsTotal: 0,
  commandsFailed: 0,
  powershellQuotingOrBashErrors: 0,
  subagentsTotal: 0,
  subagentsFlash: 0,
  subagentsInherit: 0,
  hookTriggers: 0,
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

  stats.chatsAnalyzed++;
  let chatCompactions = 0;
  let chatUserIdx = 0;
  const lines = fs.readFileSync(tPath, "utf8").split(/\r?\n/).filter(Boolean);

  for (const line of lines) {
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (o.type === "CHECKPOINT") {
      stats.compactions++;
      chatCompactions++;
    } else if (o.type === "USER_INPUT" && typeof o.content === "string") {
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
        if (/не просил|зачем ты|не надо|лишн/i.test(clean)) stats.frictionCategories.scopeOverstep++;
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
        }
      }
    } else if (o.type === "GENERIC" && typeof o.content === "string") {
      if (/Command exited with code [1-9]/i.test(o.content)) {
        stats.commandsFailed++;
        if (/SyntaxError|ParserError|Unexpected token|not recognized|CommandNotFoundException/i.test(o.content)) {
          stats.powershellQuotingOrBashErrors++;
        }
      }
      if (/GOLDEN LOCK PROTECTION|VISUAL QA GATE|STYLE-DNA GUARD|SAFETY GUARD BLOCKED|CRITICAL ASSET QA GATE/i.test(o.content)) {
        stats.hookTriggers++;
      }
    }
  }
  if (chatCompactions >= 5) stats.megaChatsGe5Compactions++;
}

const pct = (a, b) => (b > 0 ? Number(((a / b) * 100).toFixed(1)) : 0);
const summary = {
  ...stats,
  rates: {
    frictionRatePct: pct(stats.frictionMessages, stats.userMessages),
    commandFailRatePct: pct(stats.commandsFailed, stats.commandsTotal),
    shellSyntaxShareOfFailuresPct: pct(stats.powershellQuotingOrBashErrors, stats.commandsFailed),
    flashSubagentSharePct: pct(stats.subagentsFlash, stats.subagentsTotal),
  },
};

if (asJson) {
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}

console.log(`=== Antigravity Retrospective (last ${days} days, ${stats.chatsAnalyzed} chats) ===`);
console.log(`User turns:        ${stats.userMessages} | Friction turns: ${stats.frictionMessages} (${summary.rates.frictionRatePct}% — target < 15%)`);
console.log(`Commands:          ${stats.commandsTotal} | Failed: ${stats.commandsFailed} (${summary.rates.commandFailRatePct}% — target < 4%) | Shell/PS quoting: ${stats.powershellQuotingOrBashErrors} (${summary.rates.shellSyntaxShareOfFailuresPct}% of failures)`);
console.log(`Compactions:       ${stats.compactions} total | Mega-chats (>=5 compactions): ${stats.megaChatsGe5Compactions}`);
console.log(`Subagents:         ${stats.subagentsTotal} total | flash: ${stats.subagentsFlash} (${summary.rates.flashSubagentSharePct}%) | inherit/pro: ${stats.subagentsInherit}`);
console.log(`Hook catches:      ${stats.hookTriggers}`);
console.log("Top friction buckets:", JSON.stringify(stats.frictionCategories));
