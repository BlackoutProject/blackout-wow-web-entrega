# Ejecutar manualmente en PowerShell como administrador DENTRO del VPS.
# Solo lectura. No reinicia servicios, no modifica archivos ni permisos.
# No lee certificados privados ni imprime cadenas de conexion/contrasenas.

$blackoutOpenSslCandidates = @(
    'C:\Program Files\Git\usr\bin\openssl.exe',
    'C:\Program Files\Git\mingw64\bin\openssl.exe',
    'C:\Program Files\OpenSSL-Win64\bin\openssl.exe',
    'C:\Program Files\MySQL\MySQL Server 8.4\bin\openssl.exe'
)
$blackoutOpenSslCommand = Get-Command openssl.exe -ErrorAction SilentlyContinue
if ($blackoutOpenSslCommand) { $blackoutOpenSslCandidates += $blackoutOpenSslCommand.Source }

$blackoutOpenSslFound = @($blackoutOpenSslCandidates | Select-Object -Unique | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf })
$blackoutWorldProcesses = @(Get-CimInstance Win32_Process -Filter "Name = 'worldserver.exe'" -ErrorAction SilentlyContinue)
$blackoutConfigs = @()

foreach ($blackoutProc in $blackoutWorldProcesses) {
    if (-not $blackoutProc.ExecutablePath) { continue }
    $blackoutBase = Split-Path -Parent $blackoutProc.ExecutablePath
    $blackoutExplicit = $null
    if ($blackoutProc.CommandLine -match '(?:^|\s)(?:-c|--config)(?:\s+|=)(?:"([^"]+)"|(\S+))') {
        $blackoutExplicit = if ($Matches[1]) { $Matches[1] } else { $Matches[2] }
    }
    $blackoutPaths = @()
    if ($blackoutExplicit -and [System.IO.Path]::IsPathRooted($blackoutExplicit)) {
        $blackoutPaths += $blackoutExplicit
    } elseif ($blackoutExplicit) {
        $blackoutPaths += Join-Path $blackoutBase $blackoutExplicit
    }
    $blackoutPaths += Join-Path $blackoutBase 'worldserver.conf'
    $blackoutPaths += Join-Path $blackoutBase 'configs\worldserver.conf'
    $blackoutPaths += Join-Path $blackoutBase 'etc\worldserver.conf'
    foreach ($blackoutPath in ($blackoutPaths | Select-Object -Unique)) {
        if (-not (Test-Path -LiteralPath $blackoutPath -PathType Leaf)) { continue }
        $blackoutStats = @(Select-String -LiteralPath $blackoutPath -Pattern '^\s*PlayerSave\.Stats\.(MinLevel|SaveOnlyOnLogout)\s*=' | ForEach-Object { $_.Line.Trim() })
        $blackoutConfigs += [pscustomobject]@{
            proceso = $blackoutProc.ProcessId
            ejecutable = $blackoutProc.ExecutablePath
            archivo_candidato = $blackoutPath
            opcion_config_explicita = [bool]$blackoutExplicit
            estadisticas = $blackoutStats
        }
    }
}

[pscustomobject]@{
    openssl_encontrado = $blackoutOpenSslFound
    procesos_worldserver = $blackoutWorldProcesses.Count
    configuraciones_candidatas = $blackoutConfigs
    nota = 'Solo lectura. Los candidatos necesitan confirmacion; no se han modificado ni recargado.'
} | ConvertTo-Json -Depth 5
