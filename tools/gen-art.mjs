// Generates every SVG the ant-camp mod draws: node tools/gen-art.mjs
// Ants are side-view sprites (Herdr draws no rotation), so each comes facing right and,
// mirrored, facing left. All sprites share one 44x40 box with the feet at (22, 38), so
// accessories and the carried leaf stack on top of the body at the same place.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "mods", "ant-camp", "art");
mkdirSync(OUT, { recursive: true });

const P = {
  oat: "#F4EFE4", moss: "#7C8968", ink: "#343D32", terra: "#C77D59", honey: "#E7BF79",
  sage: "#DCE3D1", earth: "#94785A", body: "#4A3A2E", bodyDark: "#33271E", bodyHi: "#76604C",
  leaf: "#8FA06F", leafDark: "#66784C", flag: "#D2553F",
};

const svg = (w, h, inner, vb = `0 0 ${w} ${h}`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${inner}</svg>\n`;
const put = (name, text) => writeFileSync(join(OUT, name), text);

// ------------------------------------------------------------------ ants (44 x 40, feet at y 38)

const LEGS = {
  stand: ["M22 28.5 L18.5 33 L16 38", "M25 29 L25 33.5 L23.5 38", "M28 28.5 L31 33 L33.5 38"],
  a: ["M22 28.5 L19.5 33 L19 38", "M25 29 L23 33.5 L21 38", "M28 28.5 L32 32.5 L36 37.5"],
  b: ["M22 28.5 L17 32.5 L13.5 37.5", "M25 29 L27 33.5 L28 38", "M28 28.5 L30 33 L30.5 38"],
};

function antBody(legs) {
  const leg = (d) => `<path d="${d}" fill="none" stroke="${P.bodyDark}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  return [
    `<ellipse cx="22" cy="38.6" rx="14" ry="1.5" fill="#000" opacity="0.13"/>`,
    ...legs.map(leg),
    // antennae
    `<path d="M32 18.5 Q33 13 38 12.5" fill="none" stroke="${P.bodyDark}" stroke-width="1.2" stroke-linecap="round"/>`,
    `<path d="M30.5 19 Q30 14 34 11.8" fill="none" stroke="${P.bodyDark}" stroke-width="1.2" stroke-linecap="round"/>`,
    // gaster, petiole, thorax, head
    `<ellipse cx="12" cy="27" rx="8.5" ry="6.5" fill="${P.body}"/>`,
    `<ellipse cx="10" cy="24.4" rx="4" ry="1.9" fill="${P.bodyHi}" opacity="0.7"/>`,
    `<circle cx="20.5" cy="27" r="1.9" fill="${P.body}"/>`,
    `<ellipse cx="25" cy="26" rx="4.6" ry="3.4" fill="${P.body}"/>`,
    `<ellipse cx="24.2" cy="24.6" rx="2.2" ry="1" fill="${P.bodyHi}" opacity="0.6"/>`,
    `<circle cx="33" cy="23" r="5.2" fill="${P.body}"/>`,
    `<ellipse cx="31.6" cy="21" rx="2.2" ry="1.2" fill="${P.bodyHi}" opacity="0.55"/>`,
    // eye and mandible
    `<circle cx="35" cy="22" r="1.6" fill="${P.oat}"/>`,
    `<circle cx="35.6" cy="22.1" r="0.85" fill="#1E1A16"/>`,
    `<path d="M37.6 25.6 Q40.2 26 40.4 27.8" fill="none" stroke="${P.bodyDark}" stroke-width="1.1" stroke-linecap="round"/>`,
    `<circle cx="37.4" cy="25.2" r="0.7" fill="#E79A86" opacity="0.8"/>`,
  ].join("");
}

