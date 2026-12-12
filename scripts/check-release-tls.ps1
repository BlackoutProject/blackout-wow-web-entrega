# Only the explicitly named local fixture; no environment files or remote hosts.
$ErrorActionPreference='Stop'
$fixture=(Resolve-Path -LiteralPath '.qa/mysql-release-validation').Path
$client='C:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe'
$ca=Join-Path $fixture 'ca.pem'
function State {
  $json=& $client --no-defaults --host=127.0.0.1 --port=43318 --user=root --skip-password --connect-timeout=3 --ssl-mode=VERIFY_CA --ssl-ca=$ca --batch --raw --skip-column-names --execute="SELECT JSON_OBJECT('data',@@datadir,'cert',@@global.ssl_cert,'key',@@global.ssl_key,'storedCert',(SELECT VARIABLE_VALUE FROM performance_schema.persisted_variables WHERE VARIABLE_NAME='ssl_cert'),'storedKey',(SELECT VARIABLE_VALUE FROM performance_schema.persisted_variables WHERE VARIABLE_NAME='ssl_key'));" 2>$null
  if($LASTEXITCODE -ne 0){throw 'Fixture unavailable.'}
  return ($json | ConvertFrom-Json)
}
$before=State
if([IO.Path]::GetFullPath($before.data).TrimEnd('\','/') -ine $fixture){throw 'Wrong fixture; refusing changes.'}
$secret=New-Object Security.SecureString
$credential=New-Object System.Management.Automation.PSCredential('root',$secret)
$parameters=@{DataDir=$fixture;MysqlClient=$client;Port=43318;ServerName='localhost';Credential=$credential}
$output=& './ops/release/01-Conectar-MySQL-Seguro.ps1' @parameters 3>$null
$result=$output | ConvertFrom-Json
if(!$result.tls_activado -or !$result.identidad_local_verificada -or !$result.configuracion_guardada){throw 'Activation failed.'}
$after=State
if($after.cert -ne $after.storedCert -or $after.key -ne $after.storedKey){throw 'Persisted paths differ.'}
# Inject only a broken certificate producer into a new local copy of the runner.
# This exercises a real MySQL reload failure and restoration of both runtime and persistence.
$shim=Join-Path $PWD ('.qa/tls-failure-'+[Guid]::NewGuid().ToString('N'))
[void](New-Item -ItemType Directory -Path (Join-Path $shim 'ops/release') -Force)
[void](New-Item -ItemType Directory -Path (Join-Path $shim 'ops/rankings') -Force)
$runner=Join-Path $shim 'ops/release/01-Conectar-MySQL-Seguro.ps1'
Copy-Item -LiteralPath './ops/release/01-Conectar-MySQL-Seguro.ps1' -Destination $runner
$fake=@'
param([string]$DataDir,[string]$ServerName,[switch]$PassThru)
$target=Join-Path $DataDir ('failure-'+[Guid]::NewGuid().ToString('N'))
[void](New-Item -ItemType Directory -Path $target)
[pscustomobject]@{certificado=(Join-Path $target 'missing-cert.pem');ruta_clave=(Join-Path $DataDir 'server-key.pem')}
'@
[IO.File]::WriteAllText((Join-Path $shim 'ops/rankings/04-Preparar-Certificado-VPS.ps1'),$fake)
$failed=$false
try { & $runner @parameters | Out-Null } catch { $failed=$true }
if(!$failed){throw 'Broken certificate did not fail.'}
$restored=State
foreach($name in @('cert','key','storedCert','storedKey')){
  if($after.$name -ne $restored.$name){throw "Rollback did not restore $name."}
}
$report=@{passed=$true;checkedAt=[DateTime]::UtcNow.ToString('o');fixture='local MySQL 8.0.45, port 43318';remoteModified=$false;checks=@('fresh certificate activation','verified loopback identity','runtime and persistent paths match','broken certificate rejected','runtime rollback','persistent rollback');powershell=$PSVersionTable.PSVersion.ToString()}
$report|ConvertTo-Json|Set-Content -LiteralPath 'design/release-tls-validation-2026-12-12.json' -Encoding UTF8
$report|ConvertTo-Json
