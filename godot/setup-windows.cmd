@echo off
title Kingdoms of Plastic: setting up
set "SELF=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t = [IO.File]::ReadAllText($env:SELF); & ([scriptblock]::Create($t.Substring($t.LastIndexOf('#BEGIN' + '#'))))"
echo.
pause
exit /b
#BEGIN#
# Sets up everything for working on the game in F:\KingdomsOfPlastic. It can be run again at any time:
# what is there already stays as it is.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$home_ = 'F:\KingdomsOfPlastic'
$repo = "$home_\warcraft2"
$branch = 'claude/godot-trial'
$name = 'Godot_v4.6-stable_mono_win64'
$godot = "$home_\Godot\$name\$name.exe"
$console = "$home_\Godot\$name\${name}_console.exe"
$sum = '9d6bcc54a8eeda0035ef878072180982393e2ac4a61730d273d024649de2278e89847a9a53dbf0f10b07acfad15098b0fdbb1472862c9e73d054c666476dc096'

function Say($text) { Write-Host "`n== $text" -ForegroundColor Yellow }
function Done($what) { if ($LASTEXITCODE -ne 0) { throw "$what did not work (code $LASTEXITCODE)." } }
function Renew { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }
function Get-Tool($id) {
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw "winget is missing. Install 'App Installer' from the Microsoft Store and start this again." }
    Write-Host 'Windows may ask for permission.'
    winget install --id $id -e --source winget --accept-package-agreements --accept-source-agreements
    Renew
}
function Has-Sdk { (Get-Command dotnet -ErrorAction SilentlyContinue) -and ((dotnet --list-sdks) -match '^8\.') }

try {
    if (-not (Test-Path 'F:\')) { throw 'There is no drive F: on this computer.' }
    if ((Get-PSDrive F).Free -lt 6GB) { throw 'Drive F: needs 6 GB of free space.' }
    New-Item -ItemType Directory -Force "$home_\Godot" | Out-Null

    Say '1 of 5: Git'
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Get-Tool 'Git.Git' }
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git is not there. Close this window and start this again.' }
    git --version

    Say '2 of 5: .NET 8 SDK'
    if (-not (Has-Sdk)) { Get-Tool 'Microsoft.DotNet.SDK.8' }
    if (-not (Has-Sdk)) { throw 'The .NET 8 SDK is not there. Close this window and start this again.' }
    Write-Host 'It is there.'

    Say '3 of 5: Godot 4.6 with .NET (104 MB)'
    if (-not (Test-Path $console)) {
        $zip = "$home_\Godot\godot.zip"
        Invoke-WebRequest -UseBasicParsing "https://github.com/godotengine/godot/releases/download/4.6-stable/$name.zip" -OutFile $zip
        if ((Get-FileHash $zip -Algorithm SHA512).Hash -ne $sum) { Remove-Item $zip; throw 'The download of Godot was damaged. Start this again.' }
        Expand-Archive $zip "$home_\Godot" -Force
        Remove-Item $zip
    }
    Write-Host $godot

    Say '4 of 5: the game'
    if (-not (Test-Path "$repo\.git")) {
        # Fetched beside it and moved there once it is whole, so that a run that was cut off is no trouble.
        $fresh = "$home_\fetching"
        if (Test-Path $fresh) { Remove-Item $fresh -Recurse -Force }
        if (Test-Path $repo) {
            $aside = "$repo-unfinished-$(Get-Date -Format yyyyMMdd-HHmmss)"
            try { Move-Item $repo $aside } catch { throw "Something still uses the folder $repo. Restart the computer and start this again." }
            Write-Host "There was an unfinished folder. It is now called $aside"
        }
        Write-Host 'Some 200 MB. This can take a few minutes.'
        git clone --progress --single-branch --branch $branch https://github.com/jefftom/warcraft2.git $fresh
        Done 'Fetching the game'
        Move-Item $fresh $repo
    } elseif ((git -C $repo status --porcelain) -or ((git -C $repo branch --show-current) -ne $branch)) {
        Write-Host 'There is work in progress in this folder, so it stays as it is.'
    } else {
        git -C $repo pull --ff-only
        Done 'Fetching what is new'
    }

    Say '5 of 5: getting it ready to play (the first time takes some minutes)'
    dotnet build "$repo\godot"
    Done 'Building the game'
    & $console --headless --path "$repo\godot" --import
    if (-not (Get-ChildItem "$repo\godot\.godot\imported" -Filter '*.ctex' -ErrorAction SilentlyContinue)) { throw 'Godot could not read the pictures of the game.' }

    $shell = New-Object -ComObject WScript.Shell
    foreach ($s in @(@('Kingdoms of Plastic', "--path `"$repo\godot`""), @('Kingdoms of Plastic (Godot editor)', "--editor --path `"$repo\godot`""))) {
        $link = $shell.CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('Desktop'), "$($s[0]).lnk"))
        $link.TargetPath = $godot
        $link.Arguments = $s[1]
        $link.WorkingDirectory = $repo
        $link.Save()
    }
    Write-Host "`nReady. There are two new icons on the desktop: one plays the game, one opens the editor." -ForegroundColor Green
    Write-Host "For Claude Code, open this folder:  $repo\godot"
} catch {
    Write-Host "`nIt stopped: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Send Claude this message. Nothing is lost, and you can start this again.'
}