// Accessories by agent kind, drawn over the body in the same box.
const GEAR = {
  // Claude: a terracotta scarf, its tail streaming back over the thorax.
  claude: `<path d="M28 21.5 Q31 23 29.6 28.4 L27 27.8 Q28.4 24 26.8 22.2 Z" fill="${P.terra}" stroke="#A5603F" stroke-width="0.6"/>`
    + `<path d="M28 24 Q24 21.2 20 22.4 L21 24.6 Q24.4 23.4 27.4 26 Z" fill="${P.terra}" stroke="#A5603F" stroke-width="0.6"/>`
    + `<path d="M20 22.4 L18.2 21.6 M20.4 23.6 L18.4 23.8" stroke="#A5603F" stroke-width="0.7" stroke-linecap="round"/>`,
  // Codex: a moss backpack with a bedroll.
  codex: `<rect x="20.5" y="17.5" width="8.5" height="8" rx="2.2" fill="${P.moss}" stroke="#5E6A4E" stroke-width="0.7"/>`
    + `<path d="M20.8 20.6 H28.6" stroke="#5E6A4E" stroke-width="0.8"/>`
    + `<rect x="21.5" y="15.6" width="6.5" height="2.6" rx="1.3" fill="${P.honey}" stroke="#B8914F" stroke-width="0.5"/>`
    + `<path d="M27.6 25 L29.8 27.6" stroke="#5E6A4E" stroke-width="0.9" stroke-linecap="round"/>`,
  // pi: a leaf for a hat.
  pi: `<path d="M27.6 19.2 Q32.6 11 39.4 16.6 Q34 20.2 27.6 19.2 Z" fill="${P.leaf}" stroke="${P.leafDark}" stroke-width="0.6"/>`
    + `<path d="M28.6 18.8 Q33.4 16.2 38.4 16.6" fill="none" stroke="${P.leafDark}" stroke-width="0.6"/>`
    + `<path d="M27.6 19.2 L26.2 20.4" stroke="${P.leafDark}" stroke-width="0.8" stroke-linecap="round"/>`,
  // Gemini: a honey satchel on a strap.
  gemini: `<path d="M22.6 22.4 L27.4 29.6" stroke="#B8914F" stroke-width="0.9"/>`
    + `<rect x="24.2" y="27.4" width="6.6" height="5.2" rx="1.6" fill="${P.honey}" stroke="#B8914F" stroke-width="0.6"/>`
    + `<path d="M24.4 29 H30.6" stroke="#B8914F" stroke-width="0.6"/>`,
  // Antigravity: an earth-brown cap.
  agy: `<path d="M28.2 20.4 Q32.8 14.8 37.6 19.4 L41 20 Q40 21.4 37.2 21.2 L28.2 21.2 Z" fill="${P.earth}" stroke="#6F5940" stroke-width="0.6"/>`
    + `<circle cx="32.8" cy="16.4" r="0.9" fill="#6F5940"/>`,
  // Mistral Vibe: a knitted beanie in warm stripes, with a pom-pom.
  vibe: `<path d="M28.2 20.9 Q29.2 14.6 33.4 14.3 Q37.6 14.5 38.6 20.5 Z" fill="#E8963F" stroke="#A8622A" stroke-width="0.6"/>`
    + `<path d="M28.5 19.1 Q33.4 18.1 38.3 18.7 L38.6 20.5 L28.2 20.9 Z" fill="${P.honey}" stroke="#B8914F" stroke-width="0.5"/>`
    + `<path d="M29.7 16.6 Q33.4 15.3 37.1 16.3 L37.6 17.4 Q33.4 16.5 29.3 17.6 Z" fill="${P.terra}"/>`
    + `<circle cx="33.6" cy="13.7" r="1.4" fill="${P.honey}" stroke="#B8914F" stroke-width="0.5"/>`,
  // Anything else: a little sage neckerchief.
  other: `<path d="M27.6 22 Q30.6 23.4 29.4 28 L27 27.4 Q28.2 24.4 26.6 22.6 Z" fill="#A9B79A" stroke="#7E8C6E" stroke-width="0.6"/>`
    + `<path d="M27.4 26.4 L25.6 29.4 L28.2 28.4 Z" fill="#A9B79A" stroke="#7E8C6E" stroke-width="0.5"/>`,
};

