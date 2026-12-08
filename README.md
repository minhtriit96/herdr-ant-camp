# Ant Camp: a Herdr App layout

*Many little ants. One big mission.*

This is a cozy campsite layout for [Herdr App](https://herdr.dev). Each coding agent is a little ant, and your terminals sit inside the tent. The forest below shows the whole colony:

- **working**: the ant forages in its clearing.
- **blocked**: the ant stops under a flashing red flag.
- **done**: the ant carries a leaf home to the pile by the tent.
- **idle**: the ant dozes by the campfire.

Spaces are clearings and tabs are trails. An agent that starts sub-agents (`hc run`) becomes a caped **captain**, and its squad marches behind it. Each troop shows its own status. Troops that finish hand their leaves to the captain, who carries the bundle home. An anthill grows in a clearing while an ant works there, and the trails wear footprints as leaves come home. Bins of grain by the tent, and a Rations card in the sidebar, show how much of Claude's, Codex's and Antigravity's weekly limits is left and whether it lasts to the reset.

![Ant Camp](screenshot.png)

![Ant Camp at night](screenshot-night.png)

## Install

You need Herdr App 0.1.20 or newer, and you need to have opened it once. Get the repo first:

```sh
git clone https://github.com/minhtriit96/herdr-ant-camp
cd herdr-ant-camp
```

The scripts below copy real files (no links) into `~/.config/herdr-app`, check the mod and switch to the layout. If your `keys.json` has no `layout:Ant-Camp` section, the scripts add it.

```powershell
# Windows
powershell -ExecutionPolicy Bypass -File tools\install.ps1
```

```sh
# macOS / Linux
sh tools/install.sh
```

The macOS / Linux script doesn't edit `keys.json`. It prints the section for you to add.

To install by hand, copy these into `~/.config/herdr-app`:
- `layouts/Ant-Camp.json` and `layouts/Ant-Camp.png`
- `themes/Ant-Camp*.json`
- `mods/ant-camp/`

Then merge `keys.json` into your own keys file.

`ctrl-shift-l` switches back to your other layouts. To remove the layout, delete those files.

## Keys and options

- `ctrl-shift-j`: show or hide the forest.
- `ctrl-shift-b`: show or hide the clearings sidebar. This is Herdr's own key.
- **Settings > Look > Motion** sets how much moves:
  - **Full**: everything moves.
  - **Calm**: ants still walk to show a change, but nothing flashes or flickers.
  - **Still**: nothing moves.

## Rations

The Rations card and the grain bins show each agent's weekly limit as food in store: how much is left, and whether this week's pace lasts to the reset. Hover a row or a bin for "lasts to reset · Thu 15:21"; a week that runs short says "runs short ~tomorrow 20:30" in red. They use real readings only. The banner runs `node` on `mods/ant-camp/rations.mjs` every few minutes, so you need Node.js 18 or newer. It reads local files and asks no server itself; only Antigravity's own `agy usage` reaches Google, as it does when you run it:

- **Codex**: its own session files (`~/.codex/sessions`) carry the account's limits. Nothing to set up.
- **Antigravity**: `agy usage --json`, at most every 10 minutes (it takes a few seconds). Its models share limits in groups (Gemini; Claude and GPT); the row shows the group with the least of its week left, and the hover lists the others. Nothing to set up, as long as `agy` is on your PATH.
- **Claude**: Claude Code gives its weekly limit only to its statusline (Pro, Max and Ultra plans). Until a statusline keeps it, the card says "no weekly reading" and shows today's tokens.

### Claude's rations

Put Ant Camp's tap in front of your statusline in `~/.claude/settings.json`. It saves the limits to `ant-camp/rations.json` in Claude Code's config folder (`~/.claude`, or `$CLAUDE_CONFIG_DIR`), then hands the statusline on unchanged:

```json
"statusLine": {
  "type": "command",
  "command": "node ~/.config/herdr-app/mods/ant-camp/rations-tap.mjs -- <your current statusline command>"
}
```

On Windows, write the full path (`C:/Users/<you>/.config/herdr-app/mods/ant-camp/rations-tap.mjs`), since `~` isn't expanded there. With no statusline of your own, leave out `-- …`. If you use [Herdr Power Tools](https://github.com/stefanoginella/herdr-powertools)' statusline, Ant Camp reads its cache too, so you don't need the tap. A Claude reading appears after the next reply in any session.

More than one Claude account? Ant Camp reads every Claude Code config folder: `~/.claude`, any other `~/.claude*` folder (such as `~/.claude-work`) and `$CLAUDE_CONFIG_DIR`. So a second account kept apart with `CLAUDE_CONFIG_DIR` is found even though Herdr App doesn't see that variable. Each folder is its own account: today's tokens add up, and the row shows the account that replied last, with the others in the hover. Put the tap in the `settings.json` of each folder you want to see. A folder outside your home that isn't named `.claude*` is found only when Herdr App itself has `CLAUDE_CONFIG_DIR`.

## Try it without a real agent

`tools/demo-ant.mjs` pretends to be an agent. It reports a status to Herdr with OSC 7501:

```sh
node tools/demo-ant.mjs claude working:10 done      # forages 10s, then carries a leaf home
node tools/demo-ant.mjs codex working:6 blocked     # stops and asks for you
node tools/demo-ant.mjs pi idle:4 working:8 idle    # leaves the fire, works, rests again
```

To try a captain and its squad, add `--squad <app>:<state>:<seconds>:...`. Each one starts a sub-agent with `hc run`. A last step of `exit` makes the helper finish and leave:

```sh
node tools/demo-ant.mjs claude working:16 done --squad codex:working:6:done --squad gemini:working:8:done:2:exit --squad agy:working:10:blocked
```

Run each one in its own tab. The gear depends on the app name you give:
- `claude`: scarf
- `codex`: pack
- `pi`: leaf hat
- `gemini`: satchel
- `agy`: cap
- anything else: neckerchief

## Layout of this repo

- `layouts/Ant-Camp.json`: the window (banner, sidebar, tent frame, forest).
- `themes/Ant-Camp.json`, `themes/Ant-Camp-Night.json`: oat-milk day and forest-ink night.
- `mods/ant-camp/`: the one mod behind every block. `props.role` picks banner, clearings, rail, pane or forest.
- `mods/ant-camp/rations.mjs`, `rations-tap.mjs`, `ration-math.js`: the rations' reader, the Claude statusline tap and the forecast. Test them with `node --test mods/ant-camp/rations.test.mjs`.
- `mods/ant-camp/camp.test.mjs`: the forest's walks and the ants' names under Node, with a stub in place of Herdr's modules. Run it with `node --test mods/ant-camp/camp.test.mjs`.
- `tools/gen-art.mjs`: writes every SVG in `mods/ant-camp/art`. Run it with `node tools/gen-art.mjs`.
- `RECIPE.md`: the brief to rebuild it from scratch.
- `preview.png`: the 1280x800 gallery cover. `node tools/make-cover.mjs` draws it from `tools/cover.html` and `screenshot.png` with a headless Edge or Chrome.

## Credits

- Fonts:
  - [Fraunces](https://github.com/undercasetype/Fraunces)
  - [DM Sans](https://github.com/googlefonts/dm-fonts)
  - [IBM Plex Mono](https://github.com/google/fonts/tree/main/ofl/ibmplexmono)
  - All three are under the SIL Open Font License. The licences are in `mods/ant-camp/fonts/`.
- The art is drawn in code by `tools/gen-art.mjs`.
