// Where things are in the forest scene, from its size and the spaces: the tent and its front
// yard (hub, campfire, leaf pile), one clearing per space, and the trails between them.

export const TENT_W = 160, TENT_H = 130;
export const ANT_SCALE = 0.8;

/** Points along a cubic bezier, including both ends. */
function bezier(a, c1, c2, b, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push({
      x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
      y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
    });
  }
  return pts;
}

/** The scene's fixed places for a W x H forest and the given spaces (in order). */
export function world(W, H, spaces) {
  const cx = Math.round(W / 2);
  const groundTop = 58;
  const tentBottom = Math.min(H - 52, 196);
  const hub = { x: cx, y: tentBottom + 12 };
  const front = { x: cx, y: tentBottom + 30 };
  const fire = { x: cx - 150, y: tentBottom + 26 };
  const pile = { x: cx + 128, y: tentBottom + 22 };
  // the rations' bins stand against the tent's right side, above the leaf pile
  const larder = { x: cx + 112, y: tentBottom - 12 };

  // clearings: alternately right and left of the tent, near ones first, on two rows
  // the left edge leaves room for the camp journal (bottom left, shown from 760px)
  const gapFromTent = 250, right = 160, left = W >= 760 ? 390 : 112;
  const zones = { right: [cx + gapFromTent, W - right], left: [Math.min(left, cx - gapFromTent), cx - gapFromTent] };
  const sides = { right: [], left: [] };
  spaces.forEach((s, i) => sides[i % 2 === 0 ? "right" : "left"].push(s));
  const rowA = groundTop + 58, rowB = Math.max(rowA + 50, H - 44);
  const clearings = new Map();
  for (const side of ["right", "left"]) {
    const list = sides[side];
    const [z0, z1] = zones[side];
    const span = Math.max(0, z1 - z0);
    list.forEach((s, k) => {
      const f = list.length === 1 ? 0.35 : k / (list.length - 1);
      // near the tent first: right side grows rightwards, left side leftwards
      const x = side === "right" ? z0 + span * f : z1 - span * f;
      const y = k % 2 === 0 ? rowA + (side === "left" ? 8 : 0) : rowB;
      const room = list.length > 1 ? span / (list.length - 1) : 160;
      const rx = Math.max(36, Math.min(74, room * 0.55));
      const c = { id: s.id, name: s.name, x: Math.round(x), y: Math.round(y), rx, ry: 19, side, space: s };
      const end = { x: c.x + (side === "right" ? -rx * 0.55 : rx * 0.55), y: c.y + 8 };
      const dx = end.x - hub.x;
      c.trail = bezier(hub, { x: hub.x + dx * 0.32, y: hub.y + 26 }, { x: hub.x + dx * 0.72, y: end.y + (hub.y - end.y) * 0.45 + 14 }, end, 12);
      clearings.set(s.id, c);
    });
  }
  return { W, H, cx, groundTop, tentBottom, hub, front, fire, pile, larder, clearings, roomy: W >= 760 };
}

/** Where an ant stands in its spot: a few places around a center, spreading out with more ants. */
const AROUND = [[-34, 3], [30, 5], [-2, -8], [8, 13], [-58, -4], [56, -3], [-28, 15], [38, -11], [-66, 10], [66, 9]];
export function slotAround(center, k, spread = 1) {
  const [dx, dy] = AROUND[k % AROUND.length];
  const ring = Math.floor(k / AROUND.length);
  return { x: center.x + dx * spread + ring * 12, y: center.y + dy + ring * 6 };
}

/** A place around the campfire: a ring, facing the fire. */
export function slotFire(fire, k, n) {
  const count = Math.max(n, 5);
  const grow = Math.max(0, n - 6);
  const a = Math.PI * 0.95 + (k / count) * Math.PI * 2;
  return { x: fire.x + Math.cos(a) * (46 + grow * 6), y: fire.y + 6 + Math.sin(a) * (13 + grow * 1.5) };
}

export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
