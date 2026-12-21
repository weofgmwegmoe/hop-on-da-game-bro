# Isolated temporary store and synthetic prompts. No access to a real user vault.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '../private-launch.ps1')
$root = [IO.Path]::Combine([IO.Path]::GetTempPath(),[IO.Path]::GetRandomFileName())
$vault = @{}
$blocked = $false
$trace = [Collections.Generic.List[string]]::new()
$inputs = [Collections.Generic.Queue[string]]::new()
function Get-PrivateFolder { return $root }
function Protect-Record($provider,[byte[]]$bytes) {
    if ($blocked) { throw 'Unavailable' }
    $ref = [guid]::NewGuid().ToString()
    $vault["$provider-$ref"] = $bytes.Clone()
    return ,([Text.Encoding]::UTF8.GetBytes($ref))
}
function Unprotect-Record($provider,[byte[]]$bytes) {
    $ref = [Text.Encoding]::UTF8.GetString($bytes)
    if ($blocked -or !$vault.ContainsKey("$provider-$ref")) { throw 'Invalid' }
    return ,($vault["$provider-$ref"].Clone())
}
function Read-Host($Prompt,[switch]$AsSecureString) {
    $value = $inputs.Dequeue()
    if ($AsSecureString) {
        $secret = [Security.SecureString]::new()
        foreach ($c in $value.ToCharArray()) { $secret.AppendChar($c) }
        return $secret
    }
    if ($value.Length -gt 1) { throw 'Expected masked input' }
    return $value
}
function Write-Host($message) { $trace.Add([string]$message) }
function Check($ok) { if (!$ok) { throw 'Regression' } }
function Choose($name,$answers) {
    foreach ($item in $answers) { $inputs.Enqueue($item) }
    $result = Select-Provider $name
    Check ($inputs.Count -eq 0)
    return $result
}
$first = [guid]::NewGuid().ToString()
$second = [guid]::NewGuid().ToString()
$id = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$step = 1
try {
    $inputs.Enqueue('')
    Check (!(Confirm-RoomSharing))
    $inputs.Enqueue('Y')
    Check (Confirm-RoomSharing)
    Check (!(Choose Steam @('N')))
    Check ((Choose Steam @('',$first,'')).key -eq $first)
    Check (![IO.Directory]::Exists($root))
    $step = 2
    Check ((Choose Steam @('',$first,'Y')).key -eq $first)
    Check ((Choose Steam @('S')).key -eq $first)
    Check ((Choose Gemini @('',$id,$second,'y')).tester -eq $id)
    Check ((Choose Gemini @('s')).key -eq $second)
    Check (!(Choose Gemini @('','invalid',$second)))
    $step = 3
    Check ((Choose Steam @('',$second,'Y')).key -eq $second)
    Check ((Choose Steam @('S')).key -eq $second)
    Check (!(Choose Steam @('F','')))
    Check ((Choose Steam @('S')).key -eq $second)
    foreach ($f in [IO.Directory]::GetFiles($root)) {
        $trace.Add([IO.File]::ReadAllText($f))
    }
    $step = 4
    $blocked = $true
    Check ((Choose Steam @('',$first,'Y')).key -eq $first)
    Check ((Choose Gemini @('S',$id,$first)).key -eq $first)
    $blocked = $false
    Check ((Choose Steam @('S')).key -eq $second)
    [IO.File]::WriteAllBytes((Join-Path $root 'Steam.bin'),[byte[]](0,1))
    Check ((Choose Steam @('S',$first)).key -eq $first)
    $step = 5
    Check (!(Choose Steam @('F','Y')))
    Check (![IO.File]::Exists((Join-Path $root 'Steam.bin')))
    Check ((Choose Gemini @('S')).key -eq $second)
    Check (!(Choose Gemini @('F','Y')))
    Check ([IO.Directory]::GetFiles($root).Length -eq 0)
    foreach ($v in $first,$second,$id) { Check (!(($trace -join ' ').Contains($v))) }
    Write-Output 'Mocked storage passed. Masked session, opt-in, reuse, replace, corrupt and unavailable storage, forget and non-disclosure.'
} catch {
    Write-Output "Mocked storage regression in stage $step at line $($_.InvocationInfo.ScriptLineNumber)."
    exit 1
} finally {
    if ([IO.Directory]::Exists($root)) { [IO.Directory]::Delete($root,$true) }
}