// The leaf an ant brings home, held high in its mandibles.
const CARRY = `<path d="M38.6 25.2 L35.6 13" stroke="${P.leafDark}" stroke-width="1" stroke-linecap="round"/>`
  + `<path d="M35.8 13.4 C33.6 5.6 28.4 1.6 21.6 1.4 C23 7.6 27.6 12.4 35.8 13.4 Z" fill="${P.leaf}" stroke="${P.leafDark}" stroke-width="0.8"/>`
  + `<path d="M35 12.6 C30.6 9.8 26.4 5.6 23.2 2.4" fill="none" stroke="${P.leafDark}" stroke-width="0.7"/>`;

const mirror = (inner) => `<g transform="translate(44 0) scale(-1 1)">${inner}</g>`;
for (const [pose, legs] of Object.entries(LEGS)) {
  const inner = antBody(legs);
  put(`ant-${pose}-r.svg`, svg(44, 40, inner));
  put(`ant-${pose}-l.svg`, svg(44, 40, mirror(inner)));
}
for (const [kind, inner] of Object.entries(GEAR)) {
  put(`gear-${kind}-r.svg`, svg(44, 40, inner));
  put(`gear-${kind}-l.svg`, svg(44, 40, mirror(inner)));
}
put("carry-r.svg", svg(44, 40, CARRY));
put("carry-l.svg", svg(44, 40, mirror(CARRY)));

// ------------------------------------------------------------------ the tent (160 x 130)

