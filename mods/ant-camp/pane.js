// A pane's header (30px): the ant who works in it (portrait, name, gear), its status as a
// pill, the terminal's title and folder, and buttons: split right, split down, zoom, close.
// A pane with no agent shows its program and folder instead.
import { div, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, terminals, focused, panes, props, run, theme } from "herdr";
import { ART, portrait, colony, squadRow, antName, kindOf, KIND_LABEL, motion, statusColor, statusWord } from "./kit.js";
import { txt, mono, icon, iconButton, folderName } from "./ui.js";

export default class PaneHead {
  init() {}

  render(_cx) {
    const t = theme();
    const me = props()?.pane;
    const p = panes().find((x) => x.pane === me);
    const bar = h_flex().id(`head-${me}`).size_full().px(8).gap(7).items_center().overflow_hidden();
    if (!p) return bar.bg(t.chrome);
    const a = p.terminal ? agents().find((x) => x.address === p.terminal || x.pane === me) : null;
    const st = a?.status ?? p.status;
    const squad = a ? (colony(agents(), terminals(), focused()?.terminal ?? null).squads.get(a.address) ?? []) : [];
    const live = motion() === "full";
    const where = folderName(p.cwd);

    return bar.bg(p.focused ? t.selected : t.chrome).border_b_1().border_color(p.focused ? t.accent : t.border)
      .on_click(() => run("pane.focus", { pane: me }))
      .when(Boolean(a), (el) => el
        .child(portrait(a, { size: 22, pose: st === "working" ? "work" : "stand", live, captain: squad.length > 0 }))
        .child(txt(antName(a), 13, t.foreground, 700).flex_none())
        .child(txt(`${a.program?.name ?? "agent"} · ${squad.length ? `captain of ${squad.length}` : KIND_LABEL[kindOf(a)]}`, 11, t.muted, 500).flex_none())
        .when(squad.length > 0, (e) => e.child(squadRow(squad, t, { size: 18, max: 5, onClick: (u) => run("agent.focus", { terminal: u.address }) }))))
      .when(!a, (el) => el
        .child(image(`${ART}/tent-mini.svg`).w(18).h(16).flex_none())
        .child(txt(p.mod ? p.title : (p.program?.name ?? "shell"), 12, t.foreground, 600).flex_none()))
      .when(Boolean(st), (el) => el.child(h_flex().flex_none().gap(5).h(20).px(8).items_center().rounded(10)
        .bg(t.surface).border_1().border_color(statusColor(t, st))
        .child(div().size(7).rounded(7).bg(statusColor(t, st))
          .when(live && (st === "blocked" || st === "working"), (e) => e.loop("opacity", { from: st === "blocked" ? 0.2 : 0.45, to: 1, period: st === "blocked" ? 800 : 1400 })))
        .child(txt(statusWord(st), 11, statusColor(t, st), 700))))
      .child(txt(p.title && p.title !== p.program?.name ? p.title : "", 12, t.muted, 400).flex_1().min_w(0).truncate())
      .when(Boolean(where), (el) => el.child(h_flex().flex_none().gap(4).items_center()
        .child(icon("folder", 12, t.dim)).child(mono(where, 11, t.muted))
        .when(Boolean(p.branch), (e) => e.child(icon("branch", 12, t.dim)).child(mono(p.branch, 11, t.muted)))))
      .child(h_flex().flex_none().gap(2)
        .child(iconButton(`sr-${me}`, "split-right", () => run("pane.split", { pane: me, direction: "right" }), "Split right"))
        .child(iconButton(`sd-${me}`, "split-down", () => run("pane.split", { pane: me, direction: "down" }), "Split down"))
        .child(iconButton(`zm-${me}`, "zoom", () => run("pane.zoom", { pane: me }), p.zoomed ? "Unzoom" : "Zoom"))
        .child(iconButton(`cl-${me}`, "close", () => run("pane.close", { pane: me }), "Close pane", { danger: true })));
  }
}
