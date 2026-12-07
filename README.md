# Ant Camp: a Herdr App layout

*Many little ants. One big mission.*

This is a cozy campsite layout for [Herdr App](https://herdr.dev). Each coding agent is a little ant, and your terminals sit inside the tent. The forest below shows the whole colony:

- **working**: the ant forages in its clearing.
- **blocked**: the ant stops under a flashing red flag.
- **done**: the ant carries a leaf home to the pile by the tent.
- **idle**: the ant dozes by the campfire.

Spaces are clearings and tabs are trails. An agent that starts sub-agents (`hc run`) becomes a caped **captain**, and its squad marches behind it. Each troop shows its own status. Troops that finish hand their leaves to the captain, who carries the bundle home. An anthill grows in a clearing while an ant works there, and the trails wear footprints as leaves come home.

![Ant Camp](preview.png)

![Ant Camp at night](preview-night.png)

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
- `tools/gen-art.mjs`: writes every SVG in `mods/ant-camp/art`. Run it with `node tools/gen-art.mjs`.
- `RECIPE.md`: the brief to rebuild it from scratch.

## Credits

- Fonts:
  - [Fraunces](https://github.com/undercasetype/Fraunces)
  - [DM Sans](https://github.com/googlefonts/dm-fonts)
  - [IBM Plex Mono](https://github.com/google/fonts/tree/main/ofl/ibmplexmono)
  - All three are under the SIL Open Font License. The licences are in `mods/ant-camp/fonts/`.
- The art is drawn in code by `tools/gen-art.mjs`.
