# Makes BluChimeSign's digital seal (a self-signed certificate named BluChimeSign, good for 10 years) and saves it as a
# new version of the secret documenso-signing-cert, locked with the service's own passphrase. Run it in a
# terminal (it never prints the key or the passphrase):
#   powershell -ExecutionPolicy Bypass -File bluchimesign\new-seal.ps1
# Nothing live changes: the service reads one fixed version until a new revision is pointed at this one.
$ErrorActionPreference = 'Stop'
$gcloud = "$env:LOCALAPPDATA\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
$openssl = "$env:ProgramFiles\Git\ucrt64\bin\openssl.exe"
$project = 'my-homes-documenso'

$service = & $gcloud run services describe documenso --project $project --region us-central1 --format=json | Out-String | ConvertFrom-Json
$env:SEAL_PASS = ($service.spec.template.spec.containers[0].env | Where-Object { $_.name -eq 'NEXT_PRIVATE_SIGNING_PASSPHRASE' }).value
if (-not $env:SEAL_PASS) { throw 'Could not read the service settings. Sign in with: gcloud auth login' }

$dir = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid())
New-Item -ItemType Directory $dir | Out-Null
try {
    & $openssl req -quiet -x509 -newkey rsa:2048 -nodes -keyout "$dir\key.pem" -out "$dir\cert.pem" -days 3650 -subj '/CN=BluChimeSign/O=BluChimeSign'
    if ($LASTEXITCODE -ne 0) { throw 'Could not make the certificate' }
    & $openssl pkcs12 -export -legacy -out "$dir\cert.p12" -inkey "$dir\key.pem" -in "$dir\cert.pem" -name BluChimeSign -passout env:SEAL_PASS
    if ($LASTEXITCODE -ne 0) { throw 'Could not pack the certificate' }
    & $gcloud secrets versions add documenso-signing-cert --data-file "$dir\cert.p12" --project $project
    if ($LASTEXITCODE -ne 0) { throw 'Could not save the seal' }
} finally {
    Remove-Item $dir -Recurse -Force
    Remove-Item Env:SEAL_PASS
}
Write-Host "`nThe new seal is saved. Tell Claude it's done." -ForegroundColor Green
