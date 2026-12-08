// node --test mods/ant-camp/rations.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, utimesSync, symlinkSync, unlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { forecast, verdict, level, merge, tokens, when, DAY_MS, HOUR_MS, WEEK_MS } from "./ration-math.js";
import { codexWindows, codexEvents, claudeReplies, agyUsage, fromPowertools, fromTap, linesBack, collect } from "./rations.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const NOW = new Date(2026, 11, 7, 12, 0).getTime(); // a Monday, noon local

test("a week on pace lasts to the reset", () => {
  const resets = NOW + 4 * DAY_MS; // 3 days in
  const f = forecast({ pct: 30, resets }, NOW);
  assert.equal(f.kind, "lasts");
  assert.equal(f.left, 70);
  assert.equal(level(f), 0);
  assert.match(verdict(f, NOW), /^lasts to reset · Fri 12:00$/);
});

test("a fast week runs short before the reset, said to the half hour", () => {
  const resets = NOW + 4 * DAY_MS;
  const f = forecast({ pct: 60, resets }, NOW); // 20%/day -> 100% two days on
  assert.equal(f.kind, "short");
  assert.equal(f.dryAt, NOW + 2 * DAY_MS);
  assert.equal(level(f), 2);
  assert.match(verdict(f, NOW), /^runs short ~Wed 12:00 · resets Fri 12:00$/);
});

test("the week's first hours count as a day, so one busy hour is not a week of it", () => {
  const resets = NOW + WEEK_MS - HOUR_MS; // an hour in
  assert.equal(forecast({ pct: 8, resets }, NOW).kind, "lasts"); // 8%/day -> 56%
  assert.equal(forecast({ pct: 20, resets }, NOW).kind, "short"); // 20%/day -> 140%
});

test("out, stale and missing readings", () => {
  assert.equal(forecast({ pct: 100, resets: NOW + DAY_MS }, NOW).kind, "out");
  assert.equal(forecast({ pct: 40, resets: NOW - HOUR_MS }, NOW).kind, "stale");
  assert.equal(level(forecast({ pct: 40, resets: NOW - HOUR_MS }, NOW)), 0);
  assert.equal(forecast(null, NOW), null);
  assert.equal(level(forecast({ pct: 75, resets: NOW + 12 * HOUR_MS }, NOW)), 1); // low but lasts
});

test("words", () => {
  assert.equal(tokens(1_234_567), "1.2M");
  assert.equal(tokens(96_772_110), "97M");
  assert.equal(tokens(45_200), "45k");
  assert.equal(tokens(0), "0");
  assert.equal(when(NOW + 2 * HOUR_MS, NOW), "14:00");
  assert.equal(when(NOW + DAY_MS, NOW), "tomorrow 12:00");
});

test("within one window a reading only rises; a newer window replaces it", () => {
  const resets = NOW + DAY_MS;
  const hi = { pct: 59, resets, at: NOW - 60_000 };
  const lo = { pct: 57, resets: resets + 5000, at: NOW };
  assert.equal(merge(hi, lo).pct, 59);
  assert.equal(merge(hi, lo).at, NOW);
  assert.equal(merge(lo, hi).pct, 59);
  const next = { pct: 2, resets: resets + WEEK_MS, at: NOW };
  assert.equal(merge(hi, next).pct, 2);
  assert.equal(merge(next, hi).pct, 2); // an idle session's old week doesn't come back
  assert.equal(merge(null, hi), hi);
  assert.equal(merge(hi, null), hi);
});

const codexLine = (ts, rl, used = 100) => JSON.stringify({ timestamp: new Date(ts).toISOString(), type: "event_msg",
  payload: { type: "token_count", info: { last_token_usage: { total_tokens: used } }, rate_limits: rl } });
const rl = (week, five = 10, extra = {}) => ({ limit_id: "codex", limit_name: null, ...extra,
  primary: { used_percent: five, window_minutes: 300, resets_at: (NOW + 3 * HOUR_MS) / 1000 },
  secondary: { used_percent: week, window_minutes: 10080, resets_at: (NOW + 3 * DAY_MS) / 1000 } });

