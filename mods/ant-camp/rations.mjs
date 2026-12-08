// The camp's ration reader: one Node file without dependencies. The banner runs it with `node`
// every few minutes and shows what it prints. It only reads local files and asks the network
// nothing.
//
//   node rations.mjs [--agy] [--home <dir>] [--now <ms>]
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
//           Each config folder ($CLAUDE_CONFIG_DIR, ~/.claude, any other ~/.claude*) is its own
//           account: tokens add up, and the limits shown are those of the one read last.
//   Antigravity  its own `agy usage --json` (only with --agy: it takes a few seconds and agy asks
//           Google for the quota, so the banner asks for it at most every 10 minutes). Models come
//           in groups (Gemini; Claude and GPT), each with a weekly and a 5-hour limit; the camp shows
//           the group with the least of its week left. A group not used this week has no reset time.
// Tokens today: every reply since local midnight, all kinds alike (input, output, cache).
import { readdirSync, statSync, openSync, readSync, fstatSync, closeSync, readFileSync, existsSync, realpathSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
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

/**
 * Claude Code's config folders on this machine, each with its own login and limits:
 * $CLAUDE_CONFIG_DIR, ~/.claude and any other ~/.claude* folder. A second account is often kept
 * apart with CLAUDE_CONFIG_DIR set only where Claude Code runs, so Herdr App (which runs this)
 * doesn't see it: its folder is found by name. Only folders Claude Code has used count.
 */
export function claudeDirs(home) {
  const dirs = [process.env.CLAUDE_CONFIG_DIR, join(home, ".claude")];
  try { for (const name of readdirSync(home)) if (name.startsWith(".claude")) dirs.push(join(home, name)); } catch {}
  const key = (d) => (process.platform === "win32" ? resolve(d).toLowerCase() : resolve(d));
  const seen = new Set();
  return dirs.filter((d) => {
    if (!d || seen.has(key(d)) || !existsSync(join(d, "projects"))) return false;
    seen.add(key(d));
    return true;
  });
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

/** One config folder: the limits a statusline kept there, and its tokens since `today`. */
function readClaudeDir(base, today, seen) {
  const out = { name: basename(base), week: null, five: null, tokensToday: 0 };
  const read = (p) => { try { return { text: readFileSync(p, "utf8"), at: statSync(p).mtimeMs }; } catch { return null; } };
  const tap = read(join(base, "ant-camp", "rations.json"));
  const pt = read(join(base, "statusline", ".usage-cache.json"));
  for (const r of [tap && fromTap(tap.text), pt && fromPowertools(pt.text, pt.at)]) {
    if (!r) continue;
    out.week = merge(out.week, r.week);
    out.five = merge(out.five, r.five);
  }
  for (const { file, mtime } of jsonlFiles(join(base, "projects"))) {
    if (mtime < today) break;
    for (const r of claudeReplies(linesBack(file), today)) {
      if (seen.has(r.key)) continue;
      seen.add(r.key);
      out.tokensToday += r.used;
    }
  }
  return out;
}

/**
 * Claude's reading: today's tokens from every config folder, and the limits of the one read last
 * (the account in use). With more than one folder, `group` names that one and `groups` all of them.
 */
export function readClaude(home, now) {
  const dirs = claudeDirs(home);
  if (!dirs.length) return null;
  // a reply appears on several lines as it streams, and again in a resumed session's file
  const today = localMidnight(now), seen = new Set();
  const list = dirs.map((d) => readClaudeDir(d, today, seen));
  const read = (g) => Math.max(g.week?.at ?? 0, g.five?.at ?? 0);
  const lead = [...list].sort((a, b) => Number(Boolean(b.week)) - Number(Boolean(a.week)) || read(b) - read(a))[0];
  const out = { week: lead.week, five: lead.five, tokensToday: list.reduce((n, g) => n + g.tokensToday, 0) };
  if (list.length > 1) Object.assign(out, { group: read(lead) ? lead.name : null, groups: list.map(({ name, week, five }) => ({ name, week, five })) });
  return out;
}

// ------------------------------------------------------------------------------- Antigravity

/** What `agy usage --json` printed, as the camp's readings: the tightest used group leads. */
export function agyUsage(text, now) {
  let j;
  try { j = JSON.parse(text); } catch { return null; }
  const groups = j?.command?.data?.groups;
  if (!Array.isArray(groups)) return null;
  const list = groups.map((g) => {
    const out = { name: String(g?.name ?? "models"), week: null, five: null };
    for (const b of Array.isArray(g?.buckets) ? g.buckets : []) {
      const resets = Date.parse(b?.reset_time);
      // a window not started (not used this week) says 1970
      if (typeof b?.remaining_fraction !== "number" || !Number.isFinite(resets) || resets < 86_400_000) continue;
      const r = { pct: Math.round((1 - b.remaining_fraction) * 1000) / 10, resets, at: now };
      if (b.window === "weekly") out.week = r;
      else if (b.window === "5h") out.five = r;
    }
    return out;
  });
  const used = list.filter((g) => g.week).sort((a, b) => b.week.pct - a.week.pct);
  const lead = used[0] ?? null;
  return { week: lead?.week ?? null, five: lead?.five ?? null, group: lead?.name ?? null, groups: list, tokensToday: null };
}

export function readAgy(home, now) {
  if (!existsSync(join(home, ".gemini", "antigravity-cli")) && !existsSync(join(home, ".gemini", "antigravity"))) return null;
  const r = spawnSync("agy", ["usage", "--json"], { encoding: "utf8", timeout: 20_000, windowsHide: true });
  if (r.error || r.status !== 0) return { error: r.error?.code === "ENOENT" ? "agy is not on PATH" : (r.stderr || String(r.error?.message ?? "agy usage failed")).trim().slice(0, 120) };
  return agyUsage(r.stdout, now) ?? { error: "agy usage printed no groups" };
}

/** Every agent's reading; Antigravity only when asked (`agy`), else left out (undefined). */
export function collect(home = homedir(), now = Date.now(), { agy = false } = {}) {
  const safe = (f) => { try { return f(home, now); } catch (e) { return { error: String(e?.message ?? e) }; } };
  return { v: 1, at: now, claude: safe(readClaude), codex: safe(readCodex), agy: agy ? safe(readAgy) : undefined };
}

// run as a program, not imported (the tests): compared as real paths, since Node names this
// module by its real path even when it was started through a link to the folder
const real = (p) => { try { return realpathSync(p); } catch { return null; } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  const now = Number(arg("--now")) || Date.now();
  process.stdout.write(JSON.stringify(collect(arg("--home") ?? homedir(), now, { agy: process.argv.includes("--agy") })) + "\n");
}
