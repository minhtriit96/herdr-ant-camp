// The camp's rations: how much of each agent's weekly limit is left, and whether it lasts to the
// reset. Pure: nothing here touches the app, so it runs under node too (rations.test.mjs).
//
// A reading is { pct, resets, at }: percent of the limit used (0-100), when the window resets
// (ms) and when it was read (ms). forecast() turns one into what the camp says about it.

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;
export const WEEK_MS = 7 * DAY_MS;
const HALF_HOUR = HOUR_MS / 2;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n) => String(n).padStart(2, "0");
const midnight = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** "14:30", "tomorrow 09:12" or "Fri 09:12". */
export function when(ms, now) {
  const d = new Date(ms), hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const days = Math.round((midnight(ms) - midnight(now)) / DAY_MS);
  if (days === 0) return hm;
  if (days === 1) return `tomorrow ${hm}`;
  return `${DAYS[d.getDay()]} ${hm}`;
}

/** 1234567 -> "1.2M", 45200 -> "45k", 812 -> "812". */
export function tokens(n) {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(Math.round(n));
}

/**
 * What a weekly reading means now. The week's pace so far, carried on to the reset, says whether
 * it lasts; a week's first day counts as a whole day, so one busy hour isn't read as a week of it.
 *   { kind: "lasts" | "short" | "out" | "stale", pct, left, resets, dryAt }
 * stale: the window has reset since the last reading, and nothing has been read since.
 */
export function forecast(r, now, windowMs = WEEK_MS) {
  if (!r || !Number.isFinite(r.pct) || !Number.isFinite(r.resets)) return null;
  const pct = Math.max(0, Math.min(100, r.pct));
  if (r.resets <= now) return { kind: "stale", pct, left: null, resets: r.resets, dryAt: null };
  if (pct >= 100) return { kind: "out", pct, left: 0, resets: r.resets, dryAt: null };
  const start = r.resets - windowMs;
  const elapsed = Math.max(now - start, Math.min(DAY_MS, windowMs / 2));
  const rate = pct / elapsed; // percent per ms
  const projected = pct + rate * (r.resets - now);
  if (rate <= 0 || projected < 100) return { kind: "lasts", pct, left: 100 - pct, resets: r.resets, dryAt: null };
  const dry = Math.round((now + (100 - pct) / rate) / HALF_HOUR) * HALF_HOUR;
  return { kind: "short", pct, left: 100 - pct, resets: r.resets, dryAt: dry };
}

/** The line under a ration: "lasts to reset · Fri 09:12", "runs short ~Thu 14:00". */
export function verdict(f, now) {
  if (!f) return "";
  if (f.kind === "stale") return `reset ${when(f.resets, now)} · no reading since`;
  if (f.kind === "out") return `out until ${when(f.resets, now)}`;
  if (f.kind === "short") return `runs short ~${when(f.dryAt, now)} · resets ${when(f.resets, now)}`;
  return `lasts to reset · ${when(f.resets, now)}`;
}

/** How worried to be: 0 fine, 1 getting low (70%+), 2 runs short or out. */
export function level(f) {
  if (!f || f.kind === "stale") return 0;
  if (f.kind === "short" || f.kind === "out") return 2;
  return f.pct >= 70 ? 1 : 0;
}

/**
 * Keeps the higher of two readings of one window. Every Claude Code session redraws its
 * statusline with the reading of its own last reply, so an idle session can write an older,
 * lower one: within one window (resets within 3 hours of each other) the reading only rises.
 * A new window replaces the old one.
 */
export function merge(old, next, jitter = 3 * HOUR_MS) {
  if (!next) return old ?? null;
  if (!old || !Number.isFinite(old.resets)) return next;
  if (Math.abs(next.resets - old.resets) > jitter) return next.resets > old.resets ? next : old;
  return next.pct >= old.pct ? { ...next } : { ...old, at: Math.max(old.at ?? 0, next.at ?? 0) };
}
