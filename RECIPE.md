# Ant Camp

A cozy campsite for your coding agents. Each agent is a little ant and the terminal sits inside the tent. Below it the forest shows the whole colony. A space is a clearing in the woods and a tab is a trail. Working ants forage in their clearing, and an ant that needs you stops under a flashing red flag. An ant that finishes carries a leaf home to the pile by the tent, and resting ants doze by the campfire. An agent that starts sub-agents becomes a caped captain, and its squad marches behind it. Bins of grain by the tent show how much of each agent's weekly limit is left. Light (oat milk) and night (forest ink) themes follow the system. *Many little ants. One big mission.*

![Ant Camp](preview.png)

## What you see

Top to bottom:

- **Banner**, 52px, `chrome` background with a 1px `border` line under it. It drags the window, and a double-click maximizes it. From left to right:
  - A 30x26 tent logo, then "HERDR" (Fraunces 72pt Soft, 17px, 700) above "the little ant camp" (DM Sans 11px, italic, `muted`).
  - A divider, then the breadcrumb: a signpost, the clearing (space) name, `›`, a dotted trail icon and the tab name.
  - Four pill plaques, 28px tall, radius 14, `surface` with a `border` outline:
    - **ants**: a portrait and the agent count.
    - **foraging**: a `working` dot and the working count.
    - **need you**: a red flag and the blocked count. It turns terracotta when the count is above 0.
    - **brought home**: a leaf and the pile count. Hidden below 900px.
  - The tagline "Many little ants. One big mission." in `dim` italic, shown only above 1400px.
  - A "motion" chip showing the current Motion option.
  - A sun (08:00–17:30) or moon icon, then the clock (IBM Plex Mono 13px).
  - Minimize, maximize/restore and close buttons, where the system draws none (Windows, Linux). Close turns `blocked`-red on hover.
- **Middle row**: the sidebar on the left and the tent on the right, with a 1px `border` divider between them.
  - **Clearings sidebar**: 264px (200–420), `chrome`.
    - Heading "Clearings" (Fraunces 16px) with the space count.
    - Then one card per space, radius 12. The shown space's card uses `background` with an `input` outline. The others use `chrome` with a `border` outline.
    - Each card has:
      - A signpost.
      - The space name (Fraunces 14px).
      - "N ants · \<status word\>" in that status's colour.
      - A red flag badge with the blocked count.
    - Inside each card, one row per tab, radius 8. The selected tab is `selected`. Each row has a dotted trail icon tinted by the tab's status, the tab name, and "N panes" when the tab is split.
    - Under each tab, one chip per agent, 24px tall: a 20px round portrait on sage mist (`#DCE3D1`), the ant's name, and a status dot. Blocked chips get a red outline and focused chips an `accent` one.
    - **Rations** card above the buttons, kept small so the clearings keep their room: radius 10, `surface` with a `border` outline, one 18px line per agent used on this machine (Claude, Codex, Antigravity):
      - a 16px portrait in that agent's gear and its name (11px, 600; 42px wide, 64 when Antigravity is there)
      - a 5px bar of what its weekly limit has left, moss (honey when 30% or less is left, `blocked` when it runs short), and the share left in mono ("54%")
      - with no weekly reading: "no weekly reading" and the tokens used today ("105M today") instead of the bar
      - when the week runs short, a red line under it: "runs short ~tomorrow 20:30 · resets Wed 18:14"
      The hover says the rest: used and left, the verdict ("lasts to reset · Thu 15:21"), the 5-hour window, today's tokens and when it was read. The card is hidden until the first reading, and when neither agent was ever used here.
    - At the bottom, two buttons: **+ New trail** and **+ New clearing**.
    - With no spaces, a tent and "The camp is quiet." show instead.
  - **The tent**: a frame around the terminals.
    - Top, 22px: a 10px terracotta canvas band (`#C77D59`, or `#9E5C3D` on dark themes) with a dashed stitch line. Under it hangs bunting, 14x13 triangles in honey, moss, terra and sage, 26px apart.
    - Left and right, 12px each: wooden poles (`#94785A`) with rope lashings every 140px.
    - Bottom, 12px: an earth sill (`#B49A7C`) with tufts of grass.
    - Inside, the active tab on `canvas` with 8px padding. Panes are 8px apart, radius 8, with a 1px `border` outline. The focused pane gets a 2px `accent` outline (terracotta on light themes, honey on dark ones). A single pane is framed too.
    - **Pane header**, 30px:
      - With an agent: a 22px portrait of the ant, its name (13px, 700), "\<program\> · \<gear\>", and a status pill (dot and word in the status colour).
      - Without one: a mini tent and the program name.
      - Then the terminal title (`muted`, truncated) and the folder (a folder icon and the last path part) with its git branch.
      - Then split right, split down, zoom and close buttons, 22px each.
      - The focused pane's header is `selected` with an `accent` line under it.