test("codex: the account's windows, not a model's own", () => {
  const w = codexWindows(rl(46, 9), NOW);
  assert.deepEqual(w.week, { pct: 46, resets: NOW + 3 * DAY_MS, at: NOW });
  assert.equal(w.five.pct, 9);
  assert.equal(codexWindows(rl(46, 9, { limit_id: "codex_bengalfox" }), NOW), null);
  assert.equal(codexWindows(rl(46, 9, { limit_name: "Spark" }), NOW), null);
  assert.equal(codexWindows({ limit_id: "premium", primary: null, secondary: null }, NOW), null);
});

test("codex: a sub-agent's copied history (events 50 ms apart) is left out", () => {
  const lines = [codexLine(NOW - 3000, rl(40)), codexLine(NOW - 1010, rl(80)), codexLine(NOW - 1000, rl(81)), codexLine(NOW, rl(41))].reverse();
  const ev = codexEvents(lines, NOW - DAY_MS);
  assert.deepEqual(ev.map((e) => e.copy), [false, true, true, false]);
});

test("claude: replies since midnight, newest first, stopping at the first older one", () => {
  const line = (ts, id, type = "assistant") => JSON.stringify({ type, timestamp: new Date(ts).toISOString(), requestId: "r" + id,
    message: { id, usage: { input_tokens: 1, output_tokens: 2, cache_creation_input_tokens: 3, cache_read_input_tokens: 4 } } });
  const since = NOW - HOUR_MS;
  const lines = [line(NOW - 2 * HOUR_MS, "a"), line(NOW - 30 * 60_000, "b"), line(NOW, "c")].reverse();
  const r = claudeReplies(lines, since);
  assert.deepEqual(r.map((x) => [x.key, x.used]), [["c:rc", 10], ["b:rb", 10]]);
});

test("antigravity: agy usage's groups; the one with least of its week left leads", () => {
  const iso = (ms) => new Date(ms).toISOString();
  const group = (name, week, five, weekReset = NOW + 5 * DAY_MS) => ({ name, buckets: [
    { id: "w", window: "weekly", remaining_fraction: week, reset_time: weekReset ? iso(weekReset) : "1970-01-01T00:00:00Z" },
    { id: "5", window: "5h", remaining_fraction: five, reset_time: iso(NOW + 4 * HOUR_MS) }] });
  const text = (groups) => JSON.stringify({ status: "SUCCESS", command: { name: "usage", data: { groups } } });
  const r = agyUsage(text([group("Gemini Models", 0.3447, 1), group("Claude and GPT models", 0.9, 0.5)]), NOW);
  assert.equal(r.group, "Gemini Models");
  assert.equal(r.week.pct, 65.5);
  assert.equal(r.week.resets, NOW + 5 * DAY_MS);
  assert.equal(r.five.pct, 0);
  assert.equal(r.groups.length, 2);
  assert.equal(r.tokensToday, null);
  // a group not used this week says 1970: no reading from it
  const unused = agyUsage(text([group("Gemini Models", 1, 1, null), group("Claude and GPT models", 0.8, 1)]), NOW);
  assert.equal(unused.group, "Claude and GPT models");
  assert.equal(unused.groups[0].week, null);
  assert.equal(agyUsage(text([group("Gemini Models", 1, 1, null)]), NOW).week, null);
  assert.equal(agyUsage("not json", NOW), null);
  assert.equal(agyUsage(JSON.stringify({ status: "ERROR" }), NOW), null);
});

test("power tools' cache: the peak when it keeps each session, else the highest", () => {
  const resets = new Date(NOW + DAY_MS).toISOString();
  const seen = fromPowertools(JSON.stringify({ sevenDay: 45, sevenDayResets: resets, week: { resets, peak: 56, seen: { a: [56, 1] } } }), NOW);
  assert.equal(seen.week.pct, 56);
  const plain = fromPowertools(JSON.stringify({ sevenDay: 45, sevenDayResets: resets, week: { resets, peak: 50, samples: [[1, 58]] }, fiveHour: 12, fiveHourResets: resets }), NOW);
  assert.equal(plain.week.pct, 58);
  assert.equal(plain.five.pct, 12);
  assert.equal(fromPowertools("not json", NOW), null);
  assert.equal(fromTap("{}").week, null);
});

