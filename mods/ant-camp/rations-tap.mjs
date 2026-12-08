// Ant Camp's statusline tap: keeps Claude's limits where the camp can read them, then hands the
// statusline on unchanged. Claude Code gives its statusline command the session as JSON on stdin,
// with `rate_limits.seven_day` and `rate_limits.five_hour` ({ used_percentage, resets_at in
// epoch seconds }) for Pro, Max and Ultra plans, after the session's first reply.
//
// In ~/.claude/settings.json, put it in front of the statusline you already have:
//   "statusLine": { "type": "command", "command": "node ~/.config/herdr-app/mods/ant-camp/rations-tap.mjs -- <your statusline command>" }
// or alone (it then prints nothing):
//   "statusLine": { "type": "command", "command": "node ~/.config/herdr-app/mods/ant-camp/rations-tap.mjs" }
//
// It writes ~/.claude/ant-camp/rations.json ({ week, five }: { pct, resets, at } in ms). Within one
// window a reading only rises (an idle session redraws an older, lower one); see ration-math.js.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { spawnSync } from "node:child_process";
import { merge } from "./ration-math.js";

const chunks = [];
for await (const c of process.stdin) chunks.push(c);
const input = Buffer.concat(chunks);

try {
  const rl = JSON.parse(input.toString("utf8"))?.rate_limits;
  const now = Date.now();
  const reading = (w) => w && typeof w.used_percentage === "number" && typeof w.resets_at === "number"
    ? { pct: w.used_percentage, resets: w.resets_at * 1000, at: now } : null;
  const week = reading(rl?.seven_day), five = reading(rl?.five_hour);
  if (week || five) {
    const dir = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "ant-camp");
    const file = join(dir, "rations.json");
    let old = {};
    try { old = JSON.parse(readFileSync(file, "utf8")) ?? {}; } catch {}
    const next = { week: merge(old.week, week), five: merge(old.five, five) };
    if (JSON.stringify(next) !== JSON.stringify(old)) {
      mkdirSync(dir, { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(next));
      renameSync(tmp, file);
    }
  }
} catch {}

/** One argument, quoted again for the shell spawnSync runs: cmd.exe on Windows, sh elsewhere. */
function quote(arg) {
  if (process.platform === "win32") {
    if (arg !== "" && !/[\s"&|<>^()]/.test(arg)) return arg;
    return `"${arg.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, "$1$1")}"`;
  }
  if (arg !== "" && !/[^\w@%+=:,./-]/.test(arg)) return arg;
  return `'${arg.replace(/'/g, "'\\''")}'`;
}

// hand the statusline on: everything after `--` is the command that draws it. One argument is a
// whole command line, as typed; several were split already by the shell that ran the tap, so each
// is quoted again (a path with a space stays one argument).
const i = process.argv.indexOf("--");
const rest = i >= 0 ? process.argv.slice(i + 1) : [];
if (rest.length) {
  const line = rest.length === 1 ? rest[0] : rest.map(quote).join(" ");
  const r = spawnSync(line, { input, shell: true, stdio: ["pipe", "inherit", "inherit"] });
  process.exitCode = r.status ?? 0;
}
