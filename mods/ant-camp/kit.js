// Shared bits of the ant camp: palette, fonts, who each ant is, what each status means.
import { div, image } from "gpui-kit";
import { layoutOptions, settings } from "herdr";

export const ART = "mods/ant-camp/art";
export const HEAD = "Fraunces 72pt Soft";
export const UI = "DM Sans";
export const MONO = "IBM Plex Mono";

// The camp's own colors (illustration; panels use theme() so light and night both read).
export const C = {
  oat: "#F4EFE4", moss: "#7C8968", ink: "#343D32", terra: "#C77D59", honey: "#E7BF79",
  sage: "#DCE3D1", earth: "#94785A", earthDark: "#6F5940", ground: "#E7DCC4", groundDark: "#D9CBAE",
  trail: "#CDBB9C", trailDot: "#94785A", flag: "#D2553F", night: "#1B231D",
};

/** Stops a press from reaching a window_drag block (or the scene) under a control. */
export const stop = (_e, cx) => cx.stop_propagation();

export function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** A small seeded random, so the scenery stays put between renders. */
export function rng(seed) {
  let s = hash(seed) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}

const NAMES = ["Pip", "Moss", "Fern", "Acorn", "Clover", "Bram", "Juniper", "Pebble", "Sorrel", "Thistle",
  "Hazel", "Wren", "Bramble", "Tansy", "Basil", "Rue", "Sprig", "Nutmeg", "Willow", "Burdock", "Quill", "Poppy", "Rowan", "Tamsin"];

/** The ant's name: the pane's own name when someone gave one, else one picked from its address. */
export function antName(a) {
  if (a?.pane_name) return a.pane_name;
  return names.get(a?.address) ?? NAMES[hash(a?.address ?? a?.terminal ?? "?") % NAMES.length];
}

