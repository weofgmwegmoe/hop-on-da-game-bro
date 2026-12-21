$ErrorActionPreference='Stop'
$doc=python "$PSScriptRoot/genres.py" --plan | ConvertFrom-Json
if (!$doc) {throw 'No catalog'}
$done=@()
foreach ($batch in $doc.batches) {
 if ($done.Count) {Start-Sleep -Seconds 5}
 $uri='https://query.wikidata.org/sparql?format=json&query='+[uri]::EscapeDataString($batch.query)
 $done+=$batch
 try {
  $rows=(Invoke-RestMethod -Uri $uri -UserAgent 'HopOnPrivateGenreAudit/1.0 (offline catalog sample)' -TimeoutSec 15).results.bindings
  if ($rows.Count -ge 1000) {throw 'truncated'}
  $batch | Add-Member rows @($rows)
 } catch {
  $batch | Add-Member error $_.Exception.Message
  break
 }
}
$doc.batches=$done
$doc | ConvertTo-Json -Depth 12 | Out-File -Encoding utf8NoBOM -NoClobber "$PSScriptRoot/sample.json"
