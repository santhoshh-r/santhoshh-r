param([switch]$StatsOnly, [string]$ApiToken)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot

try {
    $headers = @{}
    if ($ApiToken) { $headers.Authorization = "Bearer $ApiToken" }
    $repos = @()
    $page = 1
    do {
        $batch = Invoke-RestMethod "https://api.github.com/users/santhoshh-r/repos?type=owner&sort=full_name&per_page=100&page=$page" -Headers $headers
        $repos += $batch
        $page++
    } while ($batch.Count -eq 100)
    $languages = @($repos.language | Where-Object { $_ } | Sort-Object -Unique)
    $commits = Invoke-RestMethod 'https://api.github.com/search/commits?q=author:santhoshh-r&per_page=1' -Headers $headers
    if ($commits.incomplete_results -ne $false -or $null -eq $commits.total_count -or !$repos.Count -or !$languages.Count) {
        throw 'Incomplete GitHub profile data'
    }
    # Render all three outputs from the same snapshot before writing any files.
    $outputs = @{}
    foreach ($file in 'README.md','assets/editorial/details.svg','assets/editorial/details-mobile.svg') {
        $template = if ($file -eq 'README.md') { 'readme.source.md' } else { $file.Replace('.svg','.template.svg') }
        $source = Get-Content $template -Raw -Encoding UTF8
        $result = $source.Replace('{{repos}}', [string]$repos.Count).Replace('{{languages}}', [string]$languages.Count).Replace('{{commits}}', [string]$commits.total_count)
        if ($result.Contains('{{')) { throw "Unresolved placeholders in $template" }
        if ($file.EndsWith('.svg')) { [void][xml]$result }
        $previous = if (Test-Path $file) { Get-Content $file -Raw -Encoding UTF8 } else { '' }
        if ($previous -ceq $result) { continue }
        if ($StatsOnly) {
            $pattern = [regex]::Escape($source)
            foreach ($field in '{{repos}}','{{languages}}','{{commits}}') {
                $pattern = $pattern.Replace([regex]::Escape($field), '[0-9]+')
            }
            if ($previous -cnotmatch ("\A" + $pattern + "\z")) {
                throw "Unexpected design change in $file. Run build.ps1 to publish template changes."
            }
        }
        $outputs[$file] = $result
    }
    foreach ($file in $outputs.Keys) {
        [IO.File]::WriteAllText("$PSScriptRoot/$file", $outputs[$file])
    }
}
finally {
    Pop-Location
}
