// node --test mods/ant-camp/camp.test.mjs
// The forest's walks and the ants' names, under Node. gpui-kit, gpui-base and herdr only exist in
// Herdr App, so a stub stands in for them: it draws nothing and serves the live data each test
// puts on globalThis.camp. What's tested is the camp's own logic, not how it looks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const STUB = "data:text/javascript," + encodeURIComponent(`
  const el = new Proxy(function () {}, { get: (_t, k) => (k === "then" ? undefined : () => el), apply: () => el });
  export const div = () => el, image = () => el, svg = () => el, h_flex = () => el, v_flex = () => el;
  export const PathBuilder = { stroke: () => el, fill: () => el }, Background = { linear_gradient: () => el };
  export class View {}
  const live = () => globalThis.camp;
  export const agents = () => live().agents, terminals = () => live().terminals, spaces = () => live().spaces;
  export const layoutOptions = () => ({ motion: live().motion }), settings = () => ({}), theme = () => ({});
  export const focused = () => null, run = () => null, checking = () => false, props = () => ({}), appHome = () => "";
  export const shared = () => null, setShared = () => null, nextCommand = () => new Promise(() => {}), exec = async () => ({});
  globalThis.window = { paint_path: () => el };
`);
register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(spec, ctx, next) {
    return ["gpui-kit", "gpui-base", "herdr"].includes(spec) ? { url: ${JSON.stringify(STUB)}, shortCircuit: true } : next(spec, ctx);
  }
`));
const { default: Forest } = await import("./forest.js");
const { colony, antName } = await import("./kit.js");

const store = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) } });
const cx = { timer: { every: () => ({ cancel() {} }) }, spawn() {}, notify() {} };
const agent = (address, status) => ({ address, status, space: "s1", space_name: "camp", tab: "x", tab_name: "trail" });

/** A fresh forest, rendered as Herdr would: each frame at time `at` (ms) and size W x H. */
function camp(t, motion = "full") {
  store.clear();
  let clock = 0;
  t.mock.method(Date, "now", () => clock);
  globalThis.camp = { motion, agents: [], terminals: [], spaces: [{ id: "s1", name: "camp", active: true, tabs: [] }] };
  const f = new Forest();
  f.init({}, cx);
  return {
    f,
    frame(at, { W = 1200, H = 300, agents, terminals } = {}) {
      clock = at;
      if (agents) globalThis.camp.agents = agents;
      if (terminals) globalThis.camp.terminals = terminals;
      f.W = W; f.H = H;
      f.render(cx);
    },
  };
}

test("an ant walking when the forest gets taller still reaches its spot", (t) => {
  const { f, frame } = camp(t);
  frame(0, { agents: [agent("t1", "working")] });
  frame(1000, { agents: [agent("t1", "idle")] }); // work ends: off to the fire, by the pile
  assert.ok(f.mob.get("t1").path, "it sets off");
  frame(2500);
  frame(2600, { H: 340 }); // dragged taller mid-walk: the fire stays where it was
  frame(60_000, { H: 340 });
  const m = f.mob.get("t1");
  assert.equal(m.spot.kind, "fire");
  assert.deepEqual([Math.round(m.x), Math.round(m.y)], [Math.round(m.spot.x), Math.round(m.spot.y)]);
  assert.equal(f.pile, 1, "and the leaf it carried still lands");
});

// a captain (t1) and its troop (t2), a sub-agent it started
const troop = (status) => [{ address: "t2", parent: "t1", state: "live", status, created_ms: 1 }];

for (const motion of ["full", "still"]) {
  test(`a troop that finishes twice before the squad is home brings both leaves (${motion})`, (t) => {
    const { f, frame } = camp(t, motion);
    frame(0, { agents: [agent("t1", "working")], terminals: troop("working") });
    frame(1000, { terminals: troop("done") }); // holds up its leaf
    frame(2000, { terminals: troop("working") });
    frame(3000, { terminals: troop("done") });
    assert.equal(f.pile, 0);
    frame(4000, { agents: [agent("t1", "done")] }); // the squad comes home
    frame(60_000); // every walk over
    assert.equal(f.pile, 3, "the captain's leaf and both of the troop's");
  });
}

test("a troop that leaves with two leaves hands both to its captain", (t) => {
  const { f, frame } = camp(t, "still");
  frame(0, { agents: [agent("t1", "working")], terminals: troop("working") });
  frame(1000, { terminals: troop("done") });
  frame(2000, { terminals: troop("working") });
  frame(3000, { terminals: troop("done") });
  frame(4000, { terminals: [] }); // the helper finishes and goes
  assert.equal(f.mob.get("t1").bundle, 2);
  frame(5000, { agents: [agent("t1", "done")] });
  assert.equal(f.pile, 3);
});

test("an ant keeps its name when another leaves", () => {
  /** The colony made of these agents: address -> name. */
  const names = (list) => {
    colony(list.map((a) => agent(a, "working")), [], null);
    return Object.fromEntries(list.map((a) => [a, antName({ address: a })]));
  };
  assert.equal(names(["t5"]).t5, names(["t10"]).t10, "t5 and t10 pick the same name first");
  const before = names(["t5", "t10", "t999"]); // so t10 takes the next free one
  assert.notEqual(before.t10, before.t5);
  assert.deepEqual(names(["t10", "t999"]), { t10: before.t10, t999: before.t999 }, "t5 leaves: the others keep theirs");
  const back = names(["t5", "t10", "t999", "t1000"]);
  assert.equal(back.t10, before.t10);
  assert.equal(new Set(Object.values(back)).size, 4, "newcomers take free names only");
});
