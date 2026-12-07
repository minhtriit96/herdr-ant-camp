// The tent's frame around the terminals (props.side: top | left | right | bottom).
// Top: the ridge canvas with its stitching and a string of bunting. Sides: wooden poles with
// rope lashings. Bottom: the earth sill with a few tufts of grass. Static: nothing here moves.
import { div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { props, theme } from "herdr";
import { ART, C, zoom } from "./kit.js";

const FLAGS = ["honey", "moss", "terra", "sage"];

export default class Rail {
  init(p) {
    this.side = (props() ?? p ?? {}).side ?? "top";
    this.len = 1200;
  }

  render(_cx) {
    const bg = theme().background ?? "#F4EFE4";
    const lum = (parseInt(bg.slice(1, 3), 16) * 299 + parseInt(bg.slice(3, 5), 16) * 587 + parseInt(bg.slice(5, 7), 16) * 114) / 255000;
    const dark = lum < 0.5;
    const canvas = dark ? "#9E5C3D" : C.terra;
    const stitch = dark ? "#C98466" : "#E8B394";
    const pole = dark ? "#6F5940" : C.earth;
    const poleHi = dark ? "#86704F" : "#A88B6B";
    const sill = dark ? "#4A3D2E" : "#B49A7C";
    const measure = (el, horizontal) => el.id(`rail-${this.side}`).on_size_change((size, cx) => {
      const n = (horizontal ? size.width : size.height) / zoom();
      if (Math.abs(n - this.len) > 8) { this.len = n; cx.notify(); }
    });

    if (this.side === "top") {
      const n = Math.max(0, Math.floor((this.len - 20) / 26));
      return measure(div().size_full().relative().overflow_hidden(), true)
        .child(div().absolute().left(0).right(0).top(0).h(10).bg(canvas))
        .child(div().absolute().left(6).right(6).top(4).h(0).border_t_1().border_dashed().border_color(stitch))
        .child(div().absolute().left(0).right(0).top(10).h(1).bg(dark ? "#6E3E28" : "#A5603F"))
        .child(h_flex().absolute().left(10).top(10).gap(12)
          .children(Array.from({ length: n }, (_, i) => image(`${ART}/bunting-${FLAGS[i % 4]}.svg`).w(14).h(13).flex_none())));
    }
    if (this.side === "bottom") {
      const n = Math.max(0, Math.floor(this.len / 90));
      return measure(div().size_full().relative().overflow_hidden().bg(sill), true)
        .child(div().absolute().left(0).right(0).top(0).h(2).bg(dark ? "#5C4C38" : C.earth))
        .children(Array.from({ length: n }, (_, i) =>
          image(`${ART}/${i % 3 ? "grass" : "grass-dark"}.svg`).absolute().left(20 + i * 90 + ((i * 37) % 40)).top(-3).w(16).h(11)));
    }
    // left / right: a pole with lashings every so often
    const n = Math.max(1, Math.floor(this.len / 140));
    return measure(div().size_full().relative().overflow_hidden(), false)
      .child(div().absolute().top(0).bottom(0).left(2).w(8).rounded(3).bg(pole))
      .child(div().absolute().top(0).bottom(0).left(this.side === "left" ? 3 : 7).w(2).bg(poleHi))
      .children(Array.from({ length: n }, (_, i) => image(`${ART}/rope-wrap.svg`).absolute().left(0).top(40 + i * 140).w(12).h(10)));
  }
}