put("tent.svg", svg(160, 130, [
  `<ellipse cx="80" cy="123" rx="74" ry="6" fill="#000" opacity="0.14"/>`,
  // guy ropes and stakes
  `<path d="M34 92 L6 124 M126 92 L154 124" stroke="${P.earth}" stroke-width="1.3"/>`,
  `<path d="M6 124 L4 118 M154 124 L156 118" stroke="#6F5940" stroke-width="2.4" stroke-linecap="round"/>`,
  // faces
  `<polygon points="80,14 18,120 80,120" fill="#D48A64"/>`,
  `<polygon points="80,14 142,120 80,120" fill="#B36B49"/>`,
  // seams
  `<path d="M80 14 L22 116" stroke="#E8A784" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.8"/>`,
  `<path d="M80 14 L138 116" stroke="#8F5236" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.7"/>`,
  `<path d="M49 67 L80 67" stroke="#BC7552" stroke-width="1" opacity="0.6"/>`,
  // door: a glowing honey opening with its flaps tied back
  `<defs><linearGradient id="door" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6D896"/><stop offset="1" stop-color="${P.honey}"/></linearGradient></defs>`,
  `<polygon points="80,42 58,120 102,120" fill="url(#door)"/>`,
  `<path d="M80 42 L58 120 L66 120 Q70 86 80 42 Z" fill="#E39B74"/>`,
  `<path d="M80 42 L102 120 L94 120 Q90 86 80 42 Z" fill="#9E5C3D"/>`,
  `<path d="M66 96 Q70 98 73 94 M94 96 Q90 98 87 94" stroke="${P.earth}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  `<path d="M80 14 L80 42" stroke="#9E5C3D" stroke-width="1.4"/>`,
  // ridge pole and pennant
  `<path d="M80 18 L80 3" stroke="${P.earth}" stroke-width="3" stroke-linecap="round"/>`,
  `<path d="M81 3.5 L98 7.5 L81 11.5 Z" fill="${P.moss}"/>`,
  // ground line
  `<path d="M16 120 H144" stroke="#7E6548" stroke-width="2" stroke-linecap="round" opacity="0.6"/>`,
].join("")));

// A small tent for the banner logo and the sidebar (28 x 24).
put("tent-mini.svg", svg(28, 24, [
  `<polygon points="14,2 2,22 14,22" fill="#D48A64"/>`,
  `<polygon points="14,2 26,22 14,22" fill="#B36B49"/>`,
  `<polygon points="14,9 9.6,22 18.4,22" fill="${P.honey}"/>`,
  `<path d="M14 3 V0.6" stroke="${P.earth}" stroke-width="1.4" stroke-linecap="round"/>`,
  `<path d="M14.4 0.8 L19 2 L14.4 3.2 Z" fill="${P.moss}"/>`,
  `<path d="M1 22.4 H27" stroke="${P.earth}" stroke-width="1.4" stroke-linecap="round"/>`,
].join("")));

// The wooden board the camp's name is lettered on (text drawn by the mod).
put("sign.svg", svg(96, 44, [
  `<path d="M22 20 V43 M74 20 V43" stroke="#6F5940" stroke-width="4" stroke-linecap="round"/>`,
  `<rect x="2" y="2" width="92" height="22" rx="4" fill="${P.earth}" stroke="#6F5940" stroke-width="1.5"/>`,
  `<path d="M6 9 H40 M50 16 H88" stroke="#A88B6B" stroke-width="1" stroke-linecap="round" opacity="0.7"/>`,
  `<circle cx="8" cy="13" r="1.2" fill="#6F5940"/><circle cx="88" cy="13" r="1.2" fill="#6F5940"/>`,
].join("")));

// ------------------------------------------------------------------ campfire, lantern, pile

put("fire-logs.svg", svg(44, 22, [
  `<ellipse cx="22" cy="17" rx="20" ry="4.5" fill="#000" opacity="0.12"/>`,
  ...[[5, 15], [14, 18.5], [26, 18.5], [36, 15]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4.4" ry="3" fill="#A49A88" stroke="#7D7465" stroke-width="0.7"/>`),
  `<path d="M8 15 L34 9" stroke="#6F5940" stroke-width="4.4" stroke-linecap="round"/>`,
  `<path d="M10 9 L36 15" stroke="#7E6548" stroke-width="4.4" stroke-linecap="round"/>`,
  `<circle cx="34" cy="9" r="1.6" fill="#C9B699"/><circle cx="10" cy="9" r="1.6" fill="#C9B699"/>`,
].join("")));
put("flame-a.svg", svg(30, 34, [
  `<path d="M15 2 C20 10 26 14 24 24 C23 30 18 33 15 33 C11 33 6 30 6 24 C6 17 12 14 11 7 C14 10 15 13 15 2 Z" fill="${P.terra}"/>`,
  `<path d="M15 12 C18 17 21 20 20 26 C19 30 17 31 15 31 C12.5 31 10 29.5 10 26 C10 21 14 19 15 12 Z" fill="${P.honey}"/>`,
  `<path d="M15 21 C16.5 24 17.5 25.5 17 28 C16.6 29.6 15.8 30 15 30 C13.8 30 13 29 13 27.6 C13 25.4 14.6 24 15 21 Z" fill="#FFF1C9"/>`,
].join("")));
put("flame-b.svg", svg(30, 34, [
  `<path d="M14 4 C10 11 5 15 6.5 24 C7.5 30 12 33 15 33 C19 33 24 30 24 24 C24 16 19 13 20 6 C17.5 10 16 12 14 4 Z" fill="${P.terra}"/>`,
  `<path d="M16 13 C12.5 18 10 20.5 10.5 26 C11 30 13.5 31 15 31 C17.5 31 20 29.5 20 26 C20 21 16.5 18.5 16 13 Z" fill="${P.honey}"/>`,
  `<path d="M15 22 C14 24.4 13 26 13.4 28 C13.8 29.6 14.4 30 15 30 C16.2 30 17 29 17 27.6 C17 25.4 15.6 24.4 15 22 Z" fill="#FFF1C9"/>`,
].join("")));
put("lantern.svg", svg(18, 28, [
  `<path d="M9 0.5 V4" stroke="${P.earth}" stroke-width="1.2"/>`,
  `<path d="M5 4 H13 L12 7 H6 Z" fill="${P.ink}"/>`,
  `<rect x="4.5" y="7" width="9" height="13" rx="2" fill="${P.honey}" stroke="${P.ink}" stroke-width="1.2"/>`,
  `<path d="M9 9.5 C10.6 12 10.6 14.6 9 16.6 C7.4 14.6 7.4 12 9 9.5 Z" fill="#FFF1C9"/>`,
  `<path d="M4 20 H14 L13 23 H5 Z" fill="${P.ink}"/>`,
].join("")));
put("leaf.svg", svg(22, 12, [
  `<path d="M1 6 C5 0.6 14 0 21 6 C14 12 5 11.4 1 6 Z" fill="${P.leaf}" stroke="${P.leafDark}" stroke-width="0.8"/>`,
  `<path d="M2 6 H19" stroke="${P.leafDark}" stroke-width="0.7"/>`,
].join("")));
put("leaf-gold.svg", svg(22, 12, [
  `<path d="M1 6 C5 0.6 14 0 21 6 C14 12 5 11.4 1 6 Z" fill="${P.honey}" stroke="#B8914F" stroke-width="0.8"/>`,
  `<path d="M2 6 H19" stroke="#B8914F" stroke-width="0.7"/>`,
].join("")));
put("leaf-rust.svg", svg(22, 12, [
  `<path d="M1 6 C5 0.6 14 0 21 6 C14 12 5 11.4 1 6 Z" fill="${P.terra}" stroke="#A5603F" stroke-width="0.8"/>`,
  `<path d="M2 6 H19" stroke="#A5603F" stroke-width="0.7"/>`,
].join("")));