test("lines read back from the end, across chunk edges", () => {
  const dir = mkdtempSync(join(tmpdir(), "ant-rations-"));
  const f = join(dir, "x.jsonl");
  const long = "y".repeat((1 << 20) + 17);
  writeFileSync(f, `first\n${long}\nlast\n`);
  assert.deepEqual([...linesBack(f)].map((l) => l.length), [4, long.length, 5]);
});

test("the tap keeps the higher reading and hands the statusline on", () => {
  const dir = mkdtempSync(join(tmpdir(), "ant-tap-"));
  const env = { ...process.env, CLAUDE_CONFIG_DIR: dir };
  const tap = join(HERE, "rations-tap.mjs");
  const send = (pct, rest = []) => spawnSync(process.execPath, [tap, ...rest], { env, encoding: "utf8",
    input: JSON.stringify({ rate_limits: { seven_day: { used_percentage: pct, resets_at: 1_900_000_000 }, five_hour: { used_percentage: 3, resets_at: 1_899_990_000 } } }) });
  send(59);
  const r = send(57, ["--", `"${process.execPath}" -e "process.stdin.pipe(process.stdout)"`]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /"used_percentage":57/); // the next statusline got the input unchanged
  const kept = JSON.parse(readFileSync(join(dir, "ant-camp", "rations.json"), "utf8"));
  assert.equal(kept.week.pct, 59);
  assert.equal(kept.week.resets, 1_900_000_000_000);
  assert.equal(kept.five.pct, 3);
  // no rate_limits (an API key, or before the first reply): nothing written, nothing printed
  const none = spawnSync(process.execPath, [tap], { env, input: "{}", encoding: "utf8" });
  assert.equal(none.status, 0);
  assert.equal(none.stdout, "");
});

test("the tap keeps a statusline's arguments whole: spaces, quotes and parentheses", () => {
  const dir = mkdtempSync(join(tmpdir(), "ant-tap-"));
  const script = join(dir, "my statusline (v2).mjs");
  writeFileSync(script, "process.stdout.write(process.argv.slice(2).join('|') + ' '); process.stdin.pipe(process.stdout);");
  // as the shell that runs the tap hands them on: already split, quotes gone
  const r = spawnSync(process.execPath, [join(HERE, "rations-tap.mjs"), "--", process.execPath, script, "it's", "a b", ""],
    { env: { ...process.env, CLAUDE_CONFIG_DIR: dir }, input: "{}", encoding: "utf8" });
  assert.equal(r.stderr, "");
  assert.equal(r.stdout, "it's|a b| {}");
  assert.equal(r.status, 0);
});

test("collect: a home with both agents", () => {
  const home = mkdtempSync(join(tmpdir(), "ant-home-"));
  const cx = join(home, ".codex", "sessions", "2026", "12", "07");
  mkdirSync(cx, { recursive: true });
  writeFileSync(join(cx, "rollout-a.jsonl"), [codexLine(NOW - 2 * DAY_MS, rl(20)), codexLine(NOW - 60_000, rl(46), 500), codexLine(NOW - 30_000, { limit_id: "premium", primary: null, secondary: null }, 700)].join("\n") + "\n");
  utimesSync(join(cx, "rollout-a.jsonl"), new Date(NOW), new Date(NOW));
  const cl = join(home, ".claude", "projects", "p");
  mkdirSync(cl, { recursive: true });
  const reply = (ts, id) => JSON.stringify({ type: "assistant", timestamp: new Date(ts).toISOString(), requestId: "r", message: { id, usage: { input_tokens: 10, output_tokens: 5 } } });
  writeFileSync(join(cl, "s.jsonl"), [reply(NOW - 60_000, "m1"), reply(NOW - 50_000, "m1"), reply(NOW - 40_000, "m2")].join("\n") + "\n");
  utimesSync(join(cl, "s.jsonl"), new Date(NOW), new Date(NOW));
  mkdirSync(join(home, ".claude", "ant-camp"));
  writeFileSync(join(home, ".claude", "ant-camp", "rations.json"), JSON.stringify({ week: { pct: 33, resets: NOW + DAY_MS, at: NOW } }));
  const saved = { CODEX_HOME: process.env.CODEX_HOME, CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR };
  delete process.env.CODEX_HOME; delete process.env.CLAUDE_CONFIG_DIR;
  try {
    const out = collect(home, NOW);
    assert.equal(out.codex.week.pct, 46);
    assert.equal(out.codex.tokensToday, 1200);
    assert.equal(out.claude.week.pct, 33);
    assert.equal(out.claude.tokensToday, 30); // m1 once, m2 once
    assert.equal(collect(mkdtempSync(join(tmpdir(), "ant-empty-")), NOW).claude, null);
    assert.equal(out.agy, undefined); // only asked with { agy: true }
    assert.equal(collect(home, NOW, { agy: true }).agy, null); // no ~/.gemini here: never used
  } finally {
    for (const [k, v] of Object.entries(saved)) if (v !== undefined) process.env[k] = v;
  }
});

