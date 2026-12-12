# Source delivery only. Does not publish or include local credentials/exports.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$output = Join-Path (Split-Path $root -Parent) 'ENTREGA-WEB-12-12-2026'
$archive = Join-Path $output 'Blackout-Web-Preparada-12-12-2026.zip'
$utf8 = New-Object Text.UTF8Encoding($false)
function Hash-Bytes([byte[]]$Data) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($Data)).Replace('-', '').ToLowerInvariant() }
    finally { $sha.Dispose() }
}
$files = @('package.json', 'package-lock.json', 'next.config.ts', 'tsconfig.json',
    'eslint.config.mjs', 'postcss.config.mjs', 'README.md', '.gitignore') | ForEach-Object { Get-Item -LiteralPath (Join-Path $root $_) }
foreach ($directory in @('src', 'public', 'ops', 'scripts')) {
    $files += Get-ChildItem -LiteralPath (Join-Path $root $directory) -File -Recurse
}
foreach ($report in @('live-connection-readiness.json', 'release-tls-validation-2026-12-12.json',
    'rankings-database-validation-2026-12-12.json', 'live-showroom-validation-2026-12-12.json',
    'release-preparation-2026-12-12.json')) {
    $files += Get-Item -LiteralPath (Join-Path $root "design/$report")
}
$secrets = @()
$environmentFile = Join-Path $root '.env.local'
if (Test-Path -LiteralPath $environmentFile) {
    foreach ($line in [IO.File]::ReadAllLines($environmentFile)) {
        if ($line -match '^\w*(?:PASSWORD|SECRET|TOKEN)\w*=(.+)$') {
            $value = $Matches[1].Trim().Trim([char]34, [char]39)
            if ($value.Length -ge 12) { $secrets += $value }
        }
    }
}
# Complete the private-data scan before creating any archive.
$manifest = @()
$files = @($files | Sort-Object FullName -Unique)
foreach ($file in $files) {
    if (!$file.FullName.StartsWith($root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -or
        ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Archivo fuera de la carpeta de la web.' }
    if ($file.Name.StartsWith('.env') -or $file.Extension.ToLowerInvariant() -in @('.pem', '.key', '.pfx', '.p12', '.log')) {
        throw "Archivo privado o temporal rechazado: $($file.Name)"
    }
    $data = [IO.File]::ReadAllBytes($file.FullName)
    $content = $utf8.GetString($data)
    if ($content -match '-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----\r?\n[A-Za-z0-9+/=\r\n]{64,}') {
        throw "Clave privada rechazada: $($file.Name)"
    }
    foreach ($secret in $secrets) {
        if ($content.Contains($secret)) { throw "Contenido privado rechazado: $($file.Name)" }
    }
    $manifest += [pscustomobject]@{ path = $file.FullName.Substring($root.Length + 1).Replace('\', '/'); bytes = $data.Length; sha256 = (Hash-Bytes $data) }
}
[void][IO.Directory]::CreateDirectory($output)
$temporary = Join-Path $output ('preparando-' + [Guid]::NewGuid().ToString('N') + '.zip')
$zip = [IO.Compression.ZipFile]::Open($temporary, [IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($item in $manifest) {
        [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $root $item.path),
            ('blackout-wow-web/' + $item.path), [IO.Compression.CompressionLevel]::Optimal)
    }
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $root 'ops/release/LEEME-PRIMERO.md'), 'LEEME-PRIMERO.md')
    $entry = $zip.CreateEntry('MANIFIESTO.json')
    $stream = $entry.Open()
    try {
        $bytes = $utf8.GetBytes(($manifest | ConvertTo-Json -Depth 4))
        $stream.Write($bytes, 0, $bytes.Length)
    } finally { $stream.Dispose() }
} finally { $zip.Dispose() }
$zip = [IO.Compression.ZipFile]::OpenRead($temporary)
try {
    if ($zip.Entries.Count -ne ($manifest.Count + 2)) { throw 'Numero de archivos inesperado.' }
    foreach ($item in $manifest) {
        $entry = $zip.GetEntry('blackout-wow-web/' + $item.path)
        $stream = $entry.Open()
        $sha = [Security.Cryptography.SHA256]::Create()
        try { $hash = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '').ToLowerInvariant() }
        finally { $sha.Dispose(); $stream.Dispose() }
        if ($hash -ne $item.sha256 -or $entry.Length -ne $item.bytes) { throw "Integridad incorrecta: $($item.path)" }
    }
} finally { $zip.Dispose() }
Move-Item -LiteralPath $temporary -Destination $archive -Force
$report = [ordered]@{
    preparedAt = [DateTime]::UtcNow.ToString('o'); archive = [IO.Path]::GetFileName($archive)
    files = $manifest.Count; bytes = (Get-Item -LiteralPath $archive).Length
    sha256 = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant()
    integrityVerified = $true; privateFilesIncluded = $false; publicationPerformed = $false
}
[IO.File]::WriteAllText((Join-Path $output 'PAQUETE-VERIFICADO.json'), ($report | ConvertTo-Json), $utf8)
[IO.File]::WriteAllBytes((Join-Path $output 'LEEME-PRIMERO.md'), [IO.File]::ReadAllBytes((Join-Path $root 'ops/release/LEEME-PRIMERO.md')))
$report | ConvertTo-Json
