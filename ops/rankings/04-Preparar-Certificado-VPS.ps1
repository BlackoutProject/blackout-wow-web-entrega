# SOLO POWERSHELL EN EL VPS. ESTE ARCHIVO NO ES SQL Y NO SE ABRE EN SQLyog.
param(
  [string]$DataDir = 'C:\ProgramData\MySQL\MySQL Server 8.4\Data',
  [string]$ServerName = 'api.blackout-wow.com',
  [switch]$PassThru
)
# Ejecutar EN EL VPS. Solo crea archivos nuevos; no cambia MySQL ni reinicia servicios.
# No imprime, copia fuera del VPS ni envia la clave privada de la autoridad.
$ErrorActionPreference = 'Stop'
if ($ServerName -notmatch '^[a-zA-Z0-9][a-zA-Z0-9.-]{0,251}[a-zA-Z0-9]$') { throw 'Nombre DNS no valido.' }
$DataDir = (Resolve-Path -LiteralPath $DataDir).Path
$caPath = Join-Path $DataDir 'ca.pem'
$keyPath = Join-Path $DataDir 'ca-key.pem'
if (!(Test-Path -LiteralPath $caPath) -or !(Test-Path -LiteralPath $keyPath)) { throw 'Falta ca.pem o ca-key.pem en la carpeta de MySQL. No se ha cambiado nada.' }
$outputDir = Join-Path $DataDir ('blackout-tls-' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss'))
if (Test-Path -LiteralPath $outputDir) { throw 'La carpeta de salida ya existe; no se sobrescribe.' }

Add-Type -IgnoreWarnings -TypeDefinition @'
using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
public static class BlackoutCertificate {
  sealed class Der {
    byte[] data; int pos;
    public Der(byte[] input) { data=input; }
    public byte[] Read(byte tag) {
      if(pos>=data.Length || data[pos++]!=tag) throw new Exception("Formato DER no reconocido.");
      if(pos>=data.Length) throw new Exception("DER incompleto.");
      int len=data[pos++]; if((len&128)!=0) {
        int bytes=len&127; if(bytes==0 || bytes>4 || pos+bytes>data.Length) throw new Exception("Longitud DER no valida.");
        len=0; for(int i=0;i<bytes;i++) len=checked(len*256+data[pos++]);
      }
      if(len<0 || len>data.Length-pos) throw new Exception("DER incompleto.");
      byte[] value=new byte[len]; Buffer.BlockCopy(data,pos,value,0,len); pos+=len; return value;
    }
    public byte[] Integer() { byte[] value=Read(2); return value.Length>1 && value[0]==0 ? value.Skip(1).ToArray():value; }
  }
  static byte[] Pem(string text,string label) {
    Match found=Regex.Match(text,"-----BEGIN "+label+"-----([\\s\\S]+?)-----END "+label+"-----");
    if(!found.Success) throw new Exception("PEM no compatible: "+label);
    return Convert.FromBase64String(Regex.Replace(found.Groups[1].Value,"\\s", ""));
  }
  static byte[] Fixed(byte[] value,int size) {
    if(value.Length>size) throw new Exception("Parametro RSA demasiado largo.");
    byte[] padded=new byte[size]; Buffer.BlockCopy(value,0,padded,size-value.Length,value.Length); return padded;
  }
  static RSAParameters ParseKey(string text) {
    byte[] bytes;
    if(text.Contains("BEGIN RSA PRIVATE KEY")) bytes=Pem(text,"RSA PRIVATE KEY");
    else {
      Der pkcs8=new Der(new Der(Pem(text,"PRIVATE KEY")).Read(48));
      pkcs8.Integer(); pkcs8.Read(48); bytes=pkcs8.Read(4);
    }
    Der rsa=new Der(new Der(bytes).Read(48)); rsa.Integer();
    var p=new RSAParameters { Modulus=rsa.Integer(),Exponent=rsa.Integer(),D=rsa.Integer(),P=rsa.Integer(),Q=rsa.Integer(),DP=rsa.Integer(),DQ=rsa.Integer(),InverseQ=rsa.Integer() };
    int half=(p.Modulus.Length+1)/2;
    p.D=Fixed(p.D,p.Modulus.Length); p.P=Fixed(p.P,half); p.Q=Fixed(p.Q,half); p.DP=Fixed(p.DP,half); p.DQ=Fixed(p.DQ,half); p.InverseQ=Fixed(p.InverseQ,half); return p;
  }
  static byte[] Encode(byte tag,byte[] content) {
    var length=new System.Collections.Generic.List<byte>(); int n=content.Length;
    if(n<128) length.Add((byte)n); else { while(n>0) { length.Insert(0,(byte)(n&255)); n>>=8; } length.Insert(0,(byte)(128|length.Count)); }
    return new byte[]{tag}.Concat(length).Concat(content).ToArray();
  }
  static byte[] Integer(byte[] value) {
    while(value.Length>1 && value[0]==0) value=value.Skip(1).ToArray();
    if((value[0]&128)!=0) value=new byte[]{0}.Concat(value).ToArray(); return Encode(2,value);
  }
  static string Wrap(byte[] value,string label) {
    return "-----BEGIN "+label+"-----\n"+Convert.ToBase64String(value,Base64FormattingOptions.InsertLineBreaks).Replace("\r","")+"\n-----END "+label+"-----\n";
  }
  public static void Generate(string caFile,string keyFile,string dns,string target) {
    using(var ca=new X509Certificate2(Pem(File.ReadAllText(caFile),"CERTIFICATE")))
    using(var issuer=new RSACryptoServiceProvider())
    using(var leaf=new RSACryptoServiceProvider(3072)) {
      issuer.PersistKeyInCsp=false; leaf.PersistKeyInCsp=false;
      issuer.ImportParameters(ParseKey(File.ReadAllText(keyFile)));
      using(var pub=ca.GetRSAPublicKey()) {
        if(pub==null || !pub.ExportParameters(false).Modulus.SequenceEqual(issuer.ExportParameters(false).Modulus)) throw new Exception("La clave no pertenece a ca.pem.");
      }
      DateTimeOffset now=DateTimeOffset.UtcNow, until=now.AddDays(365);
      if(ca.NotAfter.ToUniversalTime()<until.UtcDateTime) until=new DateTimeOffset(ca.NotAfter.ToUniversalTime()).AddMinutes(-1);
      if(until<=now.AddDays(1) || ca.NotBefore.ToUniversalTime()>now.UtcDateTime) throw new Exception("La autoridad no tiene vigencia suficiente.");
      var request=new CertificateRequest("CN="+dns,leaf,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
      request.CertificateExtensions.Add(new X509BasicConstraintsExtension(false,false,0,true));
      request.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.DigitalSignature|X509KeyUsageFlags.KeyEncipherment,true));
      var purposes=new OidCollection(); purposes.Add(new Oid("1.3.6.1.5.5.7.3.1"));
      request.CertificateExtensions.Add(new X509EnhancedKeyUsageExtension(purposes,false));
      var san=new SubjectAlternativeNameBuilder(); san.AddDnsName(dns);
      if(!String.Equals(dns,"localhost",StringComparison.OrdinalIgnoreCase)) san.AddDnsName("localhost");
      san.AddIpAddress(System.Net.IPAddress.Loopback); request.CertificateExtensions.Add(san.Build());
      byte[] serial=new byte[16]; using(var rng=RandomNumberGenerator.Create()) rng.GetBytes(serial); serial[0]&=127; serial[0]|=1;
      using(var cert=request.Create(ca.SubjectName,X509SignatureGenerator.CreateForRSA(issuer,RSASignaturePadding.Pkcs1),now.AddMinutes(-5),until,serial)) {
        var p=leaf.ExportParameters(true);
        byte[] key=Encode(48,new byte[]{2,1,0}.Concat(Integer(p.Modulus)).Concat(Integer(p.Exponent)).Concat(Integer(p.D)).Concat(Integer(p.P)).Concat(Integer(p.Q)).Concat(Integer(p.DP)).Concat(Integer(p.DQ)).Concat(Integer(p.InverseQ)).ToArray());
        Directory.CreateDirectory(target);
        File.WriteAllText(Path.Combine(target,"server-key.pem"),Wrap(key,"RSA PRIVATE KEY"),new UTF8Encoding(false));
        File.WriteAllText(Path.Combine(target,"server-cert.pem"),Wrap(cert.Export(X509ContentType.Cert),"CERTIFICATE"),new UTF8Encoding(false));
      }
    }
  }
}
'@
[BlackoutCertificate]::Generate($caPath,$keyPath,$ServerName,$outputDir)
# Solo certificados nuevos. No contiene instrucciones SQL ejecutables ni cambia MySQL.
# Hereda los permisos del DataDir. La clave privada permanece en el VPS.
$result = [pscustomobject]@{
  version = 2
  preparado = $true
  nombre_servidor = $ServerName
  certificado = (Join-Path $outputDir 'server-cert.pem')
  ruta_clave = (Join-Path $outputDir 'server-key.pem')
  mysql_modificado = $false
}
if ($PassThru) { $result } else {
  $result | ConvertTo-Json
  Write-Output 'Preparado. Copia solamente este resultado al chat; no envies archivos PEM. MySQL no se ha cambiado.'
}
