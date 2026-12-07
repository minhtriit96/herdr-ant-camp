// Ant Camp: one mod, several roles picked by props.role (banner, clearings, rail, pane, forest).
// A pane header gets props.pane from Herdr, so it needs no role. With no role at all (a bare
// `herdr-app check`), every role is drawn stacked so each one gets loaded and rendered.
import { View, div } from "gpui-kit";
import { props } from "herdr";
import Banner from "./banner.js";
import Clearings from "./clearings.js";
import Rail from "./rail.js";
import PaneHead from "./pane.js";
import Forest from "./forest.js";

const ROLES = { banner: Banner, clearings: Clearings, rail: Rail, pane: PaneHead, forest: Forest };
const HEIGHT = { banner: 52, clearings: 420, rail: 22, pane: 30, forest: 270 };

export default class AntCamp extends View {
  init(p, cx) {
    const pr = props() ?? p ?? {};
    const R = ROLES[pr.role] ?? (pr.pane ? PaneHead : null);
    this.role = R ? new R() : null;
    this.role?.init?.(pr, cx);
    if (!this.role) {
      this.all = Object.entries(ROLES).map(([name, K]) => { const r = new K(); r.init?.(pr, cx); return [name, r]; });
    }
  }

  render(cx) {
    if (!this.role) {
      return div().flex().flex_col().size_full().children(this.all.map(([name, r]) => div().h(HEIGHT[name]).flex_none().child(r.render(cx))));
    }
    return this.role.render(cx);
  }
}
