// The camp's rations: each agent's weekly limit as food in store. The banner reads them (it is
// always there) with rations.mjs and shares what it read under RATIONS_KEY; the clearings show a
// card of them and the forest a bin of grain per agent by the tent, as full as the week has left.
// Only real readings: an agent without one says so, it never gets a guessed bar.
import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { exec, appHome, checking, setShared, agents } from "herdr";
import { C, portrait } from "./kit.js";
import { txt, mono } from "./ui.js";
import { forecast, verdict, level, tokens, when } from "./ration-math.js";

export const RATIONS_KEY = "antcamp.rations";
const AGENTS = [["claude", "Claude"], ["codex", "Codex"], ["agy", "Antigravity"]];
const AGY_EVERY = 600_000; // `agy usage` asks Google: at most every 10 minutes

/**
 * Reads the rations now and then: every 2 minutes while an ant works, else every 10. Run by the
 * banner only, so one copy reads for all. Antigravity is asked at most every 10 minutes; in
 * between, its last reading stays.
 */
export function startReading(cx) {
  if (checking()) return;
  let busy = false, last = 0, lastAgy = 0, agy;
  const read = () => {
    busy = true;
    cx.spawn(async () => {
      let data;
      try {
        const askAgy = Date.now() - lastAgy >= AGY_EVERY;
        const args = [`${appHome()}/mods/ant-camp/rations.mjs`, ...(askAgy ? ["--agy"] : [])];
        const r = await exec("node", args, { timeout: 45_000 });
        data = JSON.parse(r.stdout);
        if (askAgy) { lastAgy = Date.now(); agy = data.agy; } else data.agy = agy;
      } catch (e) {
        data = { v: 1, at: Date.now(), error: String(e?.message ?? e).slice(0, 120) };
      }
      setShared(RATIONS_KEY, data);
      busy = false;
      last = Date.now();
    });
  };
  read();
  cx.timer.every(30_000, () => {
    const working = agents().some((a) => a.status === "working");
    if (!busy && Date.now() - last >= (working ? 120_000 : 600_000)) read();
  });
}

/** Each agent used on this machine: { key, label, week, five, tokensToday, f, lvl, error }. */
export function rations(data, now) {
  if (!data || data.error) return [];
  return AGENTS.filter(([k]) => data[k]).map(([key, label]) => {
    const a = data[key];
    const f = forecast(a.week, now);
    return { key, label, ...a, f, lvl: level(f) };
  });
}

const tone = (t, r) => r.lvl === 2 ? t.blocked : r.lvl === 1 ? C.honey : C.moss;

function tip(r, now) {
  const parts = [];
  if (r.error) return `${r.label}: couldn't read (${r.error})`;
  const who = r.group ? `${r.label} (${r.group})` : r.label;
  if (r.f && r.f.kind !== "stale") parts.push(`${who}: ${Math.round(r.f.pct)}% of the week used, ${Math.round(r.f.left)}% left`);
  else if (r.f) parts.push(`${r.label}: the week reset ${when(r.f.resets, now)}; no reading since`);
  else if (r.key === "claude") parts.push("Claude: no weekly reading. Claude Code hands its limits only to its statusline: add Ant Camp's tap (README, \"Claude's rations\")");
  else if (r.key === "agy") parts.push("Antigravity: no model group used this week");
  else parts.push(`${r.label}: no weekly reading yet`);
  if (r.five && r.five.resets > now) parts.push(`5-hour window ${Math.round(r.five.pct)}%, resets ${when(r.five.resets, now)}`);
  // the others: Antigravity's model groups, or Claude's other accounts (config folders)
  for (const g of r.groups ?? []) {
    if (g.name === r.group) continue;
    if (g.week && g.week.resets > now) parts.push(`${g.name}: ${Math.round(100 - g.week.pct)}% of the week left`);
    else if (g.week) parts.push(`${g.name}: the week reset ${when(g.week.resets, now)}; no reading since`);
    else parts.push(`${g.name}: ${r.key === "agy" ? "not used this week" : "no weekly reading"}`);
  }
  if (r.tokensToday != null) parts.push(`${tokens(r.tokensToday)} tokens today`);
  if (r.week?.at) parts.push(`read ${when(r.week.at, now)}`);
  return parts.join("\n");
}

/**
 * The clearings' card, kept small so the clearings keep their room: one line per agent (its
 * face, name, a bar of what its week has left and the share), and the verdict under it only when
 * the week runs short. The rest is in the hover. Null until the first reading.
 */
