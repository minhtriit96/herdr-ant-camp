// Writes preview.png, the 1280x800 gallery cover, from tools/cover.html and screenshot.png with
// a headless Edge or Chrome:  node tools/make-cover.mjs   (or BROWSER=/path/to/chrome node ...)
import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "preview.png");
const candidates = [
  process.env.BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge",
].filter(Boolean);
const browser = candidates.find((p) => existsSync(p));
if (!browser) { console.error("No Edge or Chrome found; set BROWSER to one."); process.exit(1); }

const before = existsSync(out) ? statSync(out).mtimeMs : 0;
const r = spawnSync(browser, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
  "--allow-file-access-from-files", "--virtual-time-budget=3000",
  "--window-size=1280,800", `--screenshot=${out}`, pathToFileURL(join(root, "tools", "cover.html")).href,
], { encoding: "utf8" });
if (!existsSync(out) || statSync(out).mtimeMs === before) { console.error(r.stderr || "the browser wrote no screenshot"); process.exit(1); }
console.log(`wrote ${out}`);
