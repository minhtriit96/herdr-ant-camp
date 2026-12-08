// The forest (bottom strip): the camp seen from the side. The tent stands in the middle with
// its campfire and leaf pile; each space is a clearing out in the woods, joined to the tent by a
// dotted earth trail. Every agent is an ant, and where it is says what it is doing:
//   working  forages in its space's clearing (legs busy, crumbs flying)
//   blocked  stops in its clearing under a flashing red flag: it needs you
//   done     carries a leaf home along the trail and waits by the pile (sparkling)
//   idle     rests by the campfire (z z z)
// An agent that started sub-agents (`hc run`) is a captain: bigger, caped, holding a standard,
// with its squad (the sub-agents, each showing its own status) marching behind it in single file.
// A troop that finishes holds up its leaf; it takes it to the pile once the squad is home, or
// hands it to the captain if it leaves first (a bundle on the captain's back).
// When a status changes the ant walks there along the trails; working -> idle carries a leaf
// to the pile on the way to the fire. Walking is a native left/top transition per leg; one data
// timer (100 ms) runs only while some ant walks, to start the next leg. Click an ant to focus it,
// a clearing to open its space.
import { div, image, PathBuilder, Background } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, terminals, focused, spaces, run, theme, checking, shared, setShared, nextCommand } from "herdr";
import { ART, C, HEAD, MONO, PILE_KEY, LOG_KEY, antName, antSprite, colony, motion, phase, rng, stop, zoom, ago, statusWord } from "./kit.js";
import { world, slotAround, slotFire, dist, ANT_SCALE, TENT_W, TENT_H } from "./world.js";
import { txt, mono } from "./ui.js";
import { larder, RATIONS_KEY } from "./pantry.js";

const TICK = 100;
const SPEED = 95; // px per second along the trails
const PAUSE = 700; // ms at the pile, putting the leaf down
const FILE_GAP = 320; // ms between troops setting off behind their captain
const SCALE = { ant: ANT_SCALE, captain: 0.94, troop: 0.66 };
const WEAR_KEY = "antcamp.wear";
const LEAVES = ["leaf", "leaf-gold", "leaf", "leaf-rust", "leaf", "leaf-gold"];
// how a leaf pile grows: offsets from the pile's center, bottom row first
const PILE_SPOTS = [[-14, 0], [2, 1], [16, -1], [-6, -5], [9, -6], [-18, -6], [21, -6], [0, -10], [-11, -11], [12, -12],
  [-3, -15], [6, -18], [-24, -1], [27, 0], [-15, -16], [17, -17], [0, -22], [-8, -21]];

const paint = (path, bg) => globalThis.window.paint_path(path, bg);
const home = (spot) => spot && spot.kind !== "clear";


