# Installs Ant Camp into Herdr App (Windows): real copies, never links.
#   powershell -ExecutionPolicy Bypass -File tools\install.ps1
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$home_ = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME } else { Join-Path $env:USERPROFILE ".config\herdr-app" }
if (-not (Test-Path $home_)) { throw "Herdr App home not found at $home_ (start Herdr App once first)." }

New-Item -ItemType Directory -Force (Join-Path $home_ "layouts"), (Join-Path $home_ "themes"), (Join-Path $home_ "mods") | Out-Null
Copy-Item (Join-Path $repo "layouts\Ant-Camp.json") (Join-Path $home_ "layouts") -Force
if (Test-Path (Join-Path $repo "layouts\Ant-Camp.png")) { Copy-Item (Join-Path $repo "layouts\Ant-Camp.png") (Join-Path $home_ "layouts") -Force }
Copy-Item (Join-Path $repo "themes\Ant-Camp*.json") (Join-Path $home_ "themes") -Force
$dest = Join-Path $home_ "mods\ant-camp"
if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
Copy-Item (Join-Path $repo "mods\ant-camp") $dest -Recurse -Force

# keys: add the layout's section only if it isn't there; never replace the person's keys
$keysPath = Join-Path $home_ "keys.json"
$section = "layout:Ant-Camp"
if (Test-Path $keysPath) {
  $raw = Get-Content $keysPath -Raw -Encoding UTF8
  if ([string]::IsNullOrWhiteSpace($raw)) { $raw = "{}" }
  if ($raw -notmatch [regex]::Escape("`"$section`"")) {
    # insert the section as text before the file's last brace, so the rest stays byte for byte
    $mine = (Get-Content (Join-Path $repo "keys.json") -Raw -Encoding UTF8).Trim()
    $inner = $mine.Substring(1, $mine.LastIndexOf("}") - 1).Trim()
    $before = $raw.Substring(0, $raw.LastIndexOf("}")).TrimEnd()
    # an empty object ("{}") takes the section with no comma before it
    $comma = if ($before.EndsWith("{")) { "" } else { "," }
    $text = $before + "$comma`n  " + $inner + "`n}`n"
    [IO.File]::WriteAllText($keysPath, $text, (New-Object Text.UTF8Encoding $false))
    Write-Host "keys.json: added $section (ctrl-shift-j toggles the forest)"
  } else { Write-Host "keys.json: $section already there, left as is" }
}

$app = (Get-Command herdr-app -ErrorAction SilentlyContinue).Source
if (-not $app) { $app = Join-Path $env:LOCALAPPDATA "Programs\herdr-app\herdr-app.exe" }
& $app check $dest
& $app do layout.switch '{\"name\":\"Ant-Camp\"}'
Write-Host "Ant Camp installed. ctrl-shift-l switches layouts."