export function rationsCard(t, data, now) {
  if (!data) return null;
  const frame = () => v_flex().id("rations").mx(10).mb(8).px(8).py(7).gap(6).rounded(10).bg(t.surface).border_1().border_color(t.border);
  if (data.error) {
    return frame().tooltip(`Rations: couldn't run node (${data.error})`)
      .child(txt("Rations need Node.js to read.", 11, t.dim, 500));
  }
  const list = rations(data, now);
  if (!list.length) return null;
  const nameW = list.some((r) => r.key === "agy") ? 64 : 42;
  const row = (r) => {
    const bar = r.f && r.f.kind !== "stale";
    const left = bar ? Math.round(r.f.left) : null;
    const quiet = r.error ? "couldn't read" : r.f ? "no reading since reset" : "no weekly reading";
    return v_flex().id(`ration-${r.key}`).gap(2).tooltip(`Rations this week\n${tip(r, now)}${r.f ? `\n${verdict(r.f, now)}` : ""}`)
      .child(h_flex().gap(6).items_center().h(18)
        .child(portrait({ program: { key: r.key } }, { size: 16 }))
        .child(txt(r.label, 11, t.foreground, 600).w(nameW).flex_none())
        .when(bar, (el) => el
          .child(div().flex_1().h(5).rounded(3).bg(t.border).overflow_hidden()
            .child(div().h_full().w(`${Math.max(2, Math.min(100, left))}%`).rounded(3).bg(tone(t, r))))
          .child(mono(`${left}%`, 10, r.lvl ? tone(t, r) : t.muted, 600).w(30).flex_none().text_right()))
        .when(!bar, (el) => el
          .child(txt(quiet, 10, t.dim, 500).flex_1().min_w(0).truncate())
          .when(r.tokensToday != null, (e) => e.child(mono(`${tokens(r.tokensToday)} today`, 9, t.dim).flex_none()))))
      .when(r.lvl === 2, (el) => el.child(txt(verdict(r.f, now), 10, t.blocked, 600).pl(22).truncate()));
  };
  return frame().children(list.map(row));
}

/** The forest's bins by the tent: grain as high as the week has left; none without a reading. */
export function larder(w, data, now) {
  const list = rations(data, now).filter((r) => r.f);
  if (!list.length) return [];
  const BW = 22, BH = 26, GAP = 8;
  // the row starts clear of the tent's guy rope and grows to the right
  const x0 = w.larder.x - 26;
  const top = w.larder.y - BH;
  const els = [div().absolute().left(x0 - 6).top(w.larder.y - 4).w(list.length * (BW + GAP) + 4).h(9).rounded(9).bg("#00000014")];
  list.forEach((r, i) => {
    const x = Math.round(x0 + i * (BW + GAP));
    const stale = r.f.kind === "stale";
    const fill = stale ? 0 : Math.round((BH - 4) * Math.max(0, r.f.left) / 100);
    const grain = r.lvl === 2 ? C.terra : r.lvl === 1 ? "#D9A752" : C.honey;
    els.push(div().id(`bin-${r.key}`).absolute().left(x).top(top).w(BW).h(BH).rounded_b(5).rounded_t(2)
      .bg("#EADFC8").border_2().border_color(C.earth).overflow_hidden().tooltip(tip(r, now))
      .child(div().absolute().left(0).right(0).bottom(0).h(fill).bg(grain))
      // a few seeds on top of the grain
      .when(fill > 3, (e) => e.children([4, 9, 13].map((sx, k) => div().absolute().left(sx).top(BH - 4 - fill - (k % 2)).w(3).h(2).rounded(2).bg("#B98A2E"))))
      .child(div().absolute().left(0).right(0).top(Math.round(BH / 3)).h(1).bg("#6F594055"))
      .child(div().absolute().left(0).right(0).top(Math.round(BH * 2 / 3)).h(1).bg("#6F594055")));
    // its ant's face on the lid, and how much is left
    els.push(div().absolute().left(x + BW / 2 - 8).top(top - 17).child(portrait({ program: { key: r.key } }, { size: 16 })));
    els.push(h_flex().absolute().left(x - 6).top(w.larder.y + 3).w(BW + 12).justify_center()
      .child(mono(stale ? "?" : `${Math.round(r.f.left)}%`, 9, r.lvl === 2 ? C.flag : C.ink, 700)));
  });
  return els;
}
