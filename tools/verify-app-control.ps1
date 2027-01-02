$ErrorActionPreference = 'Stop'
$sourcePath = Join-Path $PSScriptRoot '../shared/app-control.ts'
$source = Get-Content -LiteralPath $sourcePath -Raw
$scriptMatch = [regex]::Match($source, 'APP_CONTROL_SCRIPT = String.raw`([\s\S]*?)`;')
if (-not $scriptMatch.Success) { throw 'App control script missing' }
$body = $scriptMatch.Groups[1].Value
$null = [ScriptBlock]::Create($body)
Write-Output 'PASS app-control PowerShell parses without executing any app control'
$nativeMatch = [regex]::Match($body, "(?s)Add-Type @'\r?\n(.*?)\r?\n'@")
if (-not $nativeMatch.Success) { throw 'App window helper missing' }
Add-Type -TypeDefinition $nativeMatch.Groups[1].Value
Write-Output 'PASS app-window helper compiles; no native window methods invoked'
$helpers = [regex]::Match($body, '(?s)function Test-Name\(\$names,\$value\)\{.*?\nfunction Matches-App\(\$p\)\{.*?\n\}')
if (-not $helpers.Success) { throw 'App identity check missing' }
. ([ScriptBlock]::Create($helpers.Value))
$data = @{ selector = @{ names = @('Example App'); path = '[\\/]ExampleApp[\\/]' } }
if (-not (Matches-App ([pscustomobject]@{ProcessName='Example App';Path='C:\Apps\ExampleApp\app.exe'}))) { throw 'Matching identity rejected' }
if (Matches-App ([pscustomobject]@{ProcessName='Example App';Path='C:\Apps\Other\app.exe'})) { throw 'Wrong executable accepted' }
if (Matches-App ([pscustomobject]@{ProcessName='Other';Path='C:\Apps\ExampleApp\app.exe'})) { throw 'Wrong process accepted' }
Write-Output 'PASS path-only companions still require both the configured process and executable path'
$data = @{ selector = @{ names = @('Fidelity Trader+'); fallbackNames = @('ActiveTraderPro'); titles = @('Fidelity Trader+'); path = 'FidelityTraderPlus|68D72461-B3DB-4FE2-AE47-50EF0FD7254F_' } }
if (-not (Matches-App ([pscustomobject]@{ProcessName='Fidelity Trader+';Path='C:\Program Files\WindowsApps\ChangedFamily_1\Fidelity Trader+.exe';MainWindowTitle='Fidelity Trader+'}))) { throw 'Updated Fidelity package folder rejected' }
if (-not (Matches-App ([pscustomobject]@{ProcessName='ActiveTraderPro';Path='C:\Program Files\WindowsApps\68D72461-B3DB-4FE2-AE47-50EF0FD7254F_5\ActiveTraderPro.exe';MainWindowTitle=''}))) { throw 'Trader+ fallback path rejected' }
if (Matches-App ([pscustomobject]@{ProcessName='ActiveTraderPro';Path='C:\Program Files\Fidelity Investments\ActiveTraderPro.exe';MainWindowTitle='Active Trader Pro'})) { throw 'Classic Active Trader Pro accepted' }
Write-Output 'PASS Fidelity identity accepts unique process names and rejects classic ATP'
if ($body -notmatch 'foreach\(\$chord in \$chords\)\{Confirm-Target;' -or $body -notmatch 'Confirm-Target;\$element=') { throw 'Per-control foreground guard missing' }
Write-Output 'PASS keyboard chords and menu invokes recheck foreground identity'
if ($source -notmatch 'windowsHide: true' -or $source -notmatch '15000' -or $source -notmatch 'worker.kill\(\)') { throw 'Isolated worker bounds missing' }
Write-Output 'PASS worker runs hidden and stops on timeout'