export default class Forest {
  init(_p, cx) {
    this.W = 1200;
    this.H = 270;
    this.mob = new Map(); // address -> { x, y, dir, status, spot, path, role, captain, holding, bundle }
    this.seeded = false;
    this.timer = null;
    this.sig = "";
    this.now = new Date();
    this.pile = 0;
    this.log = [];
    this.wear = {};
    try { this.pile = Number(localStorage.getItem(PILE_KEY) ?? 0) || 0; } catch {}
    try { this.log = JSON.parse(localStorage.getItem(LOG_KEY) ?? "[]"); } catch { this.log = []; }
    try { this.wear = JSON.parse(localStorage.getItem(WEAR_KEY) ?? "{}") ?? {}; } catch { this.wear = {}; }
    if (!checking()) setShared(PILE_KEY, this.pile);
    // palette: "Ant Camp: empty the leaf pile" (mod.json) arrives here as "reset"
    if (!checking()) cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        if (c === "reset") {
          this.pile = 0; this.log = []; this.wear = {};
          try { localStorage.setItem(PILE_KEY, "0"); localStorage.setItem(LOG_KEY, "[]"); localStorage.setItem(WEAR_KEY, "{}"); } catch {}
          setShared(PILE_KEY, 0);
          cx.notify();
        }
      }
    });
    // once a minute: the sky follows the clock, and anthills grow while ants work
    cx.timer.every(60_000, (cx) => {
      const d = new Date();
      const changed = phase(d) !== phase(this.now) || this.hillSig(d.getTime()) !== this.hills;
      this.now = d;
      if (changed) cx.notify();
    });
  }

  // ---------------------------------------------------------------- the journal and the pile

  note(text, tone) {
    this.log = [{ at: Date.now(), text, tone }, ...this.log].slice(0, 4);
    if (checking()) return;
    try { localStorage.setItem(LOG_KEY, JSON.stringify(this.log)); } catch {}
  }

  /** Leaves land on the pile: m's own (if it carried one) plus any bundle it brought. */
  deposit(m, own) {
    const n = (own ? 1 : 0) + (m.bundle ?? 0);
    m.bundle = 0;
    m.holding = false;
    if (n <= 0) return;
    this.pile += n;
    if (m.fromSpace) this.wear[m.fromSpace] = (this.wear[m.fromSpace] ?? 0) + n;
    const from = m.from ?? "the woods";
    this.note(n === 1 ? `${m.name} brought a leaf home from ${from}` : `${m.name} brought ${n} leaves home from ${from}`, "done");
    if (checking()) return;
    try { localStorage.setItem(PILE_KEY, String(this.pile)); localStorage.setItem(WEAR_KEY, JSON.stringify(this.wear)); } catch {}
    setShared(PILE_KEY, this.pile);
  }

  // ---------------------------------------------------------------- where each ant belongs

  /** Target spot for every unit: { kind: clear|fire|pile, space, x, y, face }. Troops follow their captain. */
  spots(units, squads, w) {
    const out = new Map();
    const inClear = new Map(), atFire = [], atPile = [];
    for (const a of units) {
      if (a.captain) continue;
      const c = w.clearings.get(a.space);
      if ((a.status === "working" || a.status === "blocked") && c) {
        if (!inClear.has(c.id)) inClear.set(c.id, []);
        inClear.get(c.id).push(a);
      } else if (a.status === "done") atPile.push(a);
      else atFire.push(a);
    }
    // a squad works, rests and waits beside its captain; it marches in file only on the trail
    const withSquads = (list) => list.flatMap((a) => [a, ...(squads.get(a.address) ?? [])]);
    for (const [id, ants] of inClear) {
      const c = w.clearings.get(id);
      withSquads(ants).forEach((a, k) => out.set(a.address, { kind: "clear", space: id, ...slotAround(c, k, c.rx / 70), face: c }));
    }
    const pileSeats = withSquads(atPile), fireSeats = withSquads(atFire);
    pileSeats.forEach((a, k) => {
      const p = slotAround({ x: w.pile.x + 96, y: w.pile.y + 2 }, k, a.captain ? 0.85 : 1.15);
      out.set(a.address, { kind: "pile", ...p, face: w.pile });
    });
    fireSeats.forEach((a, k) => out.set(a.address, { kind: "fire", ...slotFire(w.fire, k, fireSeats.length), face: w.fire }));
    return out;
  }

  /** The trail points from one spot to another, through the tent's front yard. */
  route(from, to, w, viaPile) {
    const pts = [];
    const sameClear = from.kind === "clear" && to.kind === "clear" && from.space === to.space;
    if (!sameClear) {
      if (from.kind === "clear") pts.push(...(w.clearings.get(from.space)?.trail ?? []).slice().reverse());
      else pts.push(w.front);
      if (viaPile) pts.push({ x: w.pile.x - 18, y: w.pile.y + 10 }, { pause: true });
      if (to.kind === "clear") pts.push(...(w.clearings.get(to.space)?.trail ?? []));
      else if (!viaPile || to.kind !== "pile") pts.push(w.front);
    } else if (viaPile) {
      pts.push({ x: w.pile.x - 18, y: w.pile.y + 10 }, { pause: true });
    }
    pts.push({ x: to.x, y: to.y });
    return pts;
  }

  /**
   * Starts a walk for m from where it is now along pts, after `delay` ms standing.
   * carry: something to put down at the pause (or at the end): its own leaf (own) and/or its bundle.
   */
  walk(m, pts, t, { carry = false, own = false, delay = 0 } = {}) {
    const all = [{ x: m.x, y: m.y }];
    if (delay > 0) all.push({ x: m.x, y: m.y, hold: delay });
    for (const p of pts) {
      if (p.pause) { all.push({ ...all[all.length - 1], hold: 0, pause: true }); continue; }
      if (dist(all[all.length - 1], p) >= 1) all.push(p);
    }
    const times = [t];
    let drop = -1;
    for (let i = 1; i < all.length; i++) {
      if (all[i].pause) { drop = i; times.push(times[i - 1] + PAUSE); }
      else if (all[i].hold) times.push(times[i - 1] + all[i].hold);
      else times.push(times[i - 1] + (dist(all[i - 1], all[i]) / SPEED) * 1000);
    }
    if (all.length < 2) { m.path = null; return; }
    m.path = { pts: all, times, carry, own, drop: carry ? (drop >= 0 ? drop : all.length - 1) : -1, dropped: false };
  }

  /** Where m is at time t: its current leg (or null when standing). */
  at(m, t) {
    const p = m.path;
    if (!p) return null;
    let k = 0;
    while (k < p.times.length - 1 && p.times[k + 1] <= t) k++;
    if (k >= p.pts.length - 1) return { done: true, k };
    const a = p.pts[k], b = p.pts[k + 1];
    const f = Math.min(1, Math.max(0, (t - p.times[k]) / Math.max(1, p.times[k + 1] - p.times[k])));
    return { k, a, b, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, left: Math.max(16, p.times[k + 1] - t), still: Boolean(b.pause || b.hold) };
  }

  /** Advances every walker to time t: finished walks stand, leaves land on the pile. */
  advance(t) {
    let sig = "";
    for (const m of this.mob.values()) {
      if (!m.path) continue;
      const leg = this.at(m, t);
      const p = m.path;
      const reached = leg?.done ? p.pts.length - 1 : leg.k;
      if (p.carry && !p.dropped && reached >= p.drop) { p.dropped = true; this.deposit(m, p.own); }
      if (leg?.done) {
        const end = p.pts[p.pts.length - 1];
        m.x = end.x; m.y = end.y; m.path = null;
        sig += `${m.addr}:end;`;
      } else sig += `${m.addr}:${leg.k};`;
    }
    return sig;
  }

  /** Brings the ants in line with the colony: new ones appear, changed ones set off, gone ones go. */
  sync(units, squads, w, t, still) {
    const want = this.spots(units, squads, w);
    const seen = new Set();
    const squadIndex = new Map();
    for (const [, troops] of squads) troops.forEach((u, k) => squadIndex.set(u.address, k));

    for (const u of units) {
      const s = want.get(u.address);
      if (!s) continue;
      seen.add(u.address);
      const role = u.captain ? "troop" : squads.has(u.address) ? "captain" : "ant";
      const cap = u.captain ? this.mob.get(u.captain) : null;
      const name = antName(u);
      const k = squadIndex.get(u.address) ?? 0;
      let m = this.mob.get(u.address);
      if (!m) {
        m = { addr: u.address, x: s.x, y: s.y, dir: s.face.x >= s.x ? "r" : "l", status: u.status, spot: s, path: null, name,
          role, captain: u.captain, holding: false, bundle: 0, from: u.space_name, fromSpace: u.space };
        this.mob.set(u.address, m);
        if (this.seeded) {
          if (cap) {
            // a new recruit steps out from its captain and takes its place in the file
            this.note(`${name} joined ${cap.name}'s squad`, "working");
            if (!still) { m.x = cap.x; m.y = cap.y; this.walk(m, [{ x: s.x, y: s.y }], t, { delay: 120 * k }); }
          } else this.note(`${name} joined the camp in ${u.space_name}`, "idle");
        }
        continue;
      }
      m.name = name; m.role = role; m.captain = u.captain;
      const prev = m.status;
      const moved = s.kind !== m.spot.kind || s.space !== m.spot.space;
      const finished = prev !== u.status && prev === "working" && (u.status === "done" || u.status === "idle");
      if (prev !== u.status) {
        m.status = u.status;
        const whose = cap ? ` in ${cap.name}'s squad` : "";
        if (u.status === "working" && !cap) this.note(`${name} set off foraging in ${u.space_name}`, "working");
        else if (u.status === "blocked") this.note(`${name}${whose} needs you in ${u.space_name} › ${u.tab_name}`, "blocked");
        else if (u.status === "idle" && prev === "done" && !cap) this.note(`${name} is resting by the fire`, "idle");
        else if (finished && cap) this.note(`${name} finished its part for ${cap.name}`, "done");
      }
      if (finished) { m.from = u.space_name; m.fromSpace = u.space; }

      // where it is right now, even mid-walk
      const leg = this.at(m, t);
      if (leg && !leg.done) { m.x = leg.x; m.y = leg.y; }
      const from = m.path ? { kind: "road", x: m.x, y: m.y } : m.spot;

      if (role === "troop") {
        // a troop back at work still holds its last leaf: the next one goes in a bundle
        if (finished) { if (m.holding) m.bundle = (m.bundle ?? 0) + 1; else m.holding = true; }
        const goPile = m.holding && home(s);
        if (still) {
          if (goPile) this.deposit(m, true);
          // measured from where it stands, not its old spot: a resize cuts walks short
          if (moved || goPile || dist(s, m) > 1) { m.x = s.x; m.y = s.y; m.path = null; }
        } else if (goPile && (moved || finished)) {
          this.walk(m, this.route(from, s, w, s.kind !== "pile"), t, { carry: true, own: true, delay: moved ? FILE_GAP * (k + 1) : 0 });
        } else if (moved) {
          this.walk(m, this.route(from, s, w, false), t, { delay: FILE_GAP * (k + 1) });
        } else if (dist(s, m.spot) > 1) {
          this.walk(m, [{ x: s.x, y: s.y }], t, {});
        }
        m.spot = s;
        continue;
      }

      // ants and captains: a leaf comes home when work ends, and a captain's bundle with it
      const bringing = finished || (m.bundle > 0 && home(s) && moved);
      if (still) {
        if (bringing) this.deposit(m, finished);
        if (moved || bringing || dist(s, m) > 1) { m.x = s.x; m.y = s.y; m.path = null; }
      } else if (moved || bringing) {
        const viaPile = bringing && s.kind !== "pile";
        this.walk(m, this.route(from, s, w, viaPile), t, { carry: bringing, own: finished });
      } else if (dist(s, m.spot) > 1) {
        this.walk(m, [{ x: s.x, y: s.y }], t, {});
      }
      m.spot = s;
    }

    for (const [addr, m] of this.mob) {
      if (seen.has(addr)) continue;
      this.mob.delete(addr);
      if (!this.seeded) continue;
      const cap = m.captain ? this.mob.get(m.captain) : null;
      const leafInHand = m.holding || (m.path?.carry && !m.path.dropped && m.path.own);
      const leaves = (leafInHand ? 1 : 0) + (m.bundle ?? 0);
      if (cap && leaves > 0) {
        // a troop leaving with its leaves hands them to the captain
        cap.bundle = (cap.bundle ?? 0) + leaves;
        cap.fromSpace = cap.fromSpace ?? m.fromSpace;
        cap.from = cap.from ?? m.from;
        this.note(leaves === 1 ? `${m.name} handed its leaf to ${cap.name}` : `${m.name} handed ${leaves} leaves to ${cap.name}`, "done");
        if (home(cap.spot) && !cap.path) this.deposit(cap, false);
      } else if (cap) this.note(`${m.name} went back to the nest`, "idle");
      else this.note(`${m.name} left the camp`, "idle");
    }
    this.seeded = true;
  }

  /** The walk timer: on while someone walks, re-rendering only when a leg changes. */
  tick(cx, need) {
    if (need && !this.timer) {
      this.timer = cx.timer.every(TICK, (cx) => {
        const s = this.advance(Date.now());
        if (s !== this.sig) { this.sig = s; cx.notify(); }
      });
    } else if (!need && this.timer) { this.timer.cancel(); this.timer = null; }
  }

  /** Anthill sizes per clearing: how long its longest-working ant has been at it. */
  hillStages(units, t) {
    const out = new Map();
    for (const u of units) {
      if (u.status !== "working" || u.captain) continue;
      const mins = u.since ? (t - u.since) / 60_000 : 0;
      const stage = mins >= 15 ? 2 : mins >= 3 ? 1 : 0;
      out.set(u.space, Math.max(out.get(u.space) ?? 0, stage));
    }
    return out;
  }

  hillSig(t) {
    return [...this.hillStages(agents(), t)].map(([k, v]) => `${k}:${v}`).join(",");
  }

  // ---------------------------------------------------------------- drawing

  scenery(w) {
    const r = rng(`scenery-${Math.round(w.W / 40)}`);
    const els = [];
    // the far tree line
    for (let x = -10; x < w.W + 20; x += 26 + r() * 20) {
      const s = 0.7 + r() * 0.5;
      els.push(image(`${ART}/pine-far.svg`).absolute().left(Math.round(x)).top(Math.round(w.groundTop - 62 * s + 6)).w(Math.round(40 * s)).h(Math.round(70 * s)));
    }
    // the near woods at both ends
    const near = (x, kind, s) => {
      const [iw, ih] = kind === "oak" ? [70, 84] : [56, 96];
      els.push(image(`${ART}/${kind}.svg`).absolute().left(Math.round(x)).top(Math.round(w.groundTop + 34 - ih * s)).w(Math.round(iw * s)).h(Math.round(ih * s)));
    };
    near(-18, "pine", 1.1); near(30, "oak", 0.9); near(w.W - 60, "pine", 1.15); near(w.W - 110, "oak", 0.8);
    // ground life, kept off the tent and the clearings
    const busy = (x, y) => Math.abs(x - w.cx) < 110 && y < w.tentBottom + 40
      || [...w.clearings.values()].some((c) => Math.abs(x - c.x) < c.rx + 10 && Math.abs(y - c.y) < c.ry + 14);
    const kinds = [["grass", 20, 14], ["grass-dark", 20, 14], ["grass", 20, 14], ["flower", 12, 16], ["stone", 20, 12], ["fern", 26, 20], ["mushroom", 16, 16], ["acorn", 12, 14], ["bush", 46, 24]];
    const n = Math.round(w.W / 26);
    for (let i = 0; i < n; i++) {
      const x = r() * w.W, y = w.groundTop + 14 + r() * (w.H - w.groundTop - 24);
      const [k, iw, ih] = kinds[Math.floor(r() * kinds.length)];
      if (busy(x, y)) continue;
      els.push(image(`${ART}/${k}.svg`).absolute().left(Math.round(x - iw / 2)).top(Math.round(y - ih)).w(iw).h(ih));
    }
    return els;
  }

  trails(w) {
    // the trails as wide earth bands with a dotted centre line
    const band = PathBuilder.stroke(10), dots = PathBuilder.stroke(2.2).dash_array([2, 7]);
    const line = (b, pts) => { b.move_to(pts[0].x, pts[0].y); for (const p of pts.slice(1)) b.line_to(p.x, p.y); };
    const yard = [[w.fire, w.front], [w.front, { x: w.pile.x - 10, y: w.pile.y + 8 }], [w.hub, w.front]];
    for (const c of w.clearings.values()) { line(band, c.trail); line(dots, c.trail); }
    for (const [a, b] of yard) { line(band, [a, b]); line(dots, [a, b]); }
    const els = [
      paint(band.build(), C.trail).absolute().left(0).top(0).size_full(),
      paint(dots.build(), C.trailDot).absolute().left(0).top(0).size_full(),
    ];
    // footprints: a trail that brought more leaves home is more worn
    for (const c of w.clearings.values()) {
      const n = Math.min(14, this.wear[c.id] ?? 0);
      const pts = c.trail;
      for (let i = 0; i < n; i++) {
        const f = ((i + 0.5) / 14) * (pts.length - 1);
        const j = Math.min(pts.length - 2, Math.floor(f)), u = f - j;
        const a = pts[j], b = pts[j + 1];
        const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u;
        const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
        const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
        const side = i % 2 ? 3.2 : -3.2;
        els.push(div().absolute().left(Math.round(x + nx * side - 1)).top(Math.round(y + ny * side - 1)).size(2).rounded(2).bg("#7E654A"));
      }
    }
    return els;
  }

  clearing(c, t, live, focusedSpace, stage) {
    const ell = (rx, ry) => PathBuilder.fill().move_to(c.x - rx, c.y).arc_to(rx, ry, 0, false, false, c.x + rx, c.y).arc_to(rx, ry, 0, false, false, c.x - rx, c.y).close().build();
    const status = c.space.status;
    const tone = status === "blocked" ? t.blocked : status === "done" ? t.done : status === "working" ? t.working : null;
    const label = c.name.length > 18 ? `${c.name.slice(0, 17)}…` : c.name;
    const els = [
      paint(ell(c.rx + 4, c.ry + 3), C.groundDark).absolute().left(0).top(0).size_full(),
      paint(ell(c.rx, c.ry), c.space.active ? "#F3EBD8" : "#EDE3CD").absolute().left(0).top(0).size_full(),
      image(`${ART}/mushroom.svg`).absolute().left(Math.round(c.x + c.rx - 14)).top(Math.round(c.y + 2)).size(13),
      image(`${ART}/grass.svg`).absolute().left(Math.round(c.x - c.rx - 6)).top(Math.round(c.y - 10)).w(18).h(12),
    ];
    if (stage !== undefined) {
      // the anthill grows with the work: small, then bigger after 3 minutes, full after 15
      const hw = [26, 36, 46][stage], hh = Math.round(hw * 26 / 48);
      const out = c.side === "right" ? 1 : -1;
      els.push(div().id(`hill-${c.id}`).absolute().left(Math.round(c.x - out * c.rx * 0.45 - hw / 2)).top(Math.round(c.y - 9 - hh)).w(hw).h(hh)
        .tooltip(["An anthill rising: work has just begun", "The anthill grows: a few minutes of work", "A proper anthill: a long stretch of work"][stage])
        .child(image(`${ART}/anthill.svg`).w(hw).h(hh)));
    }
    els.push(
      // the signpost with the space's name
      div().id(`clear-${c.id}`).absolute().left(Math.round(c.x + c.rx - 18))
        .top(Math.round(c.y - c.ry - 30)).cursor_pointer()
        .on_mouse_down("left", stop).on_click(() => run("space.select", { id: c.id }))
        .tooltip(`${c.name}: open this clearing`)
        .child(v_flex().items_start()
          .child(h_flex().h(18).px(7).gap(5).items_center().rounded(4).bg(C.earth).border_1().border_color(focusedSpace === c.id ? C.honey : C.earthDark)
            .when(Boolean(tone), (e) => e.child(div().size(6).rounded(6).bg(tone).when(live && status === "blocked", (d) => d.loop("opacity", { from: 0.2, to: 1, period: 800 }))))
            .child(txt(label, 11, C.oat, 700, HEAD)))
          .child(div().mx(8).w(3).h(16).bg(C.earthDark))));
    return els;
  }

  tent(w, night, live, count) {
    const x = w.cx - TENT_W / 2, y = w.tentBottom - TENT_H + 8;
    const els = [];
    // the door's glow (stronger at night), the tent, the lantern
    els.push(div().absolute().left(w.cx - 46).top(w.tentBottom - 74).w(92).h(80).rounded(46).bg(night ? "#F6D89666" : "#F6D89633")
      .when(live && night, (e) => e.loop("opacity", { from: 0.6, to: 1, period: 2600 })));
    els.push(div().id("tent").absolute().left(Math.round(x)).top(Math.round(y)).w(TENT_W).h(TENT_H)
      .tooltip(`Camp HQ: ${count} ${count === 1 ? "ant" : "ants"} in the colony`)
      .child(image(`${ART}/tent.svg`).w(TENT_W).h(TENT_H)));
    els.push(image(`${ART}/lantern.svg`).absolute().left(w.cx + 34).top(w.tentBottom - 86).w(14).h(22));
    els.push(div().absolute().left(w.cx + 31).top(w.tentBottom - 80).size(20).rounded(20).bg("#FFE6A833")
      .when(live, (e) => e.loop("opacity", { from: 0.5, to: 1, period: 1900 })));
    // the sign
    const sx = w.cx - 158, sy = w.tentBottom - 74;
    els.push(div().absolute().left(sx).top(sy).w(96).h(44)
      .child(image(`${ART}/sign.svg`).absolute().left(0).top(0).w(96).h(44))
      .child(h_flex().absolute().left(0).top(2).w(96).h(22).items_center().justify_center()
        .child(txt("HERDR", 13, C.oat, 700, HEAD))));
    return els;
  }

  campfire(w, live, night, resting) {
    const f = w.fire;
    // the more ants resting round it, the warmer the glow
    const warm = Math.min(resting, 5);
    const gw = 80 + warm * 14, gh = 56 + warm * 6;
    const glow = night ? ["#F2B66A40", "#F2B66A4D", "#F2B66A59", "#F2B66A66", "#F2B66A73", "#F2B66A80"][warm] : ["#F2B66A22", "#F2B66A2B", "#F2B66A33", "#F2B66A3C", "#F2B66A44", "#F2B66A4D"][warm];
    return [
      div().absolute().left(f.x - gw / 2).top(f.y - 34 - warm * 3).w(gw).h(gh).rounded(gh / 2).bg(glow)
        .when(live, (e) => e.loop("opacity", { from: 0.55, to: 1, period: 1300 })),
      image(`${ART}/fire-logs.svg`).absolute().left(f.x - 22).top(f.y - 14).w(44).h(22),
      image(`${ART}/flame-a.svg`).absolute().left(f.x - 13).top(f.y - 36).w(26).h(30)
        .when(live, (e) => e.loop("opacity", { from: 0.25, to: 1, period: 520 })),
      image(`${ART}/flame-b.svg`).absolute().left(f.x - 13).top(f.y - 36).w(26).h(30)
        .when(live, (e) => e.loop("opacity", { from: 1, to: 0.25, period: 520 })).when(!live, (e) => e.opacity(0)),
    ];
  }

  leafPile(w) {
    const n = Math.min(this.pile, PILE_SPOTS.length);
    const p = w.pile;
    const els = n ? [div().absolute().left(p.x - 34).top(p.y - 2).w(68).h(10).rounded(10).bg("#00000014")] : [];
    for (let i = 0; i < n; i++) {
      const [dx, dy] = PILE_SPOTS[i];
      els.push(image(`${ART}/${LEAVES[(i * 7) % LEAVES.length]}.svg`).absolute().left(p.x + dx - 11).top(p.y + dy - 8).w(22).h(12));
    }
    els.push(div().id("pile").absolute().left(p.x - 30).top(p.y + 12).w(60).h(18).flex().items_center().justify_center().rounded(9)
      .bg("#F4EFE4E6").border_1().border_color(C.earth)
      .tooltip("Leaves brought home: one for every job an ant finished")
      .child(txt(`${this.pile} ${this.pile === 1 ? "leaf" : "leaves"}`, 10, C.ink, 700)));
    return els;
  }

  ant(m, a, squad, live, calm, now) {
    const leg = this.at(m, now);
    const walking = Boolean(leg && !leg.done);
    const stepping = walking && !leg.still;
    const x = walking ? leg.b.x : m.x, y = walking ? leg.b.y : m.y;
    if (stepping && Math.abs(leg.b.x - leg.a.x) > 0.5) m.dir = leg.b.x > leg.a.x ? "r" : "l";
    if (!walking) m.dir = m.spot.face.x >= m.x ? "r" : "l";
    const st = a.status;
    const S = SCALE[m.role] ?? ANT_SCALE;
    const captain = m.role === "captain";
    const leaf = walking ? (m.path.carry && m.path.own && !m.path.dropped && leg.k + 1 <= m.path.drop && !leg.still) : m.holding;
    const bundle = m.bundle > 0 && !(walking && m.path.dropped) ? m.bundle : 0;
    const pose = stepping ? "walk" : st === "working" ? "work" : "stand";
    const aw = 44 * S, ah = 40 * S;
    const dur = walking ? leg.left : 16;
    const head = -ah + 2;
    const resting = !walking;

    let el = div().id(`ant-${a.address}`).absolute().left(Math.round(x)).top(Math.round(y)).w(0).h(0)
      // declared on every render: GPUI only animates changes made after the transition exists
      .transition("left", { duration: dur, easing: "linear" }).transition("top", { duration: dur, easing: "linear" });

    const ring = Math.round(aw * 0.55);
    if (a.focused) el = el.child(div().absolute().left(-ring).top(-6).w(ring * 2).h(12).rounded(12).border_2().border_color(C.honey).bg("#E7BF7933"));
    if (st === "blocked" && resting) el = el.child(div().absolute().left(-ring + 2).top(-5).w(ring * 2 - 4).h(10).rounded(10).border_1().border_color(C.flag)
      .when(live, (e) => e.loop("opacity", { from: 0.2, to: 1, period: 800 })));

    el = el.child(div().absolute().left(-aw / 2).top(-ah)
      .when(live && pose === "work", (e) => e.loop("top", { from: -ah, to: -ah - 1.5, period: 600 }))
      .when(live && pose === "walk", (e) => e.loop("top", { from: -ah, to: -ah - 1.2, period: 240 }))
      .child(antSprite(a, { pose, dir: m.dir, carry: leaf, scale: S, live: live || (calm && pose === "walk"), period: pose === "walk" ? 240 : 600, captain, bundle })));

    if (resting && live && st === "working") {
      // crumbs kicked up by the work
      const side = m.dir === "r" ? 1 : -1;
      el = el.child(image(`${ART}/crumb.svg`).absolute().left(side * 14 * S / 0.8).top(-6).size(4).loop("top", { from: -4, to: -14, period: 700 }).loop("opacity", { from: 1, to: 0, period: 700 }));
      el = el.child(image(`${ART}/crumb.svg`).absolute().left(side * 18 * S / 0.8).top(-6).size(3).loop("top", { from: -2, to: -11, period: 900 }).loop("opacity", { from: 0, to: 1, period: 900 }));
    }
    if (st === "blocked" && resting) {
      el = el.child(image(`${ART}/flag.svg`).absolute().left(m.dir === "r" ? -aw / 2 - 2 : aw / 2 - 11).top(head - 18).w(13).h(19)
        .when(live, (e) => e.loop("opacity", { from: 0.25, to: 1, period: 700 })));
      el = el.child(h_flex().absolute().left(m.dir === "r" ? 4 : -66).top(head - 16).h(16).px(5).items_center().rounded(8).bg(C.flag)
        .child(txt("needs you", 10, "#FFF6EA", 700)));
    }
    if (resting && (st === "done" || (m.role === "troop" && m.holding))) {
      el = el.child(image(`${ART}/spark.svg`).absolute().left(-5).top(head - (leaf ? 22 : 12)).size(10)
        .when(live, (e) => e.loop("opacity", { from: 0.4, to: 1, period: 1100 })));
    }
    if (st === "idle" && resting && !m.holding) {
      el = el.child(txt("z", 10, C.earth, 700, MONO).absolute().left(m.dir === "r" ? 10 : -14).top(head - 2)
        .when(live, (e) => e.loop("top", { from: head + 2, to: head - 12, period: 2600 }).loop("opacity", { from: 1, to: 0, period: 2600 })));
    }
    if (captain) {
      // the captain's name plate: always shown, with the size of its squad
      el = el.child(h_flex().absolute().left(-44).top(3).w(88).justify_center()
        .child(h_flex().h(15).px(6).gap(3).items_center().rounded(8).bg(a.focused ? C.honey : "#F4EFE4E6").border_1().border_color(C.earth)
          .child(txt(m.name, 10, C.ink, 700))
          .child(txt(`· ${squad.length}`, 9, "#6F5940", 600))));
    } else if (a.focused || (st === "blocked" && resting)) {
      el = el.child(txt(m.name, 10, C.ink, 700).absolute().left(-30).top(2).w(60).text_center());
    }
    // the hit box
    const where = `${a.space_name ?? ""} › ${a.tab_name ?? ""}`;
    const who = captain ? `Captain ${m.name}, ${squad.length} in the squad` : m.role === "troop" ? `${m.name}, in ${this.mob.get(m.captain)?.name ?? "a"}'s squad` : m.name;
    el = el.child(div().id(`hit-${a.address}`).absolute().left(-aw / 2).top(-ah).w(aw).h(ah).cursor_pointer()
      .tooltip(`${who} · ${a.program?.name ?? "agent"} · ${statusWord(st)}${a.since ? ` for ${ago(a.since)}` : ""} · ${where}`)
      .on_mouse_down("left", stop)
      .on_click((_e, cx) => { cx.stop_propagation(); run("agent.focus", { terminal: a.address }); }));
    return el;
  }

  journal() {
    if (!this.log.length) return null;
    const tone = { working: C.moss, blocked: C.flag, done: "#B98A2E", idle: C.earth };
    return v_flex().absolute().left(12).top(this.H - 12 - (22 + this.log.length * 16)).w(260).px(10).py(6).gap(2).rounded(8)
      .bg("#F4EFE4EB").border_1().border_color(C.earth)
      .child(txt("Camp journal", 11, C.ink, 700, HEAD))
      .children(this.log.map((e) => h_flex().gap(5).items_center().h(14)
        .child(div().size(5).rounded(5).bg(tone[e.tone] ?? C.earth).flex_none())
        .child(txt(e.text, 10, C.ink, 500).truncate().min_w(0).flex_1())
        .child(mono(ago(e.at), 9, C.earth).flex_none())));
  }

  render(cx) {
    const t = theme();
    const ms = motion();
    const live = ms === "full", calm = ms === "calm", still = ms === "still";
    const now = Date.now();
    const sp = spaces();
    const list = agents();
    const { units, squads } = colony(list, terminals(), focused()?.terminal ?? null);
    const w = world(this.W, this.H, sp);
    const ph = phase(this.now);
    const night = ph === "night";

    if (!checking()) this.advance(now);
    // a resized forest moves every spot: ants take their new places at once instead of walking there
    const size = `${this.W}x${this.H}`;
    const resized = this.size !== undefined && this.size !== size;
    this.size = size;
    if (resized) for (const m of this.mob.values()) { if (m.path?.carry && !m.path.dropped) this.deposit(m, m.path.own); m.path = null; }
    this.sync(units, squads, w, now, still || checking() || resized);
    const walking = [...this.mob.values()].some((m) => m.path);
    this.tick(cx, walking && !checking());
    const stages = this.hillStages(list, now);
    this.hills = [...stages].map(([k, v]) => `${k}:${v}`).join(",");

    const focusedSpace = sp.find((s) => s.active)?.id;
    const byAddr = new Map(units.map((a) => [a.address, a]));
    const ants = [...this.mob.values()].filter((m) => byAddr.has(m.addr))
      .map((m) => ({ m, y: m.path ? (this.at(m, now)?.b?.y ?? m.y) : m.y }))
      .sort((p, q) => p.y - q.y);
    const resting = [...this.mob.values()].filter((m) => m.spot.kind === "fire" && !m.path).length;

    const sky = { dawn: ["#F3E2C8", "#DCE3D1"], day: ["#E4EBDC", "#DCE3D1"], dusk: ["#EFC9A4", "#D8C9B8"], night: ["#1F2A2C", "#2B3631"] }[ph];
    const ground = night ? "#4C5241" : ph === "dusk" ? "#DCCDB0" : C.ground;
    const rect = () => PathBuilder.fill().move_to("0%", "0%").line_to("100%", "0%").line_to("100%", "100%").line_to("0%", "100%").close().build();

    const scene = div().id("forest").size_full().relative().overflow_hidden().bg(ground)
      .on_size_change((size, cx) => {
        const W = Math.round(size.width / zoom()), H = Math.round(size.height / zoom());
        if (W !== this.W || H !== this.H) { this.W = W; this.H = H; cx.notify(); }
      })
      // sky and ground
      .child(div().absolute().left(0).top(0).w_full().h(w.groundTop + 4).child(paint(rect(), Background.linear_gradient(180, sky[0], sky[1])).absolute().left(0).top(0).size_full()))
      .when(night, (el) => el.children(Array.from({ length: 14 }, (_, i) => {
        const r = rng(`star-${i}`);
        return div().absolute().left(Math.round(r() * this.W)).top(Math.round(4 + r() * 34)).size(2).rounded(2).bg("#F4EFE4")
          .when(live, (e) => e.loop("opacity", { from: 0.3, to: 1, period: 1800 + i * 170 }));
      })))
      .child(image(`${ART}/${night ? "moon" : "sun"}.svg`).absolute().left(this.W - 150).top(8).size(22))
      .child(div().absolute().left(0).top(w.groundTop).w_full().h(3).bg(night ? "#3E4536" : C.groundDark))
      .children(this.scenery(w))
      .children(this.trails(w))
      .children([...w.clearings.values()].flatMap((c) => this.clearing(c, t, live, focusedSpace, stages.get(c.id))))
      .children(this.tent(w, night, live, units.length))
      .children(this.campfire(w, live, night, resting))
      .children(larder(w, shared(RATIONS_KEY), now))
      .children(this.leafPile(w))
      // dusk and night dim the woods; the ants and their marks stay readable on top
      .when(ph === "dusk", (el) => el.child(div().absolute().left(0).top(0).size_full().bg("#C77D591A")))
      .when(night, (el) => el.child(div().absolute().left(0).top(0).size_full().bg("#0E15123D")))
      .when(night && live, (el) => el.children(Array.from({ length: 7 }, (_, i) => {
        const r = rng(`fly-${i}`);
        const x = Math.round(r() * this.W), y = Math.round(w.groundTop + 20 + r() * (this.H - w.groundTop - 40));
        return image(`${ART}/firefly.svg`).absolute().left(x).top(y).size(7)
          .loop("top", { from: y, to: y - 14, period: 3000 + i * 410 }).loop("opacity", { from: 0.1, to: 1, period: 1700 + i * 230 });
      })))
      .children(ants.map(({ m }) => this.ant(m, byAddr.get(m.addr), squads.get(m.addr) ?? [], live, calm, now)));

    const empty = units.length === 0
      ? h_flex().absolute().left(12).top(w.groundTop + 12).h(24).px(10).gap(6).items_center().rounded(12)
        .bg("#F4EFE4E6").border_1().border_color(C.earth)
        .child(txt("No ants yet. Start an agent on a trail and it will join the camp.", 11, C.ink, 500))
      : null;
    const j = this.journal();
    return scene.when(Boolean(empty), (el) => el.child(empty)).when(Boolean(j) && this.W >= 760, (el) => el.child(j));
  }
}
