// The clearings (left sidebar): each space is a clearing with its signpost, each tab a trail
// leading out of it with the ants that work there. Click a clearing to go there, a trail to open
// it, an ant to focus it. New trail / new clearing at the bottom.
import { div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, terminals, focused, spaces, theme, run, shared } from "herdr";
import { ART, RANK, portrait, colony, squadRow, antName, kindOf, KIND_LABEL, motion, statusColor, statusWord, stop, ago } from "./kit.js";
import { txt, head, mono, icon } from "./ui.js";
import { rationsCard, RATIONS_KEY } from "./pantry.js";

export default class Clearings {
  init(_p, cx) {
    this.now = Date.now();
    // only the "4m" ages need a clock; once a minute is enough
    cx.timer.every(60_000, (cx) => { this.now = Date.now(); cx.notify(); });
  }

  antChip(a, t, live) {
    const st = a.status;
    const squad = this.squads?.get(a.address) ?? [];
    const chip = h_flex().id(`ant-${a.address}`).gap(5).h(24).pl(2).pr(7).items_center().rounded(12).flex_none()
      .bg(a.focused ? t.selected : t.surface).border_1().border_color(st === "blocked" ? t.blocked : a.focused ? t.accent : t.border)
      .cursor_pointer().hover((s) => s.bg(t.hover))
      .tooltip(`${antName(a)} · ${a.program?.name ?? "agent"} (${KIND_LABEL[kindOf(a)]}) · ${statusWord(st)}${a.since ? ` for ${ago(a.since, this.now)}` : ""}`)
      .on_mouse_down("left", stop)
      .on_click((_e, cx) => { cx.stop_propagation(); run("agent.focus", { terminal: a.address }); })
      .child(portrait(a, { size: 20, pose: st === "working" ? "work" : "stand", live, captain: squad.length > 0 }))
      .child(txt(antName(a), 11, t.foreground, 600))
      .child(div().size(6).rounded(6).bg(statusColor(t, st))
        .when(live && st === "blocked", (e) => e.loop("opacity", { from: 0.25, to: 1, period: 800 })));
    if (!squad.length) return chip;
    // a captain: its squad in a row under it, each clickable
    const need = squad.filter((u) => u.status === "blocked").length;
    return v_flex().gap(3).flex_none()
      .child(chip)
      .child(h_flex().pl(10).gap(5).items_center()
        .child(div().w(8).h(10).border_l_1().border_b_1().border_color(t.border).flex_none())
        .child(squadRow(squad, t, { size: 16, max: 6, onClick: (u) => run("agent.focus", { terminal: u.address }) }))
        .child(txt(`squad of ${squad.length}${need ? ` · ${need} need you` : ""}`, 10, need ? t.blocked : t.dim, 600)));
  }

  trail(sp, tab, ants, t, live) {
    const active = sp.active && tab.active;
    return v_flex().id(`tab-${tab.id}`).gap(5).px(8).py(6).rounded(8)
      .bg(active ? t.selected : t.surface).cursor_pointer().hover((s) => s.bg(active ? t.selected : t.hover))
      .on_click(() => { if (!sp.active) run("space.select", { id: sp.id }); run("tab.select", { id: tab.id }); })
      .child(h_flex().gap(6).items_center()
        .child(icon("trail", 13, tab.status ? statusColor(t, tab.status) : t.dim))
        .child(txt(tab.name, 12, active ? t.foreground : t.muted, active ? 700 : 500).flex_1().min_w(0).truncate())
        .when(tab.panes > 1, (el) => el.child(mono(`${tab.panes} panes`, 10, t.dim))))
      .when(ants.length > 0, (el) => el.child(h_flex().flex_wrap().gap(4).children(ants.map((a) => this.antChip(a, t, live)))));
  }

  clearing(sp, byTab, t, live) {
    const st = sp.status;
    const ants = sp.tabs.flatMap((x) => byTab.get(x.id) ?? []);
    const crew = ants.flatMap((a) => [a, ...(this.squads.get(a.address) ?? [])]);
    const blocked = crew.filter((a) => a.status === "blocked").length;
    return v_flex().id(`sp-${sp.id}`).gap(6).p(8).rounded(12)
      .bg(sp.active ? t.background : t.chrome).border_1().border_color(sp.active ? t.input : t.border)
      .child(h_flex().id(`sph-${sp.id}`).gap(8).items_center().cursor_pointer()
        .on_click(() => run("space.select", { id: sp.id }))
        .child(image(`${ART}/signpost.svg`).w(22).h(25).flex_none())
        .child(v_flex().flex_1().min_w(0)
          .child(head(sp.name, 14, t.foreground, 700).truncate())
          .child(txt(crew.length ? `${crew.length} ${crew.length === 1 ? "ant" : "ants"} · ${statusWord(st)}` : "quiet clearing", 11, st ? statusColor(t, st) : t.dim, 500)))
        .when(blocked > 0, (el) => el.child(h_flex().gap(3).h(20).px(6).items_center().rounded(10).bg(t.blocked)
          .child(image(`${ART}/flag.svg`).w(9).h(13)).child(txt(String(blocked), 11, "#FFF6EA", 700))))
        .when(Boolean(sp.branch), (el) => el.tooltip(`branch ${sp.branch}`)))
      .children(sp.tabs.filter((x) => !x.settled || x.active).map((tab) => this.trail(sp, tab, byTab.get(tab.id) ?? [], t, live)));
  }

  render(_cx) {
    const t = theme();
    const live = motion() === "full";
    const { squads } = colony(agents(), terminals(), focused()?.terminal ?? null);
    this.squads = squads;
    const byTab = new Map();
    for (const a of agents().slice().sort((x, y) => (RANK[x.status] ?? 9) - (RANK[y.status] ?? 9))) {
      if (!byTab.has(a.tab)) byTab.set(a.tab, []);
      byTab.get(a.tab).push(a);
    }
    const list = spaces();
    const btn = (id, label, onClick) => h_flex().id(id).flex_1().h(30).gap(6).items_center().justify_center().rounded(8)
      .border_1().border_color(t.border).bg(t.surface).cursor_pointer().text_color(t.muted)
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click(() => onClick())
      .child(icon("plus", 12)).child(txt(label, 12, null, 600));

    const card = rationsCard(t, shared(RATIONS_KEY), Date.now());

    return v_flex().id("clearings").size_full().bg(t.chrome)
      .child(h_flex().px(12).pt(12).pb(8).gap(8).items_center()
        .child(head("Clearings", 16, t.foreground, 700))
        .child(div().flex_1())
        .child(mono(`${list.length}`, 11, t.dim)))
      .child(v_flex().id("clearings-list").flex_1().min_h(0).overflow_y_scrollbar().px(10).gap(8)
        .when(list.length === 0, (el) => el.child(v_flex().p(14).gap(6).items_center()
          .child(image(`${ART}/tent-mini.svg`).w(42).h(36))
          .child(txt("The camp is quiet.", 13, t.muted, 600))
          .child(txt("Start a clearing to send ants out.", 11, t.dim, 500))))
        .children(list.map((sp) => this.clearing(sp, byTab, t, live)))
        .child(div().h(6)))
      .when(Boolean(card), (el) => el.child(card))
      .child(h_flex().p(10).gap(8).border_t_1().border_color(t.border)
        .child(btn("new-trail", "New trail", () => run("tab.new")))
        .child(btn("new-clearing", "New clearing", () => run("space.new"))));
  }
}
