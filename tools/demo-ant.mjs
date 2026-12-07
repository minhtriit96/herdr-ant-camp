// A pretend agent for trying the camp without a real one: it reports a status to Herdr with
// OSC 7501 and walks through a script of states, then waits.
//   node tools/demo-ant.mjs <app> <state:seconds> [<state:seconds> ...] [--squad <app>:<state>:<s>:<state>...]
//   node tools/demo-ant.mjs claude working:8 done
//   node tools/demo-ant.mjs claude working:40 done --squad codex:working:10:done --squad pi:working:6:blocked
// app: claude, codex, pi, gemini, agy or anything else. The last state stays until you close it;
// a last step of `exit` ends the program instead (a helper that finishes and goes).
// Each --squad starts a sub-agent with `hc run --bg` (its parent is this terminal), the way an
// orchestrating agent hands work to helpers; they end when this one does.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const squads = [];
const rest = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--squad") squads.push(args[++i]);
  else rest.push(args[i]);
}
const [app = "demo", ...steps] = rest;
const plan = (steps.length ? steps : ["working:6", "done"]).map((s) => {
  const [state, secs] = s.split(":");
  return { state, secs: Number(secs) || 0 };
});

const report = (state) => process.stdout.write(`\x1b]7501;state=${state}:app=${app}\x1b\\`);
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

function hcPath() {
  if (process.env.HC) return process.env.HC;
  const win = process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "Programs", "herdr-core", "hc.exe");
  return win && existsSync(win) ? win : "hc";
}

console.log(`demo ant (${app}): ${plan.map((p) => p.state + (p.secs ? ` ${p.secs}s` : "")).join(" -> ")}`);
report(plan[0].state);
for (const spec of squads) {
  // "codex:working:10:done" -> app codex, states working:10 done
  const [sApp, ...parts] = spec.split(":");
  const sSteps = [];
  for (let i = 0; i < parts.length; i += 2) sSteps.push(parts[i + 1] ? `${parts[i]}:${parts[i + 1]}` : parts[i]);
  const me = fileURLToPath(import.meta.url);
  const r = spawnSync(hcPath(), ["run", "--bg", "--no-notify", "--", process.execPath, me, sApp, ...sSteps], { encoding: "utf8" });
  let addr = "";
  try { addr = JSON.parse(r.stdout).address ?? ""; } catch {}
  console.log(addr ? `  recruited ${sApp} -> ${addr}` : `  could not recruit ${sApp}: ${(r.stderr || String(r.error ?? "")).trim()}`);
}
for (const [i, p] of plan.entries()) {
  if (p.state === "exit") process.exit(0);
  report(p.state);
  console.log(`  ${new Date().toLocaleTimeString()}  ${p.state}`);
  if (i < plan.length - 1) await sleep(p.secs);
}
process.on("SIGINT", () => { report("clear"); process.exit(0); });
setInterval(() => {}, 1 << 30);