// ------------------------------------------------------------------ status marks

put("flag.svg", svg(18, 26, [
  `<path d="M3 2 V25" stroke="${P.earth}" stroke-width="1.8" stroke-linecap="round"/>`,
  `<path d="M4 2.6 L16.5 6.4 L4 10.6 Z" fill="${P.flag}" stroke="#A33A28" stroke-width="0.6"/>`,
].join("")));
put("spark.svg", svg(14, 14, `<path d="M7 0.5 L8.6 5.4 L13.5 7 L8.6 8.6 L7 13.5 L5.4 8.6 L0.5 7 L5.4 5.4 Z" fill="${P.honey}" stroke="#B8914F" stroke-width="0.5"/>`));
put("crumb.svg", svg(6, 6, `<circle cx="3" cy="3" r="2.4" fill="#A88B6B"/>`));

// ------------------------------------------------------------------ the woods

put("pine.svg", svg(56, 96, [
  `<rect x="25" y="78" width="6" height="16" rx="1.5" fill="#6F5940"/>`,
  `<path d="M28 2 L44 32 H36 L50 58 H40 L54 82 H2 L16 58 H6 L20 32 H12 Z" fill="${P.moss}"/>`,
  `<path d="M28 2 L44 32 H36 L50 58 H40 L54 82 H28 Z" fill="#6A7658"/>`,
].join("")));
put("pine-far.svg", svg(40, 70, [
  `<rect x="18" y="58" width="4" height="12" fill="#8E9A82"/>`,
  `<path d="M20 2 L31 24 H26 L36 42 H29 L38 60 H2 L11 42 H4 L14 24 H9 Z" fill="#AEB9A0"/>`,
].join("")));
put("oak.svg", svg(70, 84, [
  `<path d="M31 84 V52 Q31 46 26 42 M39 84 V54 Q39 47 45 43" stroke="#7E6548" stroke-width="7" fill="none" stroke-linecap="round"/>`,
  `<circle cx="22" cy="34" r="17" fill="#8D9B74"/><circle cx="47" cy="30" r="19" fill="#7C8968"/><circle cx="34" cy="18" r="16" fill="#97A57E"/>`,
  `<circle cx="28" cy="14" r="5" fill="#A8B58F" opacity="0.8"/>`,
].join("")));
put("bush.svg", svg(46, 24, [
  `<ellipse cx="23" cy="22.4" rx="20" ry="2" fill="#000" opacity="0.1"/>`,
  `<circle cx="12" cy="15" r="8.5" fill="#8D9B74"/><circle cx="25" cy="11" r="10.5" fill="${P.moss}"/><circle cx="35" cy="15" r="8" fill="#8D9B74"/>`,
  `<circle cx="21" cy="7" r="2" fill="${P.terra}" opacity="0.9"/><circle cx="31" cy="10" r="1.6" fill="${P.terra}" opacity="0.9"/>`,
].join("")));
put("grass.svg", svg(20, 14, `<path d="M3 14 Q4 6 1 1 Q7 6 7 14 M8 14 Q9 4 11 0 Q12 6 11 14 M12 14 Q14 7 19 3 Q16 9 16 14" fill="#8D9B74"/>`));
put("grass-dark.svg", svg(20, 14, `<path d="M3 14 Q4 6 1 1 Q7 6 7 14 M8 14 Q9 4 11 0 Q12 6 11 14 M12 14 Q14 7 19 3 Q16 9 16 14" fill="${P.moss}"/>`));
put("mushroom.svg", svg(16, 16, [
  `<path d="M6.4 9 Q6 14 5.4 15.4 H10.6 Q10 14 9.6 9 Z" fill="#F1E6D2" stroke="#C9B699" stroke-width="0.6"/>`,
  `<path d="M1 9.6 Q2 2 8 1.6 Q14 2 15 9.6 Z" fill="${P.terra}"/>`,
  `<circle cx="5" cy="6" r="1.2" fill="${P.oat}"/><circle cx="10" cy="4.4" r="1" fill="${P.oat}"/><circle cx="11.4" cy="7.6" r="0.9" fill="${P.oat}"/>`,
].join("")));
put("stone.svg", svg(20, 12, `<path d="M2 11 Q1 5 7 3 Q12 1 16 4 Q20 7 18 11 Z" fill="#B7AE9C" stroke="#968C78" stroke-width="0.8"/><path d="M6 5 Q9 4 11 4.4" stroke="#D2CABA" stroke-width="1" stroke-linecap="round"/>`));
put("acorn.svg", svg(12, 14, `<path d="M2.4 6 Q2 12.4 6 13.4 Q10 12.4 9.6 6 Z" fill="#B8865A"/><path d="M1.4 6.4 Q1.6 2.6 6 2.4 Q10.4 2.6 10.6 6.4 Z" fill="#7E6548"/><path d="M6 2.6 V0.6" stroke="#6F5940" stroke-width="1.2" stroke-linecap="round"/>`));
put("fern.svg", svg(26, 20, `<path d="M13 20 Q12 10 3 4 M13 20 Q15 9 23 3 M13 20 Q13 8 13 1" stroke="${P.moss}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`
  + [[6, 7], [9, 11], [19, 6], [17, 11], [12, 5], [14, 9]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="1.3" fill="#8D9B74"/>`).join("")));
put("flower.svg", svg(12, 16, `<path d="M6 16 V7" stroke="${P.moss}" stroke-width="1.2"/>`
  + [[6, 2.6], [3.2, 5], [8.8, 5], [4.4, 8], [7.6, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="${P.oat}"/>`).join("")
  + `<circle cx="6" cy="5.6" r="1.6" fill="${P.honey}"/>`));
