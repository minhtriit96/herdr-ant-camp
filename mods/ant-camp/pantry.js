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
const AGENTS = [["claude", "Claude"], ["codex", "Codex"]];

/**
 * Reads the rations now and then: every 2 minutes while an ant works, else every 10. Run by the
 * banner only, so one copy reads for all.
 */
export function startReading(cx) {
  if (checking()) return;
  let busy = false, last = 0;
  const read = () => {
    busy = true;
    cx.spawn(async () => {
      let data;
      try {
        const r = await exec("node", [`${appHome()}/mods/ant-camp/rations.mjs`], { timeout: 20_000 });
        data = JSON.parse(r.stdout);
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
  if (r.f && r.f.kind !== "stale") parts.push(`${r.label}: ${Math.round(r.f.pct)}% of the week used, ${Math.round(r.f.left)}% left`);
  else if (r.f) parts.push(`${r.label}: the week reset ${when(r.f.resets, now)}; no reading since`);
  else if (r.key === "claude") parts.push("Claude: no weekly reading. Claude Code hands its limits only to its statusline: add Ant Camp's tap (README, \"Claude's rations\")");
  else parts.push(`${r.label}: no weekly reading yet`);
  if (r.five && r.five.resets > now) parts.push(`5-hour window ${Math.round(r.five.pct)}%, resets ${when(r.five.resets, now)}`);
  parts.push(`${tokens(r.tokensToday)} tokens today`);
  if (r.week?.at) parts.push(`read ${when(r.week.at, now)}`);
  return parts.join("\n");
}

/** The clearings' card: one row per agent, what its week has left and what that means. Null until first read. */
export function rationsCard(t, data, now) {
  if (!data) return null;
  if (data.error) {
    return v_flex().mx(10).mb(8).p(8).gap(2).rounded(10).bg(t.surface).border_1().border_color(t.border)
      .tooltip(data.error)
      .child(txt("Rations", 12, t.foreground, 700))
      .child(txt("Rations need Node.js to read.", 11, t.dim, 500));
  }
  const list = rations(data, now);
  if (!list.length) return null;
  const row = (r) => {
    const bar = r.f && r.f.kind !== "stale";
    const left = bar ? Math.round(r.f.left) : null;
    const sub = r.error ? "couldn't read" : r.f ? verdict(r.f, now) : r.key === "claude" ? "no weekly reading" : "no reading yet";
    return v_flex().id(`ration-${r.key}`).gap(3).tooltip(tip(r, now))
      .child(h_flex().gap(6).items_center()
        .child(portrait({ program: { key: r.key } }, { size: 18 }))
        .child(txt(r.label, 12, t.foreground, 600))
        .child(div().flex_1())
        .child(bar ? mono(`${left}% left`, 11, r.lvl ? tone(t, r) : t.muted, 600) : mono(`${tokens(r.tokensToday)} today`, 10, t.dim)))
      .when(bar, (el) => el.child(div().h(6).w_full().rounded(3).bg(t.border).overflow_hidden()
        .child(div().h_full().w(`${Math.max(2, Math.min(100, left))}%`).rounded(3).bg(tone(t, r)))))
      .child(txt(sub, 10, r.lvl === 2 ? t.blocked : t.dim, 500).truncate());
  };
  return v_flex().id("rations").mx(10).mb(8).p(8).gap(7).rounded(10).bg(t.surface).border_1().border_color(t.border)
    .child(h_flex().gap(6).items_center()
      .child(txt("Rations", 12, t.foreground, 700))
      .child(txt("this week", 10, t.dim, 500)))
    .children(list.map(row));
}

/** The forest's bins by the tent: grain as high as the week has left; none without a reading. */
export function larder(w, data, now) {
  const list = rations(data, now).filter((r) => r.f);
  if (!list.length) return [];
  const BW = 22, BH = 26, GAP = 8;
  const x0 = w.larder.x - (list.length * BW + (list.length - 1) * GAP) / 2;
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
