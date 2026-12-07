// Small UI pieces the roles share: text, icon buttons, plaques.
import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { theme } from "herdr";
import { ART, UI, MONO, HEAD, stop } from "./kit.js";

export const txt = (s, size = 12, color, weight = 400, family = UI) => {
  let el = div().font_family(family).text_size(size).font_weight(weight).whitespace_nowrap().child(String(s ?? ""));
  if (color) el = el.text_color(color);
  return el;
};
export const mono = (s, size = 11, color, weight = 400) => txt(s, size, color, weight, MONO);
export const head = (s, size = 15, color, weight = 700) => txt(s, size, color, weight, HEAD);

/** A tinted icon from art/ (i-*.svg). */
export const icon = (name, size = 14, color) => {
  let el = svg(`${ART}/i-${name}.svg`).size(size).flex_none();
  if (color) el = el.text_color(color);
  return el;
};

/** A small square button with a tinted icon. danger turns it terracotta on hover. */
export function iconButton(id, name, onClick, tip, { danger = false, size = 22, iconSize = 14 } = {}) {
  const t = theme();
  return div().id(id).size(size).flex_none().flex().items_center().justify_center().rounded(6)
    .text_color(t.muted).cursor_pointer()
    .hover((s) => s.bg(danger ? t.blocked : t.hover).text_color(danger ? "#FFF6EA" : t.foreground))
    .on_mouse_down("left", stop)
    .on_click((_e, cx) => { cx.stop_propagation(); onClick(); })
    .when(Boolean(tip), (el) => el.tooltip(tip))
    .child(icon(name, iconSize));
}

/** A rounded plaque: an icon or dot, a number and a word. */
export function plaque(id, { lead, value, word, tone, onClick, tip, pulse = false }) {
  const t = theme();
  let el = h_flex().id(id).h(28).px(10).gap(6).items_center().rounded(14).flex_none()
    .bg(t.surface).border_1().border_color(t.border)
    .when(Boolean(lead), (e) => e.child(lead))
    .child(txt(value, 13, tone ?? t.foreground, 700))
    .child(txt(word, 12, t.muted, 500));
  if (onClick) el = el.cursor_pointer().hover((s) => s.bg(t.hover)).on_mouse_down("left", stop).on_click(() => onClick());
  if (tip) el = el.tooltip(tip);
  if (pulse) el = el.border_color(tone ?? t.blocked);
  return el;
}

/** "D:\\dev\\herdr" -> "herdr"; home-relative folders keep one parent for context. */
export function folderName(cwd) {
  if (!cwd) return "";
  const parts = String(cwd).replace(/[\\/]+$/, "").split(/[\\/]/).filter(Boolean);
  return parts.slice(-1)[0] ?? cwd;
}
