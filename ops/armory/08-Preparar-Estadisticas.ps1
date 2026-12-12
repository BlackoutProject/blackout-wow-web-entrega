param(
    [string]$ConfigPath = 'C:\Users\admin\Desktop\NUEVO CORE BLACKOUT\configs\worldserver.conf'
)

# Ejecutar manualmente en el VPS. Cambia SOLO MinLevel=0 por MinLevel=1.
# Preserva el resto del archivo byte a byte; copia de seguridad local atomica.
# No reinicia, no recarga el servidor y no muestra contrasenas.
$ErrorActionPreference = 'Stop'
if (-not [System.IO.Path]::IsPathRooted($ConfigPath)) { throw 'La ruta debe ser absoluta.' }
$blackoutBytes = [System.IO.File]::ReadAllBytes($ConfigPath)
$blackoutEncoding = [System.Text.Encoding]::GetEncoding(28591)
$blackoutText = $blackoutEncoding.GetString($blackoutBytes)
$blackoutRegex = [regex]'(?m)^([ \t]*PlayerSave\.Stats\.MinLevel[ \t]*=[ \t]*)(\d+)([ \t]*(?:#[^\r\n]*)?\r?)$'
$blackoutMatches = $blackoutRegex.Matches($blackoutText)
if ($blackoutMatches.Count -ne 1) { throw 'No hay una unica opcion MinLevel. No se ha modificado nada.' }
$blackoutValue = $blackoutMatches[0].Groups[2]
if ($blackoutValue.Value -eq '1') {
    Write-Output 'MinLevel ya vale 1. No se ha modificado nada ni recargado el servidor.'
    return
}
if ($blackoutValue.Value -ne '0') { throw 'El valor ya no es 0. No se ha modificado nada.' }
$blackoutNew = $blackoutText.Remove($blackoutValue.Index, $blackoutValue.Length).Insert($blackoutValue.Index, '1')
$blackoutTag = [Guid]::NewGuid().ToString('N')
$blackoutBackup = "$ConfigPath.armory-$blackoutTag.bak"
$blackoutStage = "$ConfigPath.armory-$blackoutTag.tmp"
[System.IO.File]::WriteAllBytes($blackoutStage, $blackoutEncoding.GetBytes($blackoutNew))
if ([Convert]::ToBase64String([System.IO.File]::ReadAllBytes($ConfigPath)) -ne [Convert]::ToBase64String($blackoutBytes)) {
    throw 'El archivo ha cambiado mientras se preparaba la copia. No se ha sustituido.'
}
[System.IO.File]::Replace($blackoutStage, $ConfigPath, $blackoutBackup)
Write-Output 'CONFIGURACION PREPARADA: PlayerSave.Stats.MinLevel = 1'
Write-Output "Copia de seguridad: $blackoutBackup"
Write-Output 'El servidor sigue funcionando. Pendiente aplicar la configuracion; no se ha recargado ni reiniciado.'