- **Forest**: 270px (180–420). The camp is seen from the side.
  - **Sky**: the top 58px, a gradient that follows the clock:
    - dawn: `#F3E2C8` to `#DCE3D1`
    - day: `#E4EBDC` to `#DCE3D1`
    - dusk: `#EFC9A4` to `#D8C9B8`
    - night: `#1F2A2C` to `#2B3631`, with twinkling stars
  - A far line of pale pines, with nearer pines and oaks at both ends.
  - **Ground**: `#E7DCC4`, or `#4C5241` at night. It is sprinkled with seeded grass, flowers, stones, ferns, mushrooms, acorns and bushes, kept off the tent and the clearings.
  - **The tent**: 160x130 and centred, its base at y = min(H−52, 196). It has a glowing honey doorway, a lantern, and a wooden "HERDR" sign to its left.
  - **The campfire**: 150px left of the tent. Two flame drawings flicker.
  - **The rations' bins**: against the tent's right side (112px right of centre, 12px above the tent's foot), one per agent with a weekly reading. Each is a 22x26 bin, `#EADFC8` with a 2px earth outline and two faint slats, filled from the bottom with grain as high as the week has left (honey; darker honey when low; terracotta when it runs short), a few seeds on top. The agent's portrait (16px) sits on its lid and "N%" left under it (red when it runs short). A soft shadow sits under the row.
  - **The leaf pile**: 128px right of the tent. Up to 18 leaves in green, gold and rust are drawn, with a "N leaves" label.
  - **The clearings**, one per space, are pale ellipses (rx 36–74, ry 19). Spaces alternate right and left of the tent, nearest first, on two rows: 116px down and H−44.
    - Each has a wooden signpost with the space's name (Fraunces 11px, oat on earth) and a status dot. The shown space's signpost has a honey outline.
  - **The trails** join the tent's front to each clearing. They are bezier curves drawn as a 10px `#CDBB9C` band with a dotted `#94785A` centre line. Short trails also link the yard to the fire and the pile.
  - **The ants** are side-view sprites, 35x32 (0.8 × 44x40). Captains are 0.94 and troops 0.66. Each wears gear for its program:
    - Claude: terracotta scarf
    - Codex: moss backpack
    - pi: leaf hat
    - Gemini: honey satchel
    - Antigravity: brown cap
    - anything else: a sage neckerchief
  - **Captains** wear a honey cape with a moss lining and hold a staff with a terracotta pennant. A plate under them always shows "<name> · <squad size>". Leaves a troop handed over ride as a bundle on the captain's back.
  - **Anthill** (48x26 at full size): rises in a clearing while an ant works there. It is 26px wide under 3 minutes, 36px under 15 minutes, and 46px after that. It is drawn at the clearing's inner edge.
  - **Footprints**: paired 2px dots along a trail, one per leaf brought home from that clearing, up to 14.
  - **Camp journal**: bottom left, 260px wide, oat with an earth outline. It shows the last 4 events with their age. It is hidden below 760px.
  - Dusk adds a warm terracotta tint and night a dark veil. The ants stay bright on top.

## How it behaves

- **working**: the ant forages in its space's clearing, facing the centre. Its legs scurry, it bobs, and crumbs fly up. Its tab's trail icon and its space's dot turn `working`.
- **blocked**: the ant stops in its clearing with a red ring under it, a flashing red flag, a "needs you" pill and its name shown. The sidebar chip gets a red outline, the space shows a flag badge, and the "need you" plaque turns red. Clicking that plaque focuses the most recently blocked agent (`agent.focus`).
- **done**: the ant carries a leaf home. It walks along its clearing's trail to the tent's front and then to the pile, where the leaf lands: the pile grows and the count goes up. Then it waits beside the pile with a honey sparkle.
- **idle**: the ant dozes by the campfire, in a ring facing the fire, with a floating "z". If an agent goes straight from working to idle, it first takes its leaf to the pile, pauses there for 0.7s, then goes to the fire.
- **When a status changes**, the ant walks there along the trails at 95 px/s, facing the way it walks. An ant changing course mid-walk starts from where it is.
- **Captain and squad**:
  - A pane agent that starts sub-agents with `hc run` becomes a captain. Its live sub-agents that report a status are its troops, grandchildren included.
  - Troops work, rest and wait beside their captain: in its clearing, in the ring round the fire, or by the pile.
  - When the captain moves, troops follow along the same trails in single file, each setting off 320ms after the one before.
  - Each troop shows its own status: a flag when blocked, crumbs when working, a held-up leaf and a sparkle when it has finished.
  - A finished troop holds its leaf until the squad is home, then puts it on the pile. A troop that goes back to work and finishes again keeps the new leaf in a bundle on its back.
  - A troop that leaves while holding a leaf hands it to the captain ("handed its leaf to", or "handed 2 leaves to" with a bundle). The captain carries it as a bundle and puts it down with its own: "brought 2 leaves home".
  - A new recruit steps out of its captain and walks to its place.
- **Gaining and losing ants**: a new agent appears in its spot without walking. An agent that goes away simply leaves, and a troop goes "back to the nest".
- **Names**: unique across the colony, picked from 24 names by address. A newcomer never takes a name already in the camp, and an ant keeps its name while it stays, even when others leave. A pane's own name wins.
- **The campfire glow** widens and warms with each ant resting there, up to 5.
- **Journal entries**: "joined <captain>'s squad", "finished its part for", "handed its leaf to", "set off foraging", "needs you", "brought a leaf home from \<space\>", "is resting by the fire", "joined the camp" and "left the camp".
- **Clicks**:
  - An ant in the forest, or its chip in the sidebar, focuses that agent.
  - A clearing's signpost or a sidebar card selects that space.
  - A trail row selects that tab.
  - **+ New trail** runs `tab.new` and **+ New clearing** runs `space.new`.
  - Pane header buttons split, zoom or close that pane.
  - The motion chip opens Settings > Look.
- **Hovers**: ants, chips, plaques, the tent and the pile show tooltips (name, program, status, how long, space › tab).
- **Keys**:
  - `ctrl-shift-j` toggles the forest. It comes from this layout's `keys.json` section.
  - `ctrl-shift-b` toggles the sidebar. It is Herdr's global key, and the sidebar's id is `sidebar`.
- **Motion option** (Settings > Look):
  - **Full** is everything above.
  - **Calm**: ants still walk to show a change, but nothing flashes, bobs or flickers.
  - **Still**: nothing moves at all. Ants appear in their new spot, and leaves land at once.
- **The sky** follows the clock: dawn 05:30, day 08:00, dusk 17:30, night 20:00. At night the door and fire glow brighter and fireflies drift.
- **Rations**: the banner reads them when it starts, then every 2 minutes while an ant works and every 10 otherwise, and shares them with the sidebar and the forest (`setShared("antcamp.rations")`). The forecast carries the week's pace so far on to the reset; a week's first hours count as a whole day. The verdict is said to the half hour. Hovers on a row or a bin show the used and left share, the 5-hour window, today's tokens and when it was read. Nothing about them moves.
- **The pile** survives restarts and is shared with the banner's plaque. The command palette entry **Ant Camp: empty the leaf pile** (`ant-camp.reset`) sets it back to 0 and clears the journal.

## Built from

- **Layout** `layouts/Ant-Camp.json`: a root `column` with no title bar.
  - Root settings:
    - `theme {light: "Ant-Camp", dark: "Ant-Camp-Night"}`
    - `font` "IBM Plex Mono" at 14, `ui_font` "DM Sans"
    - `terminal_padding [10, 8]`
    - `background canvas`
    - `preview layouts/Ant-Camp.png`
    - option `motion` (choice full/calm/still)
  - Children:
    - `banner`: block, 52px fixed, `window_drag`.
    - `camp`: row with a `border` divider.
      - `sidebar`: column, 264px (200–420), holding the `clearings` block.
      - `tent`: column, not resizable, holding:
        - `rail-top` (22px)
        - `inside`: a row of `rail-left` (12px), `main`, `rail-right` (12px)
        - `rail-bottom` (12px)
    - `forest`: block, 270px (180–420).
  - `main` is `{tab: "active"}` with padding 8. Its pane frame: `gap 8`, `radius 8`, `background "background"`, `border {1, border}`, `focus {2, accent}`, `lone true`, and `header {mod ant-camp, props {role: "pane"}, height 30, position top, reveal always}`.
- **Themes**: `themes/Ant-Camp.json` (oat `#F4EFE4`, ink `#343D32`, accent terracotta) and `themes/Ant-Camp-Night.json` (`#262D25`, `#E9E2D2`, accent honey). Each sets all panel colours and 16 ANSI colours.
- **Mod** `mods/ant-camp`: one mod. `main.js` picks a role from `props.role`. With no role (a bare `herdr-app check`) it stacks every role.
  - `banner.js`
  - `clearings.js`
  - `rail.js` (`props.side`: top, left, right or bottom)
  - `pane.js` (`props.pane`)
  - `forest.js` with `world.js` (geometry: tent, yard, clearings, bezier trails, slots)
  - `colony()` in `kit.js` builds the units: `agents()` plus the troops from `terminals()`. It climbs `parent` to the agent, keeps only `state: "live"` terminals with a `status`, and maps `error` to blocked. Banner, sidebar, pane header and forest all use it.
  - Shared: `kit.js` (palette, fonts, names, gear, status words, motion, portraits) and `ui.js`.
  - Rations: `pantry.js` (the reading loop the banner starts, the sidebar card and the forest bins), `ration-math.js` (forecast, verdict words, the only-rises merge; pure), `rations.mjs` (the reader Node runs) and `rations-tap.mjs` (the optional Claude statusline tap). `rations.test.mjs` tests the three under `node --test`. A `package.json` with `"type": "module"` lets Node load `ration-math.js` as a module.
  - `camp.test.mjs` runs the forest under `node --test`, with a stub in place of gpui-kit, gpui-base and herdr that draws nothing and serves each test's agents, terminals and spaces.
- **`herdr` functions**: `agents()`, `terminals()`, `spaces()`, `panes()`, `focused()`, `theme()`, `settings()`, `layoutOptions()`, `props()`, `shared` / `setShared("antcamp.pile")`, `window()`, `checking()`, `nextCommand()` (the forest listens for `reset`, declared as a `palette` entry in `mod.json`), and `localStorage` (`antcamp.pile`, `antcamp.journal`, `antcamp.wear`).
- **Commands**: `agent.focus {terminal}`, `space.select {id}`, `tab.select {id}`, `tab.new`, `space.new`, `pane.focus`, `pane.split {pane, direction}`, `pane.zoom`, `pane.close`, `window.minimize|maximize|close`, `app.settings {section: "look"}`, `layout.toggle {id: "forest"}`.
- **Animation**: all native (`loop` on opacity/top, `transition` on left/top). Walk frames are two leg drawings crossfading. The only timers:
  - a 100ms data timer, only while an ant walks, to start each leg
  - a once-a-minute clock in the banner, forest and sidebar
  - the banner's 30-second check whether the rations are due a reading
- **Art**: `tools/gen-art.mjs` writes every SVG in `mods/ant-camp/art`:
  - ants in poses stand, a and b, facing right and mirrored left
  - gear per kind, the carried leaf, the captain's cape, staff and bundle, and the anthill
  - tent, mini tent, sign, signpost, fire logs, two flames, lantern
  - leaves, flag, spark, crumb, pines, oak, bush, grass, mushroom, stone, acorn, fern, flower, firefly, sun, moon, bunting, rope
  - tinted `i-*.svg` icons
- **Fonts**: static TTFs in `mods/ant-camp/fonts`, all OFL with licences included: Fraunces 72pt Soft (SemiBold, Bold), DM Sans (Regular, Medium, Bold) and IBM Plex Mono (Regular, Medium, SemiBold).
- **Programs and files**: the banner runs `node mods/ant-camp/rations.mjs` (from `appHome()`) with `exec`. It reads, and only reads, outside its own folder:
  - Codex's session files (`~/.codex/sessions`, or `$CODEX_HOME`): each `token_count` event's `rate_limits` (the window of 10080 minutes is the week, 300 the 5 hours) and `last_token_usage`. Lines are read from the end of each file, back to midnight or to the newest weekly reading, at most 8 days.
  - Claude Code's config folders: `$CLAUDE_CONFIG_DIR`, `~/.claude` and any other `~/.claude*` folder with a `projects` folder. In each, the transcripts changed today (`projects`) for today's tokens, and the limits a statusline kept: `ant-camp/rations.json` from the tap, or Herdr Power Tools' `statusline/.usage-cache.json`. Each folder is its own account: tokens add up, and the row and bin show the one read last, with the others in the hover.
  - Antigravity, when `~/.gemini/antigravity-cli` or `~/.gemini/antigravity` exists: it runs `agy usage --json` (only with `--agy`, which the banner passes at most every 10 minutes and keeps the last answer in between). `agy` asks Google for the quota; the camp itself asks no server.
  The optional tap writes `ant-camp/rations.json` in its config folder (`$CLAUDE_CONFIG_DIR` or `~/.claude`), and only if you put it in your statusline.

## Watch out

- **No rotation in GPUI**: ants are side views, so every sprite and accessory needs a right and a mirrored left file. Walking is two leg frames crossfading on opacity loops, not a frame timer.
- **Declare transitions every render**: `transition("left"/"top")` must be on every render (16ms when standing). GPUI only animates changes made after a transition exists, so adding it on the render that sets the first target makes that leg jump.
- **Sizes**: `on_size_change` sizes are window pixels. Divide them by `settings().zoom`.
- **`paint_path`**: it lives on the window object. Use `globalThis.window.paint_path`, because `window` may be shadowed by herdr's `window()` import. Coordinates are px inside the element, so give it `absolute().left(0).top(0).size_full()`.
- **`flex_shrink()`** needs a number in this build. Calling it bare fails the check with "expected a number, got nil".
- **Font family names** come from the files, not the file names: "Fraunces 72pt Soft", "DM Sans" and "IBM Plex Mono". Variable fonts were avoided.
- **Sub-agents are not in `agents()`** (they have no pane). They come from `terminals()`, whose rows carry `parent`, `status`, `program`, `report.app`, `state` and `created_ms`. `agent.focus {terminal}` works on them too.
- **Size first**: the forest renders once at a default size before `on_size_change` reports the real one. A resize snaps every ant to its new spot. Walking there would make every ant stroll across the scene on start.
- **Herdr turns working→idle into `done`** when you weren't looking. Count leaves on both paths, but only once per walk. Ants already done or idle when the forest starts don't add leaves.
- **Colours**: dark ant sprites vanish on night panels, so the sidebar, banner and headers draw ants on a sage-mist disc.
- **Space limit**: the scene fits about 6–8 spaces before clearings crowd. A big squad (6 or more) crowds its clearing. The left zone starts at 390px to leave room for the journal. Very long space names are cut at 18 characters on signposts.
- **Notifications**: Herdr's toasts appear bottom right, over the forest's right edge.
- **Claude's weekly limit is only in its statusline's input** (`rate_limits.seven_day` `{used_percentage, resets_at}` in epoch seconds, for Pro, Max and Ultra, after a session's first reply). Without the tap or Power Tools' cache there is no Claude reading: say "no weekly reading", never guess one. Every session redraws its statusline with its own last reading, so an idle session can write an older, lower one: within one window (resets within 3 hours) a reading only rises, and a newer window replaces it. A reset of the limit in the middle of a window isn't seen until the window ends. Herdr App runs the reader without the `CLAUDE_CONFIG_DIR` a person sets for Claude Code, so the reader finds config folders by name (`~/.claude*`) as well as by that variable.
- **Antigravity's quota comes in model groups** (`command.data.groups[].buckets[]`: `window` "weekly" or "5h", `remaining_fraction` 0–1, `reset_time` ISO). A group not used this week says `1970-01-01T00:00:00Z`: no reading from it. Lead with the used group with the least of its week left and name it in the hover. `agy usage` takes about 4 seconds and goes to Google, so don't run it on every reading. Its label is wider than the others: the name column grows to 64px when it is there. It keeps no token counts the camp can read (its conversations are SQLite with protobuf blobs), so its row has no "today".
- **Bins** start 26px left of the larder point and grow to the right, so a third bin doesn't reach the tent's guy rope.
- **Codex readings to leave out**: a sub-agent's thread starts with a copy of its parent's history, stamped at its own start, so events within 50ms of another in the same file are copies; and a model's own limits (`limit_name`, or a `limit_id` other than `codex`, such as `premium` with empty windows) are not the account's.
- **Tokens** count every kind alike (input, output, cache writes and reads), so a day of Claude Code is often tens of millions. A reply streams over several transcript lines with the same message id; count it once.
- **Reduced motion**: the camp can't read the system's reduced-motion setting. The Motion option is the switch: Calm or Still.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/ant-camp` passes. `herdr-app do layout.switch '{"name":"Ant-Camp"}'` shows the layout, and `herdr-app status` lists no errors.
- `node --test mods/ant-camp/rations.test.mjs mods/ant-camp/camp.test.mjs` passes, and `node mods/ant-camp/rations.mjs` prints a reading for every agent used on the machine.
- With Codex used this week, the sidebar's Rations card shows its share left and the forest a Codex bin with the same N%. A Claude Code session with the tap in its statusline adds a Claude row and bin after its next reply; without it the row says "no weekly reading".
- With `node tools/demo-ant.mjs claude working:10 done` in a tab:
  - a scarfed ant forages in that space's clearing
  - after 10s it walks the trail carrying a leaf
  - the pile and the "brought home" plaque each go up by one
- With `node tools/demo-ant.mjs codex working:6 blocked`:
  - the ant stops under a flashing flag with "needs you"
  - the plaque shows 1 in red
  - clicking the plaque focuses that tab
- With `node tools/demo-ant.mjs claude working:16 done --squad codex:working:6:done --squad gemini:working:8:done:2:exit --squad agy:working:10:blocked`:
  - the claude ant is a caped captain with "· 3"
  - the sidebar shows "squad of 3" and the pane header shows "captain of 3"
  - codex holds up a leaf, gemini hands its leaf over (bundle on the captain's back), and agy gets a flag
  - at 16s the squad files home behind the captain, the journal says "brought 2 leaves home", and the pile counts 3 leaves
- Clicking an ant focuses its terminal, and the honey ring moves to it.
- `ctrl-shift-j` hides and shows the forest, and `ctrl-shift-b` the sidebar.
- Motion: Still stops every loop, and ants appear in their new spots.
- With the system in dark mode, the panels switch to Ant-Camp-Night.
