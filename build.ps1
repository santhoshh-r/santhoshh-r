param([switch]$StatsOnly, [string]$ApiToken)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot

try {
    $headers = @{}
    if ($ApiToken) { $headers.Authorization = "Bearer $ApiToken" }
    $repos = @()
    $page = 1
    do {
        $batch = Invoke-RestMethod "https://api.github.com/users/santjsx/repos?type=owner&sort=full_name&per_page=100&page=$page" -Headers $headers
        $repos += $batch
        $page++
    } while ($batch.Count -eq 100)
    $languages = @($repos.language | Where-Object { $_ } | Sort-Object -Unique)
    $commits = Invoke-RestMethod 'https://api.github.com/search/commits?q=author:santjsx&per_page=1' -Headers $headers
    if ($commits.incomplete_results -ne $false -or $null -eq $commits.total_count -or !$repos.Count -or !$languages.Count) {
        throw 'Incomplete GitHub profile data'
    }
    $source = Get-Content readme.source.md -Raw -Encoding UTF8
    $result = $source.Replace('{{repos}}', [string]$repos.Count).Replace('{{languages}}', [string]$languages.Count).Replace('{{commits}}', [string]$commits.total_count)
    if ($result.Contains('{{')) { throw 'Unresolved README placeholders' }
    foreach ($variant in "profile", "profile-mobile") {
        [void][xml](Get-Content "assets/$variant.svg" -Raw -Encoding UTF8)
    }
    $previous = if (Test-Path README.md) { Get-Content README.md -Raw -Encoding UTF8 } else { "" }
    if ($previous -ceq $result) { return }
    if ($StatsOnly) {
        # A scheduled run may only change the three counts.
        $counts = '\*\*\d+\*\*&nbsp;(?=public repos|languages|commits)'
        if (($previous -replace $counts, '') -cne ($result -replace $counts, '')) {
            throw 'README differs from its template. Run build.ps1 to publish design changes.'
        }
    }
    [IO.File]::WriteAllText("$PSScriptRoot/README.md", $result)
}
finally {
    Pop-Location
}
