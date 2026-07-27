Param(
    [Parameter()]
    [string]
    $env='prod'
)
if ($env -eq $null) {
    $env = read-host -Prompt "Please enter an environment (local, dev, or prod)"
}

function Menu ($object, $prompt) {
    if (!$object) { Throw 'Must provide an object.' }
    $ok = $false
    Write-Host ''
    do {
        if ($prompt) { Write-Host $prompt }
        for ($i = 0; $i -lt $object.count; $i++) {
            Write-Host $i`. $object[$i]
        }
        Write-Host ''
        $answer = Read-Host
        if ($answer -in 0..($object.count-1)) {
            $object[$answer]
            $ok = $true
        } else {
            Write-Host 'Not an option!' -ForegroundColor Red
            Write-Host ''
        }
    } while (!$ok)
}


Write-Host "git pull"
git pull

Write-Host "`nMost Recent Tags:"
$recentTags = git tag --sort=version:refname | select -Last 5

$tag = menu -object $recentTags -prompt 'Which tag do you want to check out?'

Write-Host "git checkout tags/$tag"
git checkout tags/$tag

#UPDATE VERSION
Write-Host "Set versions"
$status = git status | Select -first 1
$statusWords = -split $status
$appVersion = $statusWords[-1]
Write-Host "App version: $appVersion"

$status = git -C ../api status | Select -first 1
$statusWords = -split $status
$apiVersion = $statusWords[-1]
Write-Host "API version: $apiVersion"

$jsonBase = @{}
$jsonBase.Add("app",$appVersion)
$jsonBase.Add("api",$apiVersion)
$jsonBase.Add("inherit",$true)
$jsonBase | ConvertTo-Json | Out-File "version.json"
$jsonBase | ConvertTo-Json | Out-File "../api/version.json"

Write-Host "nvm install lts"
nvm install lts

Write-Host "nvm use lts"
nvm use lts

Write-Host "Waiting..."
Start-Sleep -Seconds 3

Write-Host "yarn install"
yarn install

Write-Host "yarn build"
yarn build

Write-Host "update environment files"
Copy-Item -Path dist/web-$env.config -Destination dist/web.config
Remove-Item dist/web-prod.config
Remove-Item dist/web-local.config

Write-Host "deploy build"
robocopy /MIR /Z dist dist_www

Write-Host "delete temp build directory"
rm -r -Force dist
