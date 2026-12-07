// The camp's ration reader: one Node file without dependencies. The banner runs it with `node`
// every few minutes and shows what it prints. It only reads local files and asks the network
// nothing.
//
//   node rations.mjs [--home <dir>] [--now <ms>]
//
// Prints { v: 1, at, claude, codex }, each agent null when it was never used on this machine, else
//   { week, five, tokensToday }   week / five: { pct, resets, at } or null (ms everywhere)
//
// Where the readings come from:
//   Codex   its own session files (~/.codex/sessions, or $CODEX_HOME/sessions): every token_count
//           event carries the account's rate_limits. A sub-agent's thread starts with a copy of
//           its parent's history, stamped at its own start: events within 50 ms of another in
//           the same file are such copies and are left out. So are a model's own limits
//           (a limit_name, or a limit_id other than "codex").
//   Claude  the weekly limit is only in what Claude Code hands its statusline, so a statusline has
//           to keep it: Ant Camp's own tap (rations-tap.mjs, writes ~/.claude/ant-camp/rations.json)
//           or Herdr Power Tools' statusline cache (~/.claude/statusline/.usage-cache.json).
//           Without either there is no Claude reading, only today's tokens from its transcripts.
//   Vibe    no limit is kept on this machine (Mistral Vibe asks for it when it draws its usage
//           bar), so only today's tokens: each completion in its session journals
//           (~/.vibe/logs/session/unified/<session>/journal, or $VIBE_HOME).
// Tokens today: every reply since local midnight, all kinds alike (input, output, cache).
import { readdirSync, statSync, openSync, readSync, fstatSync, closeSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";
import { merge, DAY_MS } from "./ration-math.js";

const BURST_MS = 50;
const CHUNK = 1 << 20;

/** A file's lines, last first, read from the end in chunks: a long session isn't read whole. */
export function* linesBack(file) {
  const fd = openSync(file, "r");
  try {
    let pos = fstatSync(fd).size;
    let rest = Buffer.alloc(0);
    while (pos > 0) {
      const n = Math.min(CHUNK, pos);
      pos -= n;
      const buf = Buffer.alloc(n);
      readSync(fd, buf, 0, n, pos);
      const data = rest.length ? Buffer.concat([buf, rest]) : buf;
      let end = data.length;
      for (let k = data.length - 1; k >= 0; k--) {
        if (data[k] !== 10) continue;
        if (end > k + 1) yield data.toString("utf8", k + 1, end);
        end = k;
      }
      rest = data.subarray(0, end);
    }
    if (rest.length) yield rest.toString("utf8");
  } finally { closeSync(fd); }
}

/** Every .jsonl under dir (a few levels down) with its modified time. */
function jsonlFiles(dir, depth = 5) {
  const out = [];
  const walk = (d, left) => {
    let list;
    try { list = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      const p = join(d, e.name);
      if (e.isDirectory()) { if (left > 0) walk(p, left - 1); }
      else if (e.name.endsWith(".jsonl")) { try { out.push({ file: p, mtime: statSync(p).mtimeMs }); } catch {} }
    }
  };
  walk(dir, depth);
  return out.sort((a, b) => b.mtime - a.mtime);
}

const localMidnight = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

// ------------------------------------------------------------------------------------- Codex

/** The account's windows in one rate_limits object: { week, five } readings or null. */
export function codexWindows(rl, at) {
  if (!rl || typeof rl !== "object") return null;
  if (rl.limit_name != null || (rl.limit_id != null && rl.limit_id !== "codex")) return null;
  const out = { week: null, five: null };
  for (const w of [rl.primary, rl.secondary]) {
    if (!w || typeof w.used_percent !== "number" || typeof w.resets_at !== "number") continue;
    const r = { pct: w.used_percent, resets: w.resets_at * 1000, at };
    if (w.window_minutes === 10080) out.week = r;
    else if (w.window_minutes === 300) out.five = r;
  }
  return out;
}

/** One session file's token_count events, newest first, back to `since` (or until `enough`). */
export function codexEvents(lines, since, enough = () => false, floor = -Infinity) {
  const ev = [];
  for (const line of lines) {
    if (!line.includes('"token_count"')) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    const p = o?.payload;
    if (p?.type !== "token_count") continue;
    const ts = Date.parse(o.timestamp);
    if (!Number.isFinite(ts)) continue;
    if (ts < floor) break;
    ev.push({ ts, rl: p.rate_limits ?? null, used: p.info?.last_token_usage?.total_tokens ?? 0 });
    if (ts < since && enough(ev)) break;
  }
  // a copy of another thread's history: events this close to a neighbour
  for (let i = 0; i < ev.length; i++) {
    const near = (j) => j >= 0 && j < ev.length && Math.abs(ev[j].ts - ev[i].ts) < BURST_MS;
    ev[i].copy = near(i - 1) || near(i + 1);
  }
  return ev;
}

export function readCodex(home, now) {
  const base = process.env.CODEX_HOME || join(home, ".codex");
  const dir = join(base, "sessions");
  if (!existsSync(dir)) return null;
  const today = localMidnight(now);
  const out = { week: null, five: null, tokensToday: 0 };
  for (const { file, mtime } of jsonlFiles(dir)) {
    const needLimits = !out.week;
    if (mtime < today && (!needLimits || mtime < now - 8 * DAY_MS)) break;
    const events = codexEvents(linesBack(file), today, (ev) => ev.some((e) => codexWindows(e.rl, e.ts)?.week), now - 8 * DAY_MS);
    for (const e of events) {
      if (e.copy) continue;
      if (e.ts >= today) out.tokensToday += e.used;
      const w = codexWindows(e.rl, e.ts);
      if (w?.week && (!out.week || w.week.at > out.week.at)) out.week = w.week;
      if (w?.five && (!out.five || w.five.at > out.five.at)) out.five = w.five;
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------ Claude

/** Ant Camp's tap file: { week, five } as the tap kept them. */
export function fromTap(text) {
  let c;
  try { c = JSON.parse(text); } catch { return null; }
  const ok = (r) => r && Number.isFinite(r.pct) && Number.isFinite(r.resets) ? { pct: r.pct, resets: r.resets, at: r.at ?? null } : null;
  return c && typeof c === "object" ? { week: ok(c.week), five: ok(c.five) } : null;
}

/** Herdr Power Tools' statusline cache, read by its own rule (limits.js fromCache). */
export function fromPowertools(text, at) {
  let c;
  try { c = JSON.parse(text); } catch { return null; }
  if (!c || typeof c !== "object" || typeof c.sevenDay !== "number") return null;
  const ms = (x) => { if (x == null) return null; const t = typeof x === "number" ? x : Date.parse(x); return Number.isFinite(t) ? t : null; };
  const resets = ms(c.sevenDayResets);
  let pct = c.sevenDay;
  const w = c.week && typeof c.week === "object" ? c.week : null;
  const same = w && ms(w.resets) === resets;
  if (same && typeof w.peak === "number" && w.seen && typeof w.seen === "object") pct = w.peak;
  else if (same) {
    if (typeof w.peak === "number") pct = Math.max(pct, w.peak);
    for (const s of Array.isArray(w.samples) ? w.samples : []) if (Array.isArray(s) && Number.isFinite(s[1])) pct = Math.max(pct, s[1]);
  }
  const week = resets != null ? { pct, resets, at } : null;
  const five = typeof c.fiveHour === "number" && ms(c.fiveHourResets) != null ? { pct: c.fiveHour, resets: ms(c.fiveHourResets), at } : null;
  return { week, five };
}

/** One transcript's replies since `since`, newest first: { key, ts, used }. */
export function claudeReplies(lines, since) {
  const out = [];
  for (const line of lines) {
    if (!line.includes('"usage"') || !line.includes('"assistant"')) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    const ts = Date.parse(o?.timestamp);
    if (!Number.isFinite(ts)) continue;
    if (ts < since) break;
    const u = o?.message?.usage;
    if (o.type !== "assistant" || !u) continue;
    const used = (u.input_tokens ?? 0) + (u.output_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    out.push({ key: `${o.message.id ?? o.uuid}:${o.requestId ?? ""}`, ts, used });
  }
  return out;
}

export function readClaude(home, now) {
  const base = process.env.CLAUDE_CONFIG_DIR || join(home, ".claude");
  const dir = join(base, "projects");
  if (!existsSync(dir)) return null;
  const out = { week: null, five: null, tokensToday: 0 };
  const read = (p) => { try { return { text: readFileSync(p, "utf8"), at: statSync(p).mtimeMs }; } catch { return null; } };
  const tap = read(join(base, "ant-camp", "rations.json"));
  const pt = read(join(base, "statusline", ".usage-cache.json"));
  for (const r of [tap && fromTap(tap.text), pt && fromPowertools(pt.text, pt.at)]) {
    if (!r) continue;
    out.week = merge(out.week, r.week);
    out.five = merge(out.five, r.five);
  }
  // a reply appears on several lines as it streams, and again in a resumed session's file
  const today = localMidnight(now);
  const seen = new Set();
  for (const { file, mtime } of jsonlFiles(dir)) {
    if (mtime < today) break;
    for (const r of claudeReplies(linesBack(file), today)) {
      if (seen.has(r.key)) continue;
      seen.add(r.key);
      out.tokensToday += r.used;
    }
  }
  return out;
}

// -------------------------------------------------------------------------------------- Vibe

/** One Vibe journal's completions since `since`, newest first: { ts, used }. */
export function vibeCompletions(lines, since) {
  const out = [];
  for (const line of lines) {
    if (!line.includes('"core_input"') || !line.includes('"completion_succeeded"')) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    const input = o?.payload?.input;
    const ts = input?.determinism?.time_unix_ms;
    if (!Number.isFinite(ts)) continue;
    if (ts < since) break;
    const c = input?.command;
    if (c?.type !== "completion_succeeded") continue;
    out.push({ ts, used: c.result?.usage?.total_tokens ?? 0 });
  }
  return out;
}

export function readVibe(home, now) {
  const dir = join(process.env.VIBE_HOME || join(home, ".vibe"), "logs", "session", "unified");
  if (!existsSync(dir)) return null;
  const today = localMidnight(now);
  const out = { week: null, five: null, tokensToday: 0 };
  for (const { file, mtime } of jsonlFiles(dir, 3)) {
    if (mtime < today) break;
    if (!/[\\/]journal[\\/][^\\/]+\.jsonl$/.test(file)) continue;
    for (const c of vibeCompletions(linesBack(file), today)) out.tokensToday += c.used;
  }
  return out;
}

export function collect(home = homedir(), now = Date.now()) {
  const safe = (f) => { try { return f(home, now); } catch (e) { return { error: String(e?.message ?? e) }; } };
  return { v: 1, at: now, claude: safe(readClaude), codex: safe(readCodex), vibe: safe(readVibe) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  const now = Number(arg("--now")) || Date.now();
  process.stdout.write(JSON.stringify(collect(arg("--home") ?? homedir(), now)) + "\n");
}
