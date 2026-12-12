# Ejecutar personalmente en PowerShell EN EL VPS, con una cuenta administradora.
# No es SQL. No reinicia MySQL/worldserver ni desconecta jugadores.
[CmdletBinding()]
param(
  [string]$DataDir = 'C:\ProgramData\MySQL\MySQL Server 8.4\Data',
  [string]$MysqlClient = 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe',
  [string]$ServerName = 'api.blackout-wow.com',
  [ValidateRange(1,65535)][int]$Port = 3306,
  [System.Management.Automation.PSCredential]$Credential
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$DataDir = (Resolve-Path -LiteralPath $DataDir).Path.TrimEnd('\','/')
$MysqlClient = (Resolve-Path -LiteralPath $MysqlClient).Path
$generator = Join-Path $PSScriptRoot '../rankings/04-Preparar-Certificado-VPS.ps1'
if (!(Test-Path -LiteralPath $generator -PathType Leaf)) { throw 'Extrae la carpeta completa antes de ejecutar este archivo.' }
$ca = Join-Path $DataDir 'ca.pem'
if (!(Test-Path -LiteralPath $ca -PathType Leaf)) { throw 'No se puede leer la CA de MySQL. No se ha modificado MySQL.' }
if (!$Credential) {
  Write-Host 'Se va a preparar y activar el certificado de MySQL. No se reinician servicios.'
  Write-Host 'La contrasena se introduce aqui, oculta. No se envia al chat ni a Internet.'
  $username = Read-Host 'Usuario administrador de MySQL (normalmente root)'
  if ([string]::IsNullOrWhiteSpace($username)) { throw 'Falta el usuario administrador.' }
  $securePassword = Read-Host 'Contrasena de ese usuario de MySQL' -AsSecureString
  $Credential = New-Object System.Management.Automation.PSCredential($username, $securePassword)
}

# Archivo temporal privado: no se pone la contrasena en argumentos, registros o SQL.
$tempRoot = Join-Path ([IO.Path]::GetTempPath()) ('blackout-mysql-' + [Guid]::NewGuid().ToString('N'))
$privateAcl = New-Object System.Security.AccessControl.DirectorySecurity
$privateAcl.SetAccessRuleProtection($true, $false)
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
$rule = New-Object System.Security.AccessControl.FileSystemAccessRule($sid, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
$privateAcl.AddAccessRule($rule)
$tempInfo = New-Object IO.DirectoryInfo($tempRoot)
# CreateDirectory with a security descriptor creates the directory protected from its first instant.
if ($PSVersionTable.PSVersion.Major -ge 7) {
  [IO.FileSystemAclExtensions]::Create($tempInfo, $privateAcl)
} else { $tempInfo.Create($privateAcl) }
$optionsFile = Join-Path $tempRoot 'client.cnf'
function OptionValue([string]$value) {
  if ($value -match '[\r\n\x00]') { throw 'Valor de conexion no valido.' }
  return '"' + $value.Replace('\','\\').Replace('"','\"') + '"'
}
function SqlPath([string]$value) {
  if ($value -match "['\r\n\x00]") { throw 'La ruta contiene caracteres no admitidos.' }
  return "'" + $value.Replace('\','/') + "'"
}
function InvokeLocalMysql([string]$sql, [switch]$VerifyIdentity) {
  $mode = if ($VerifyIdentity) { 'VERIFY_IDENTITY' } else { 'VERIFY_CA' }
  $start = New-Object Diagnostics.ProcessStartInfo
  $start.FileName = $MysqlClient
  $start.UseShellExecute = $false
  $start.CreateNoWindow = $true
  $start.RedirectStandardInput = $true
  $start.RedirectStandardOutput = $true
  $start.RedirectStandardError = $true
  $start.StandardOutputEncoding = New-Object Text.UTF8Encoding($false)
  $start.EnvironmentVariables['MYSQL_TEST_LOGIN_FILE'] = Join-Path $tempRoot 'unused-login-path.cnf'
  # Only generated/validated local paths, fixed host and integer port appear in arguments.
  $start.Arguments = '--defaults-file="' + $optionsFile + '" --protocol=TCP --host=127.0.0.1 --port=' + $Port +
    ' --connect-timeout=5 --ssl-mode=' + $mode + ' --ssl-ca="' + $ca + '" --batch --raw --skip-column-names --default-character-set=utf8mb4 --binary-mode'
  $process = New-Object Diagnostics.Process
  $process.StartInfo = $start
  try {
    [void]$process.Start()
    $outTask = $process.StandardOutput.ReadToEndAsync()
    $errTask = $process.StandardError.ReadToEndAsync()
    $process.StandardInput.WriteLine('SET SESSION lock_wait_timeout=10;')
    $process.StandardInput.WriteLine($sql)
    $process.StandardInput.Close()
    $process.WaitForExit()
    $output = $outTask.GetAwaiter().GetResult()
    $errors = $errTask.GetAwaiter().GetResult()
    if ($process.ExitCode -ne 0) {
      # MySQL error numbers help diagnosis; never echo queries or connection details.
      $match = [regex]::Match($errors, 'ERROR\s+(\d+)')
      $code = if ($match.Success) { $match.Groups[1].Value } else { 'conexion' }
      throw "MySQL no pudo completar la operacion (codigo $code)."
    }
    return $output.Trim()
  } finally { $process.Dispose() }
}
$changed = $false
$old = $null
$prepared = $null
try {
  $plain = $Credential.GetNetworkCredential().Password
  [IO.File]::WriteAllText($optionsFile, "[client]`nuser=" + (OptionValue $Credential.UserName) + "`npassword=" + (OptionValue $plain) + "`n", (New-Object Text.UTF8Encoding($false)))
  $plain = $null
  $old = InvokeLocalMysql @'
SELECT JSON_OBJECT('data',@@datadir,'version',VERSION(),'cert',@@global.ssl_cert,'key',@@global.ssl_key,
  'persistedCert',(SELECT VARIABLE_VALUE FROM performance_schema.persisted_variables WHERE VARIABLE_NAME='ssl_cert'),
  'persistedKey',(SELECT VARIABLE_VALUE FROM performance_schema.persisted_variables WHERE VARIABLE_NAME='ssl_key'));
'@ | ConvertFrom-Json
  if ([IO.Path]::GetFullPath($old.data).TrimEnd('\','/') -ine $DataDir) { throw 'La carpeta del servidor no coincide. No se ha modificado MySQL.' }
  if ([version]($old.version -replace '-.*$','') -lt [version]'8.0.16') { throw 'Se requiere MySQL 8.0.16 o superior.' }
  # Validate rollback values before changing anything.
  $oldCert = SqlPath $old.cert
  $oldKey = SqlPath $old.key
  $restorePersistCert = if ($null -eq $old.persistedCert) { 'RESET PERSIST IF EXISTS ssl_cert;' } else { 'SET PERSIST_ONLY ssl_cert=' + (SqlPath $old.persistedCert) + ';' }
  $restorePersistKey = if ($null -eq $old.persistedKey) { 'RESET PERSIST IF EXISTS ssl_key;' } else { 'SET PERSIST_ONLY ssl_key=' + (SqlPath $old.persistedKey) + ';' }
  $prepared = & $generator -DataDir $DataDir -ServerName $ServerName -PassThru
  $outputDir = Split-Path -Parent $prepared.certificado
  $old | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $outputDir 'configuracion-anterior.json') -Encoding UTF8
  $cert = SqlPath $prepared.certificado
  $key = SqlPath $prepared.ruta_clave
  $changed = $true
  [void](InvokeLocalMysql "SET GLOBAL ssl_cert=$cert; SET GLOBAL ssl_key=$key; ALTER INSTANCE RELOAD TLS;")
  # New connection: CA + loopback SAN must validate before persisting either path.
  $active = InvokeLocalMysql "SELECT JSON_OBJECT('cert',@@global.ssl_cert,'key',@@global.ssl_key,'cipher',(SELECT VARIABLE_VALUE FROM performance_schema.session_status WHERE VARIABLE_NAME='Ssl_cipher'));" -VerifyIdentity | ConvertFrom-Json
  if (!$active.cipher -or $active.cert -ne $prepared.certificado.Replace('\','/') -or $active.key -ne $prepared.ruta_clave.Replace('\','/')) {
    throw 'La comprobacion del certificado activo no coincide.'
  }
  [void](InvokeLocalMysql "SET PERSIST ssl_cert=$cert; SET PERSIST ssl_key=$key;" -VerifyIdentity)
  $stored = InvokeLocalMysql "SELECT JSON_OBJECT('cert',(SELECT VARIABLE_VALUE FROM performance_schema.persisted_variables WHERE VARIABLE_NAME='ssl_cert'),'key',(SELECT VARIABLE_VALUE FROM performance_schema.persisted_variables WHERE VARIABLE_NAME='ssl_key'));" -VerifyIdentity | ConvertFrom-Json
  if ($stored.cert -ne $active.cert -or $stored.key -ne $active.key) { throw 'No se han guardado correctamente las rutas.' }
  $changed = $false
  [pscustomobject]@{ version=1; tls_activado=$true; identidad_local_verificada=$true; nombre_web=$ServerName; configuracion_guardada=$true; servicios_reiniciados=$false; personajes_modificados=$false; puntos_asignados=0 } | ConvertTo-Json
  Write-Host 'Conexion local verificada. Falta comprobar desde la web y configurar su cuenta de votos.'
} catch {
  $reason = $_.Exception.Message
  if ($changed -and $old) {
    try {
      [void](InvokeLocalMysql "SET GLOBAL ssl_cert=$oldCert; SET GLOBAL ssl_key=$oldKey; ALTER INSTANCE RELOAD TLS; $restorePersistCert $restorePersistKey")
      Write-Host 'Se ha restaurado la configuracion anterior de TLS.'
    } catch { Write-Host 'No se pudo confirmar la restauracion. Conserva la sesion abierta y comparte solo este mensaje.' }
  }
  throw $reason
} finally {
  # Deletes only this run's generated credential file and its now-empty directory.
  if (Test-Path -LiteralPath $optionsFile -PathType Leaf) { Remove-Item -LiteralPath $optionsFile -Force }
  if (Test-Path -LiteralPath $tempRoot -PathType Container) { Remove-Item -LiteralPath $tempRoot }
}
