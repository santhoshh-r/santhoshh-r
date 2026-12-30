$ErrorActionPreference = 'Stop'
node "$PSScriptRoot/assets/studio.mjs"
if ($LASTEXITCODE) { throw 'README generation failed' }