// Names given out so far: no two ants share one. Every copy of the mod sees this map (module code
// is shared by copies), so an ant keeps its name while it stays in the camp, and a newcomer takes
// the first free one from its address.
const names = new Map();
function nameAll(addresses) {
  const live = new Set(addresses);
  for (const [addr] of names) if (!live.has(addr)) names.delete(addr);
  const taken = new Set(names.values());
  const order = [...live].filter((a) => !names.has(a)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  for (const addr of order) {
    let i = hash(addr) % NAMES.length, n = 0;
    while (taken.has(NAMES[i]) && n < NAMES.length) { i = (i + 1) % NAMES.length; n++; }
    const name = n < NAMES.length ? NAMES[i] : `${NAMES[hash(addr) % NAMES.length]} ${addr}`;
    taken.add(name);
    names.set(addr, name);
  }
}

/** Which gear an ant wears, from the program it runs. */
export function kindOf(a) {
  const k = `${a?.program?.key ?? ""} ${a?.app ?? ""}`.toLowerCase();
  if (k.includes("claude")) return "claude";
  if (k.includes("codex")) return "codex";
  if (/\bpi\b/.test(k)) return "pi";
  if (k.includes("gemini")) return "gemini";
  if (k.includes("agy") || k.includes("antigravity")) return "agy";
  return "other";
}

export const KIND_LABEL = { claude: "scarf", codex: "pack", pi: "leaf hat", gemini: "satchel", agy: "cap", other: "neckerchief" };

/** How each status reads in the camp. */
export const STATUS = {
  working: { word: "foraging", color: (t) => t.working },
  blocked: { word: "needs you", color: (t) => t.blocked },
  done: { word: "brought it home", color: (t) => t.done },
  idle: { word: "resting", color: (t) => t.idle },
};
export const statusWord = (s) => STATUS[s]?.word ?? "wandering";
export const statusColor = (t, s) => STATUS[s]?.color(t) ?? t.unknown;
export const RANK = { blocked: 0, done: 1, working: 2, idle: 3 };

/** The person's motion choice (Settings > Look): full, calm (no ambient motion, no flashing) or still. */
export function motion() {
  const m = layoutOptions()?.motion;
  return m === "calm" || m === "still" ? m : "full";
}

export const zoom = () => Number(settings()?.zoom) || 1;

/** An ant sprite, 44x40 at scale 1, feet at (22, 38). pose: stand | walk | work; dir: r | l. */
export function antSprite(a, { pose = "stand", dir = "r", carry = false, scale = 1, live = true, period = 260, captain = false, bundle = 0 } = {}) {
  const w = 44 * scale, h = 40 * scale;
  const layer = (file) => image(`${ART}/${file}`).absolute().left(0).top(0).w(w).h(h);
  const kind = kindOf(a);
  let body;
  if ((pose === "walk" || pose === "work") && live) {
    body = div().absolute().left(0).top(0).w(w).h(h)
      .child(layer(`ant-a-${dir}.svg`).loop("opacity", { from: 0, to: 1, period, easing: "linear" }))
      .child(layer(`ant-b-${dir}.svg`).loop("opacity", { from: 1, to: 0, period, easing: "linear" }));
  } else {
    body = layer(`ant-stand-${dir}.svg`);
  }
  return div().relative().w(w).h(h).flex_none()
    .child(body)
    .when(captain, (el) => el.child(layer(`cape-${dir}.svg`)))
    .child(layer(`gear-${kind}-${dir}.svg`))
    .when(bundle > 0, (el) => el.child(layer(`bundle-${dir}.svg`)))
    .when(captain && !carry, (el) => el.child(layer(`staff-${dir}.svg`)))
    .when(carry, (el) => el.child(layer(`carry-${dir}.svg`)));
}

/** A status dot. */
export function dot(t, status, size = 7) {
  return div().size(size).rounded(size).bg(statusColor(t, status)).flex_none();
}

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** "12s", "4m", "2h" since an epoch-ms time. */
export function ago(since, now = Date.now()) {
  if (!since) return "";
  const s = Math.max(0, Math.round((now - since) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

/** Day phase from the clock: dawn, day, dusk or night. */
export function phase(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 5.5 && h < 8) return "dawn";
  if (h >= 8 && h < 17.5) return "day";
  if (h >= 17.5 && h < 20) return "dusk";
  return "night";
}

/** Pile size shared by the forest (which counts) and the banner (which shows). */
export const PILE_KEY = "antcamp.pile";
export const LOG_KEY = "antcamp.journal";

/** A round portrait: the ant on a sage-mist disc, so it reads on light and night panels alike. */
export function portrait(a, { size = 24, pose = "stand", live = false, ring = null, captain = false } = {}) {
  const scale = size / 46;
  let el = div().size(size).rounded(size).flex_none().relative().overflow_hidden().bg(C.sage);
  if (ring) el = el.border_2().border_color(ring);
  return el.child(div().absolute().left(Math.round(size * 0.02)).top(Math.round(size * 0.06))
    .child(antSprite(a, { scale, pose, live, period: 700, captain })));
}

/**
 * The colony: every agent with a pane, plus the sub-agents they started (`hc run`), which have
 * no pane and so aren't in agents(). A sub-agent belongs to the squad of the agent it descends
 * from (its parent, or its parent's parent...); that agent is a captain. Only live terminals
 * that report a status count: a plain helper program (a dev server) is not an ant.
 *   units: [{ address, status, program, app, pane_name, space, space_name, tab, tab_name,
 *             focused, since, captain (address or null) }]
 *   squads: Map captain address -> its troop units (oldest first)
 */
export function colony(list, terms, focusedTerminal) {
  const units = list.map((a) => ({ ...a, captain: null }));
  const byAgent = new Map(units.map((u) => [u.address, u]));
  const byTerm = new Map((terms ?? []).map((t) => [t.address, t]));
  const squads = new Map();
  for (const t of terms ?? []) {
    if (!t?.address || byAgent.has(t.address) || !t.parent || t.state !== "live" || !t.status) continue;
    // climb to the agent this one descends from
    let p = t.parent, hops = 0;
    while (p && !byAgent.has(p) && hops++ < 16) p = byTerm.get(p)?.parent ?? null;
    const cap = p && byAgent.get(p);
    if (!cap) continue;
    const status = t.status === "error" ? "blocked" : ["working", "blocked", "done", "idle"].includes(t.status) ? t.status : "idle";
    const u = {
      address: t.address, status, program: t.program ?? null, app: t.report?.app ?? null, pane_name: t.name ?? null,
      space: cap.space, space_name: cap.space_name, tab: cap.tab, tab_name: cap.tab_name,
      focused: focusedTerminal === t.address, since: t.status_ms ?? null, captain: cap.address, created: t.created_ms ?? 0,
    };
    if (!squads.has(cap.address)) squads.set(cap.address, []);
    squads.get(cap.address).push(u);
  }
  for (const [, troops] of squads) troops.sort((a, b) => a.created - b.created || a.address.localeCompare(b.address));
  const all = [...units, ...[...squads.values()].flat()];
  nameAll(all.map((u) => u.address));
  return { units: all, squads };
}

/** Mini status ring portraits for a captain's squad (sidebar, pane header). */
export function squadRow(troops, t, { size = 16, max = 6, onClick } = {}) {
  const shown = troops.slice(0, max);
  let row = div().flex().flex_row().items_center().gap(3).flex_none();
  for (const u of shown) {
    let p = portrait(u, { size, ring: statusColor(t, u.status) });
    if (onClick) p = div().id(`sq-${u.address}`).cursor_pointer().tooltip(`${antName(u)} · ${u.program?.name ?? "agent"} · ${statusWord(u.status)}`)
      .on_mouse_down("left", stop).on_click((_e, cx) => { cx.stop_propagation(); onClick(u); }).child(p);
    row = row.child(p);
  }
  if (troops.length > max) row = row.child(div().text_size(10).text_color(t.muted).child(`+${troops.length - max}`));
  return row;
}