put("signpost.svg", svg(30, 34, [
  `<path d="M8 6 V33" stroke="#6F5940" stroke-width="3" stroke-linecap="round"/>`,
  `<path d="M3 4 H24 L28.5 8.5 L24 13 H3 Z" fill="${P.earth}" stroke="#6F5940" stroke-width="1"/>`,
  `<path d="M6 8.5 H20" stroke="#B49A7C" stroke-width="1" stroke-linecap="round"/>`,
].join("")));
put("firefly.svg", svg(8, 8, `<circle cx="4" cy="4" r="3.6" fill="#F6D896" opacity="0.35"/><circle cx="4" cy="4" r="1.5" fill="#FFF3C4"/>`));
put("sun.svg", svg(22, 22, `<circle cx="11" cy="11" r="5" fill="${P.honey}"/>` + Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4; const c = Math.cos(a), s = Math.sin(a);
  return `<path d="M${(11 + c * 7.5).toFixed(1)} ${(11 + s * 7.5).toFixed(1)} L${(11 + c * 10).toFixed(1)} ${(11 + s * 10).toFixed(1)}" stroke="${P.honey}" stroke-width="1.8" stroke-linecap="round"/>`;
}).join("")));
put("moon.svg", svg(22, 22, `<path d="M14.5 3 A8.5 8.5 0 1 0 19.4 15.6 A7 7 0 0 1 14.5 3 Z" fill="${P.sage}" stroke="#AEB9A0" stroke-width="0.8"/>`));