test("claude: every config folder is read; the account read last leads", () => {
  const home = mkdtempSync(join(tmpdir(), "ant-home-"));
  const folder = (base, { week, at, id }) => {
    mkdirSync(join(base, "projects", "p"), { recursive: true });
    const reply = JSON.stringify({ type: "assistant", timestamp: new Date(NOW - 60_000).toISOString(), requestId: "r", message: { id, usage: { input_tokens: 10, output_tokens: 5 } } });
    writeFileSync(join(base, "projects", "p", "s.jsonl"), reply + "\n");
    utimesSync(join(base, "projects", "p", "s.jsonl"), new Date(NOW), new Date(NOW));
    if (week == null) return;
    mkdirSync(join(base, "ant-camp"));
    writeFileSync(join(base, "ant-camp", "rations.json"), JSON.stringify({ week: { pct: week, resets: NOW + DAY_MS, at } }));
  };
  // a personal account in ~/.claude, a work one kept apart with CLAUDE_CONFIG_DIR, which Herdr
  // App doesn't see, and a third folder elsewhere that only the variable names
  folder(join(home, ".claude"), { week: 70, at: NOW - HOUR_MS, id: "m1" });
  folder(join(home, ".claude-work"), { week: 40, at: NOW - 60_000, id: "m2" });
  const elsewhere = mkdtempSync(join(tmpdir(), "ant-claude-"));
  folder(elsewhere, { id: "m3" });
  mkdirSync(join(home, ".claude-empty")); // never used: no projects
  const saved = process.env.CLAUDE_CONFIG_DIR;
  try {
    delete process.env.CLAUDE_CONFIG_DIR;
    const c = collect(home, NOW).claude;
    assert.equal(c.week.pct, 40);
    assert.equal(c.group, ".claude-work");
    assert.deepEqual(c.groups.map((g) => [g.name, g.week?.pct ?? null]), [[".claude", 70], [".claude-work", 40]]);
    assert.equal(c.tokensToday, 30);
    process.env.CLAUDE_CONFIG_DIR = elsewhere;
    assert.equal(collect(home, NOW).claude.groups.length, 3);
    assert.equal(collect(home, NOW).claude.tokensToday, 45);
    process.env.CLAUDE_CONFIG_DIR = join(home, ".claude-work"); // named twice, read once
    assert.equal(collect(home, NOW).claude.groups.length, 2);
    const bare = mkdtempSync(join(tmpdir(), "ant-home-")); // no statusline keeps limits anywhere
    folder(join(bare, ".claude"), { id: "a" });
    folder(join(bare, ".claude-work"), { id: "b" });
    delete process.env.CLAUDE_CONFIG_DIR;
    assert.equal(collect(bare, NOW).claude.group, null, "no account leads: the hover lists them all");
    assert.equal(collect(bare, NOW).claude.week, null);
  } finally {
    if (saved === undefined) delete process.env.CLAUDE_CONFIG_DIR; else process.env.CLAUDE_CONFIG_DIR = saved;
  }
});

test("rations.mjs prints its reading when run through a link to its folder", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "ant-link-"));
  const link = join(dir, "ant-camp");
  symlinkSync(HERE, link, "junction"); // a junction on Windows (no admin needed), a symlink elsewhere
  t.after(() => unlinkSync(link)); // the link only: no link to this folder is left in tmp
  const home = mkdtempSync(join(tmpdir(), "ant-empty-"));
  const r = spawnSync(process.execPath, [join(link, "rations.mjs"), "--home", home], { encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.equal(JSON.parse(r.stdout).v, 1);
});
