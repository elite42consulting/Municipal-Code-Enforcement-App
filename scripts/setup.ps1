Write-Host $pwd
$path = "$PSScriptRoot\..\"
Push-Location $path
Write-Host $path
Function FormatRelativeUrl()
{
    param(
        [string]$path,
        [bool]$trailingSlash = $true,
        [bool]$leadingSlash = $true
    )

    $path = $path.Trim('/') # Remove leading/trailing spaces
    if ($trailingSlash -And $path[-1] -ne "/")
    {
        # If the last character is not a slash, add one
        $path += "/"
    }
    if ($leadingSlash -And $path[0] -ne "/")
    {
        # If the first character is not a slash, add one
        $path = "/" + $path
    }
    $path = $path.Replace("\", "/") # Replace backslashes with forward slashes
    $path = $path.Replace("//", "/") # Replace double slashes with single slashes
    return $path
}


$choices = '&Yes', '&No'
$defineMicrosoftIds = $Host.UI.PromptForChoice('Microsoft Services', 'Do you want to define Microsoft Azure App ids during set up?', $choices, 1)

Write-Host "To skip replacing a value, press enter"
# Initialize an empty hashtable to store the user inputs
$inputs = @{ }

# Define the prompts in an array
$prompts = @(
    @{ "key" = "app_title"; "label" = "Enter human readable title of application (ex: Timesheet App)" }
    @{ "key" = "app_key_all_caps"; "label" = "Enter machine title of application (only [A-Z_] ex: TIMESHEET_APP)" }
    @{ "key" = "app_localhost_port"; "label" = "DEV Port to use for localhost (ex: 8080)" }
    @{ "key" = "app_url_path"; "label" = "Relative URL to app (ex: /timesheet/app/)" }
    @{ "key" = "api_url"; "label" = "DEV Full URL to API (ex: https://app.garrettcounty.local/timesheet/api/)" }
    @{ "key" = "api_client_id"; "label" = "DEV client id of your api (app guid if it's a gcgov\framework api)" }
    @{ "key" = "prod_app_url"; "label" = "PROD Full URL to this APP (ex: https://app.garrettcounty.org/timesheet/app/)" }
    @{ "key" = "prod_api_url"; "label" = "PROD Full URL to this API (ex: https://app.garrettcounty.org/timesheet/api/)" }
)

if ($defineMicrosoftIds -eq 0)
{
    $prompts.Add(@{ "key" = "app_microsoft_client_id"; "label" = "DEV and PROD Microsoft Azure App client id" })
    $prompts.Add(@{ "key" = "app_microsoft_tenant_id"; "label" = "DEV and PROD Microsoft Azure App tenant id" })
}
else {
    $inputs['app_microsoft_client_id'] = ''
    $inputs['app_microsoft_tenant_id'] = ''
}


# Loop through each prompt
foreach ($prompt in $prompts)
{
    # Prompt the user for input
    $inputValue = Read-Host $prompt.label

    # Store the input in the hashtable
    $inputs[$prompt.key] = $inputValue

}

# Ask the user if they want to edit any value in the hashtable
do
{
    # Prompt the user to select which value to edit
    $editPrompt = "Select the number corresponding to the value you want to edit or 0 to confirm all:`n"
    $i = 1
    foreach ($prompt in $prompts)
    {
        $editPrompt += -join ( $i, ". ", $prompt.key, ": ", $inputs[$prompt.key], "`n")
        $i++
    }
    $editPrompt += "0. Done editing"

    $editIndex = Read-Host $editPrompt
    if ($editIndex -ne "0")
    {
        $editIndex = [int]$editIndex
        if ($editIndex -ge 1 -and $editIndex -le $prompts.Count)
        {
            $editKey = $prompts[$editIndex - 1].key
            $newValue = Read-Host "Enter the new value for "$editKey
            $inputs[$editKey] = $newValue
        }
        else
        {
            Write-Host "Invalid selection. Please enter a number between 1 and ${$inputs.Keys.Count} or 0 to exit editing." -ForegroundColor Red
            $editIndex = $false
        }
    }
} while ($editIndex -ne "0")

$inputs['prod_api_client_id'] = $inputs['api_client_id']

#host regex
$prod_app_host_regex = $inputs['prod_app_url'].TrimEnd(' \/').Replace('http://', '').Replace('https://', '').Replace('.', '\.');
if( $prod_app_host_regex.IndexOf('/') -gt -1) {
    $prod_app_host_regex = $prod_app_host_regex.Substring( 0, $prod_app_host_regex.IndexOf('/'))
}
$inputs['prod_app_host_regex'] = $prod_app_host_regex

$replaceInExtensions = '^\.(ini|js|ts|vue|json|config|env|production)$'
$replacementTable = @{
    "Code Enforcement" = $inputs['app_title'].Trim();
    "CODE_ENFORCEMENT" = $inputs['app_key_all_caps'].Trim()
    "8080" = $inputs['app_localhost_port'].Trim();
    "/code-enforcement/app/" = $inputs['app_localhost_port'].Trim();
    "https://app.garrettcounty.local/code-enforcement/api/" = $inputs['api_url'].TrimEnd(' /\')+"/";
    "{api_client_id}" = $inputs['api_client_id'].Trim()
    "{prod_api_client_id}" = $inputs['api_client_id'].Trim()
    "{prod_app_url}" = $inputs['prod_app_url'].TrimEnd(' \/');
    "{prod_app_host_regex}" = $prod_app_host_regex;
    "{prod_api_url}" = $inputs['prod_api_url'].TrimEnd(' \/')+"/";
    "{app_microsoft_client_id}" = $inputs['app_microsoft_client_id'].Trim();
    "{app_microsoft_tenant_id}" = $inputs['app_microsoft_tenant_id'].Trim();
}

foreach ($key in $replacementTable.Keys)
{
    $value = $replacementTable[$key]
    if ($value -eq '' -Or $null -eq $value)
    {
        continue;
    }

    Write-Host "Replace $key in project files" -ForegroundColor Yellow
    foreach ($file in Get-ChildItem -Exclude node_modules -Recurse | Where-Object { Select-String $key $_ -Quiet })
    {
        $tmpValue = $value
        #escape backslash in json files
        if ($file.Extension -eq '.json')
        {
            $tmpValue = $value.Replace("\", "\\")
        }
        if ($file.Extension -match $replaceInExtensions)
        {
            Write-Host "--"$file.FullName
            (Get-Content $file.FullName).Replace($key, $tmpValue) | Set-Content $file.FullName
        }
    }

}