// ------------------------------------------------------------------ tinted icons (svg(): one color)

const icon = (inner) => svg(16, 16, inner);
put("i-min.svg", icon(`<rect x="3" y="7.4" width="10" height="1.2" fill="#000"/>`));
put("i-max.svg", icon(`<rect x="3.6" y="3.6" width="8.8" height="8.8" fill="none" stroke="#000" stroke-width="1.2"/>`));
put("i-restore.svg", icon(`<rect x="3.6" y="5.6" width="7" height="7" fill="none" stroke="#000" stroke-width="1.2"/><path d="M5.6 5.6 V3.6 H12.4 V10.4 H10.6" fill="none" stroke="#000" stroke-width="1.2"/>`));
put("i-close.svg", icon(`<path d="M4 4 L12 12 M12 4 L4 12" stroke="#000" stroke-width="1.3" stroke-linecap="round"/>`));
put("i-split-right.svg", icon(`<rect x="2" y="3" width="12" height="10" rx="2" fill="none" stroke="#000" stroke-width="1.3"/><path d="M8 3 V13" stroke="#000" stroke-width="1.3"/>`));
put("i-split-down.svg", icon(`<rect x="2" y="3" width="12" height="10" rx="2" fill="none" stroke="#000" stroke-width="1.3"/><path d="M2 8 H14" stroke="#000" stroke-width="1.3"/>`));
put("i-zoom.svg", icon(`<path d="M3 6.5 V3 H6.5 M9.5 3 H13 V6.5 M13 9.5 V13 H9.5 M6.5 13 H3 V9.5" fill="none" stroke="#000" stroke-width="1.3" stroke-linecap="round"/>`));
put("i-plus.svg", icon(`<path d="M8 3 V13 M3 8 H13" stroke="#000" stroke-width="1.5" stroke-linecap="round"/>`));
put("i-trail.svg", icon(`<path d="M2 13 C6 13 5 8 9 8 C12 8 12 4 14 3" fill="none" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="1.6 2.2"/>`));
put("i-folder.svg", icon(`<path d="M2 4.5 Q2 3.5 3 3.5 H6.2 L7.6 5 H13 Q14 5 14 6 V12 Q14 13 13 13 H3 Q2 13 2 12 Z" fill="none" stroke="#000" stroke-width="1.2"/>`));
put("i-branch.svg", icon(`<circle cx="4.5" cy="3.5" r="1.6" fill="none" stroke="#000" stroke-width="1.2"/><circle cx="4.5" cy="12.5" r="1.6" fill="none" stroke="#000" stroke-width="1.2"/><circle cx="11.5" cy="5.5" r="1.6" fill="none" stroke="#000" stroke-width="1.2"/><path d="M4.5 5.1 V10.9 M11.5 7.1 Q11.5 9.5 5 10.6" fill="none" stroke="#000" stroke-width="1.2"/>`));
put("i-leaf.svg", icon(`<path d="M2 14 C2 6 6 2 14 2 C14 10 10 14 2 14 Z M2 14 L9 7" fill="none" stroke="#000" stroke-width="1.3" stroke-linejoin="round"/>`));
put("i-motion.svg", icon(`<path d="M2 10 Q5 4 8 10 T14 10" fill="none" stroke="#000" stroke-width="1.4" stroke-linecap="round"/>`));

console.log("art written to", OUT);

