// The banner (top, 52px, drags the window): the camp's sign, where you are, the colony's
// numbers as plaques, the clock with sun or moon, and the window buttons where the system
// draws none.
import { div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, terminals, spaces, focused, theme, run, shared, window as win } from "herdr";
import { ART, PILE_KEY, portrait, colony, motion, phase, stop, zoom } from "./kit.js";
import { txt, head, mono, icon, iconButton, plaque } from "./ui.js";
import { startReading } from "./pantry.js";

export default class Banner {
  init(_p, cx) {
    this.now = new Date();
    this.width = 1200;
    // the banner is always there, so it reads the rations for the clearings and the forest
    startReading(cx);
    cx.timer.every(20_000, (cx) => {
      const d = new Date();
      if (d.getMinutes() !== this.now.getMinutes()) { this.now = d; cx.notify(); }
    });
  }

  render(_cx) {
    const t = theme();
    const { units: all, squads } = colony(agents(), terminals(), focused()?.terminal ?? null);
    const troops = all.length - agents().length;
    const working = all.filter((a) => a.status === "working").length;
    const blocked = all.filter((a) => a.status === "blocked");
    const pile = Number(shared(PILE_KEY) ?? 0) || 0;
    const f = focused();
    const space = spaces().find((s) => s.id === f?.space) ?? spaces().find((s) => s.active);
    const tab = space?.tabs.find((x) => x.id === f?.tab) ?? space?.tabs.find((x) => x.active);
    const w = this.width;
    const wide = w > 1400, mid = w > 900;
    const night = phase(this.now) === "night";
    const hhmm = `${String(this.now.getHours()).padStart(2, "0")}:${String(this.now.getMinutes()).padStart(2, "0")}`;
    const wnd = win();
    const live = motion() === "full";

    // most urgent first: the plaque jumps to the first ant that needs you
    const firstBlocked = blocked.slice().sort((a, b) => (b.since ?? 0) - (a.since ?? 0))[0];

    const brand = h_flex().gap(9).items_center().flex_none()
      .child(image(`${ART}/tent-mini.svg`).w(30).h(26))
      .child(v_flex().gap(0)
        .child(head("HERDR", 17, t.foreground, 700))
        .child(txt("the little ant camp", 11, t.muted, 500).italic()));

    const where = h_flex().gap(6).items_center().min_w(0)
      .child(image(`${ART}/signpost.svg`).w(18).h(20).flex_none())
      .child(txt(space?.name ?? "no clearing yet", 13, t.foreground, 600).truncate())
      .when(Boolean(tab), (el) => el
        .child(txt("›", 13, t.dim, 500))
        .child(icon("trail", 13, t.muted))
        .child(txt(tab.name, 13, t.muted, 500).truncate()));

    const plaques = h_flex().gap(6).items_center().flex_none()
      .child(plaque("p-ants", {
        lead: portrait(null, { size: 20 }),
        value: String(all.length), word: all.length === 1 ? "ant" : "ants",
        tip: troops ? `${all.length - troops} agents and ${troops} in their squads` : "Every agent in the camp",
      }))
      .child(plaque("p-forage", {
        lead: div().size(8).rounded(8).bg(t.working).when(live && working > 0, (e) => e.loop("opacity", { from: 0.35, to: 1, period: 1400 })),
        value: String(working), word: "foraging", tone: working ? t.working : t.muted,
        tip: "Agents at work in their clearings",
      }))
      .child(plaque("p-blocked", {
        lead: image(`${ART}/flag.svg`).w(12).h(17).when(live && blocked.length > 0, (e) => e.loop("opacity", { from: 0.3, to: 1, period: 800 })),
        value: String(blocked.length), word: "need you", tone: blocked.length ? t.blocked : t.muted, pulse: blocked.length > 0,
        tip: blocked.length ? `Go to ${firstBlocked ? `${firstBlocked.space_name} › ${firstBlocked.tab_name}` : "it"}` : "Nobody is waiting on you",
        onClick: firstBlocked ? () => run("agent.focus", { terminal: firstBlocked.address }) : null,
      }))
      .when(mid, (el) => el.child(plaque("p-home", {
        lead: image(`${ART}/leaf.svg`).w(18).h(10),
        value: String(pile), word: "brought home", tone: pile ? t.done : t.muted,
        tip: "Leaves the ants carried back to the tent",
      })));

    const clock = h_flex().gap(6).items_center().flex_none()
      .child(image(`${ART}/${night ? "moon" : "sun"}.svg`).size(18))
      .child(mono(hhmm, 13, t.foreground, 500));

    const motionChip = h_flex().id("motion").gap(4).h(24).px(8).items_center().rounded(12).flex_none().cursor_pointer()
      .text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_mouse_down("left", stop).on_click(() => run("app.settings", { section: "look" }))
      .tooltip("Motion: full, calm or still (Settings > Look)")
      .child(icon("motion", 13)).child(txt(motion(), 11, null, 500));

    const buttons = wnd?.buttons
      ? h_flex().flex_none().gap(2).items_center()
        .child(iconButton("w-min", "min", () => run("window.minimize"), "Minimize", { size: 30 }))
        .child(iconButton("w-max", wnd.maximized ? "restore" : "max", () => run("window.maximize"), wnd.maximized ? "Restore" : "Maximize", { size: 30 }))
        .child(iconButton("w-close", "close", () => run("window.close"), "Close", { danger: true, size: 30 }))
      : null;

    return h_flex().id("banner").size_full().px(14).gap(14).items_center().bg(t.chrome)
      .border_b_1().border_color(t.border)
      .on_size_change((size, cx) => { const w2 = size.width / zoom(); if (Math.abs(w2 - this.width) > 4) { this.width = w2; cx.notify(); } })
      .child(brand)
      .child(div().w(1).h(26).bg(t.border).flex_none())
      .child(where)
      .child(div().flex_1())
      .child(plaques)
      .child(div().flex_1())
      .when(wide, (el) => el.child(txt("Many little ants. One big mission.", 12, t.dim, 500).italic().flex_none()))
      .child(motionChip)
      .child(clock)
      .when(Boolean(buttons), (el) => el.child(div().w(1).h(22).bg(t.border).flex_none()).child(buttons));
  }
}
