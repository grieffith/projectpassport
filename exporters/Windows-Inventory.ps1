# Optional read-only Windows inventory exporter. No elevation needed.
param([string]$OutputPath)
$ErrorActionPreference = 'Stop'
$items = New-Object 'System.Collections.Generic.List[object]'
$notes = New-Object 'System.Collections.Generic.List[string]'
$notes.Add('Partial Windows inventory: registered application names/versions and visible font family names. Verify plugin IDs and PostScript font names manually.')
$notes.Add('No username, machine name, absolute paths, license data or project content is included by the exporter.')
$keys = @(
    'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
foreach ($key in $keys) {
    try {
        foreach ($entry in @(Get-ItemProperty -Path $key -ErrorAction SilentlyContinue)) {
            $display = [string]$entry.DisplayName
            $name = switch -Regex ($display) {
                '^Adobe After Effects(?:\s|$)' {'After Effects'; break}
                '^Blender(?:\s|$)' {'Blender'; break}
                '^(?:Image-Line\s+)?FL Studio(?:\s|$)' {'FL Studio'; break}
                default {$null}
            }
            if ($name) {
                $version = ([string]$entry.DisplayVersion).Trim()
                if ($version.Length -gt 80 -or $version -match '[\x00-\x1f\x7f]') { $version = '' }
                $items.Add([ordered]@{kind='application';name=$name;version=$version})
            }
        }
    } catch { $notes.Add('One registry inventory location was unavailable.') }
}
try {
    Add-Type -AssemblyName System.Drawing
    $fonts = New-Object System.Drawing.Text.InstalledFontCollection
    try {
        foreach ($f in $fonts.Families) {
            $name = ([string]$f.Name).Trim()
            if ($name -and $name.Length -le 300 -and $name -notmatch '[\x00-\x1f\x7f]') {
                $items.Add([ordered]@{kind='font';name=$name;version=''})
            }
        }
    } finally { $fonts.Dispose() }
} catch { $notes.Add('Font family enumeration was unavailable; add fonts manually.') }
$unique = @($items | Sort-Object -Property @{Expression={$_.kind}},@{Expression={$_.name}},@{Expression={$_.version}} -Unique)
if ($unique.Count -gt 10000) { throw 'Inventory exceeds the 10,000-entry limit.' }
$manifest = [ordered]@{
    schemaVersion=1;type='inventory';title='Windows receiver inventory';
    coverage=[ordered]@{application='partial';font='partial';plugin='partial';asset='partial'};
    notes=@($notes.ToArray());items=@($unique)
}
if (-not $OutputPath) {
    $OutputPath = Join-Path $PSScriptRoot ('receiver-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8) + '.json')
}
$full = [IO.Path]::GetFullPath($OutputPath)
$json = $manifest | ConvertTo-Json -Depth 8
$utf8 = New-Object System.Text.UTF8Encoding($false)
$bytes = $utf8.GetBytes($json + [Environment]::NewLine)
if ($bytes.Length -gt 2MB) { throw 'Inventory exceeds the 2 MiB import limit.' }
$stream = [IO.File]::Open($full,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
try { $stream.Write($bytes,0,$bytes.Length) } finally { $stream.Dispose() }
Write-Host ('Saved: ' + $full) -ForegroundColor Green
Write-Host 'Review the JSON and import it into Receiver inventory. Completeness remains partial.'