// ------------------------------------------------------------------ the frame: bunting under the tent's ridge
for (const [name, fill, edge] of [["honey", P.honey, "#B8914F"], ["moss", P.moss, "#5E6A4E"], ["sage", P.sage, "#AEB9A0"], ["terra", "#E39B74", "#A5603F"]]) {
  put(`bunting-${name}.svg`, svg(14, 13, `<path d="M0.5 0.5 H13.5 L7 12.5 Z" fill="${fill}" stroke="${edge}" stroke-width="0.7" stroke-linejoin="round"/>`));
}
put("rope-wrap.svg", svg(12, 10, `<path d="M0 2 L12 0 M0 5 L12 3 M0 8 L12 6 M0 11 L12 9" stroke="#C9B699" stroke-width="1.6"/>`));

// ------------------------------------------------------------------ the legion: captain's cape and standard, bundles, anthills
// The captain's cape: honey with a moss lining, flowing back from the neck over the gaster.
const CAPE = `<path d="M29 21.6 Q24 19.4 17 21 Q9.6 22.4 5.2 27.6 Q9 26.8 12 28.2 Q15 24.6 20.4 24.8 Q25.6 25 29.4 24.2 Z" fill="${P.honey}" stroke="#B8914F" stroke-width="0.7" stroke-linejoin="round"/>`
  + `<path d="M5.2 27.6 Q9 26.8 12 28.2 Q8.6 28.6 6.4 30 Z" fill="${P.moss}"/>`
  + `<circle cx="29.2" cy="22.8" r="1.3" fill="${P.terra}" stroke="#A5603F" stroke-width="0.5"/>`;
// The standard: a staff held up front with a small terracotta pennant.
const STAFF = `<path d="M38.6 37.6 L38.6 4" stroke="#6F5940" stroke-width="1.5" stroke-linecap="round"/>`
  + `<path d="M39.2 4.4 L43.6 6.6 L39.2 8.8 Z" fill="${P.terra}" stroke="#A5603F" stroke-width="0.4"/>`
  + `<circle cx="38.6" cy="3.6" r="1.1" fill="${P.honey}"/>`;
// Leaves the squad handed over, bundled on the captain's back.
const BUNDLE = `<path d="M8 18 C9 12.6 14.6 10.6 19.4 12.2 C16.8 16 12.6 18.6 8 18 Z" fill="${P.honey}" stroke="#B8914F" stroke-width="0.6"/>`
  + `<path d="M5.6 20.4 C5.2 14.8 9.8 11.2 14.8 11.4 C13.6 15.6 10.2 19.2 5.6 20.4 Z" fill="${P.leaf}" stroke="${P.leafDark}" stroke-width="0.6"/>`
  + `<path d="M11 20.6 C13 16 17.6 14.6 21.4 16.2 C18.6 19.4 15 21 11 20.6 Z" fill="${P.terra}" stroke="#A5603F" stroke-width="0.6"/>`
  + `<path d="M6.6 22 Q12 23.4 19 20.6" stroke="#6F5940" stroke-width="0.8" fill="none"/>`;
for (const [name, inner] of [["cape", CAPE], ["staff", STAFF], ["bundle", BUNDLE]]) {
  put(`${name}-r.svg`, svg(44, 40, inner));
  put(`${name}-l.svg`, svg(44, 40, mirror(inner)));
}
// An anthill (48 x 26): grows on a clearing while its ants work.
put("anthill.svg", svg(48, 26, [
  `<ellipse cx="24" cy="24.4" rx="22" ry="2" fill="#000" opacity="0.12"/>`,
  `<path d="M2 25 Q8 12 17 7 Q24 3 31 7 Q40 12 46 25 Z" fill="#B49A7C"/>`,
  `<path d="M2 25 Q8 12 17 7 Q24 3 27 4.6 Q18 9 13 25 Z" fill="#C9B699" opacity="0.7"/>`,
  `<ellipse cx="25" cy="8" rx="3.4" ry="1.8" fill="#5C4A36"/>`,
  ...[[10, 21], [16, 16], [33, 13], [38, 20], [22, 19], [29, 22], [20, 11]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.9" fill="#94785A"/>`),
].join("")));
