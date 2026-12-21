# Windows PowerShell 5.1. Only encrypted bytes may reach the filesystem.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

function Get-PrivateFolder {
    if ($env:OS -ne 'Windows_NT') { throw 'Requires Windows' }
    $base = [Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)
    if (!$base -or !$base.Trim() -or ![IO.Path]::IsPathRooted($base)) { throw 'No local profile' }
    $dir = [IO.Path]::Combine($base, 'HopOnDaGameBro', 'Private')
    if ($dir.StartsWith(($PSScriptRoot + '\'), [StringComparison]::OrdinalIgnoreCase)) { throw 'Unsafe folder' }
    return $dir
}
function Protect-Record($provider, [byte[]]$bytes) {
    Add-Type -AssemblyName System.Security
    return ,([Security.Cryptography.ProtectedData]::Protect($bytes,
        [Text.Encoding]::UTF8.GetBytes("HopOn.v1.$provider"), [Security.Cryptography.DataProtectionScope]::CurrentUser))
}
function Unprotect-Record($provider, [byte[]]$bytes) {
    Add-Type -AssemblyName System.Security
    return ,([Security.Cryptography.ProtectedData]::Unprotect($bytes,
        [Text.Encoding]::UTF8.GetBytes("HopOn.v1.$provider"), [Security.Cryptography.DataProtectionScope]::CurrentUser))
}
function Test-Record($provider, $record) {
    if ($record.key -isnot [string] -or $record.key -cnotmatch '\A[!-~]{1,512}\z') { return $false }
    return ($provider -eq 'Steam' -or ($record.tester -is [string] -and $record.tester -cmatch '\A[a-f0-9]{64}\z'))
}
function Save-Record($provider, $record) {
    $dir = Get-PrivateFolder
    $path = [IO.Path]::Combine($dir, "$provider.bin")
    $bytes = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $record -Compress))
    try { $sealed = Protect-Record $provider $bytes }
    finally { [Array]::Clear($bytes,0,$bytes.Length) }
    if (!$sealed) { throw 'Protection unavailable' }
    [void][IO.Directory]::CreateDirectory($dir)
    $temp = [IO.Path]::Combine($dir, [IO.Path]::GetRandomFileName())
    try {
        [IO.File]::WriteAllBytes($temp, $sealed)
        if ([IO.File]::Exists($path)) { [IO.File]::Replace($temp,$path,[NullString]::Value) }
        else { [IO.File]::Move($temp,$path) }
    } finally { [IO.File]::Delete($temp) }
}
function Read-Record($provider) {
    $path = [IO.Path]::Combine((Get-PrivateFolder), "$provider.bin")
    if (([IO.FileInfo]::new($path)).Length -gt 8192) { throw 'Invalid record' }
    $bytes = Unprotect-Record $provider ([IO.File]::ReadAllBytes($path))
    try { $record = ConvertFrom-Json -InputObject ([Text.Encoding]::UTF8.GetString($bytes)) }
    finally { [Array]::Clear($bytes,0,$bytes.Length) }
    if (!(Test-Record $provider $record)) { throw 'Invalid record' }
    return $record
}
function Read-Masked($label) {
    $inputValue = Read-Host $label -AsSecureString
    try { return [Net.NetworkCredential]::new('', $inputValue).Password }
    finally { $inputValue.Dispose() }
}
function Select-Provider($provider) {
    $choice = Read-Host "$provider - Enter for session or replacement, S use saved, F forget, N skip"
    if ($choice -eq 'N') { return }
    if ($choice -eq 'F') {
        if ((Read-Host "Forget saved $provider for this Windows account? [y/N]") -eq 'Y') {
            try {
                [IO.File]::Delete([IO.Path]::Combine((Get-PrivateFolder), "$provider.bin"))
                Write-Host "$provider saved entry removed or already absent."
            } catch { Write-Host "Could not forget $provider. Check access to your local Windows profile." }
        }
        return
    }
    $sessionOnly = $false
    if ($choice -eq 'S') {
        try {
            $saved = Read-Record $provider
            Write-Host "$provider loaded for this session."
            return $saved
        } catch {
            Write-Host "$provider saved entry missing or unreadable. Session only. Enter a new key or skip."
            $sessionOnly = $true
        }
    } elseif ($choice) { Write-Host 'Unrecognized choice. Skipped.'; return }
    $record = @{tester='';key=''}
    if ($provider -eq 'Gemini') {
        $record.tester = Read-Masked 'Approved tester ID from Connections (Enter to skip Gemini)'
        if (!$record.tester) { return }
    }
    $record.key = Read-Masked "$provider API key (Enter to skip)"
    if (!$record.key) { return }
    if (!(Test-Record $provider $record)) { Write-Host "Invalid $provider input. Skipped."; return }
    if (!$sessionOnly -and (Read-Host "Remember or replace $provider for this Windows account using DPAPI? [y/N]") -eq 'Y') {
        try {
            Save-Record $provider $record
            Write-Host "$provider saved for this Windows account."
        } catch { Write-Host "Secure storage failed. Using $provider this session only. An older saved entry may remain." }
    } else { Write-Host "$provider session only. Saved entries unchanged." }
    return $record
}
function Confirm-RoomSharing {
    return ((Read-Host 'Share Gemini with members of rooms created while sharing by this approved browser? Uses your quota, including rejoined rooms. [y/N]') -eq 'Y')
}
function Start-PrivateBackend {
    Write-Host 'Only type keys at masked API key prompts. Saving is optional. Stop the server before replacing or forgetting.'
    $steam = Select-Provider 'Steam'
    $gemini = Select-Provider 'Gemini'
    if (!$steam -and !$gemini) { Write-Host 'No provider selected. Use Start-Local.cmd for keyless play.'; return 0 }
    if (!(Test-Path -LiteralPath (Join-Path $PSScriptRoot 'node_modules\miniflare\package.json')) -or
        !(Test-Path -LiteralPath (Join-Path $PSScriptRoot 'start-private.mjs'))) {
        Write-Host 'Run Start-Local.cmd once from the full extraction, then stop it.'
        return 1
    }
    $info = [Diagnostics.ProcessStartInfo]::new()
    $info.UseShellExecute = $false
    $info.FileName = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    $info.WorkingDirectory = $PSScriptRoot
    $info.Arguments = 'start-private.mjs'
    foreach ($name in 'STEAM_API_KEY','GEMINI_API_KEY','GEMINI_TESTERS','HOP_SHARE_ASK','NODE_OPTIONS') { $info.EnvironmentVariables.Remove($name) }
    if ($steam) { $info.EnvironmentVariables['STEAM_API_KEY'] = $steam.key }
    if ($gemini) {
        if (Confirm-RoomSharing) { $info.EnvironmentVariables['HOP_SHARE_ASK'] = 'rooms' }
        $info.EnvironmentVariables['GEMINI_TESTERS'] = $gemini.tester
        $info.EnvironmentVariables['GEMINI_API_KEY'] = $gemini.key
    }
    try { $child = [Diagnostics.Process]::Start($info) }
    finally { $info.EnvironmentVariables.Clear(); $steam = $null; $gemini = $null }
    $child.WaitForExit()
    return $child.ExitCode
}
if ($MyInvocation.InvocationName -ne '.') {
    try { exit (Start-PrivateBackend) }
    catch { Write-Host 'Private launch failed. Check Windows PowerShell, Node 24 and the extracted local tools.'; exit 1 }
}
