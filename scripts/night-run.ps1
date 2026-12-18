<#
.SYNOPSIS
  Night mode: runs spec -> plan -> implement -> review (-> fixes) for each story, unattended.
  The rules the AI follows are in the "Night mode" section of docs/sdlc/WORKFLOW.md.

.DESCRIPTION
  Every phase is a fresh `claude -p` session. All work goes to the branch night/YYYY-MM-DD.
  Nothing is pushed or merged. The night stops at the first blocked phase or at -StopAt.
  The script can be re-run: phases already finished (listed in .night/state-YYYY-MM-DD.txt) are skipped.
  The AI decision log is docs/night-log/YYYY-MM-DD.md, raw output of every phase is in .night/.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/night-run.ps1 -Stories S-02,S-29,S-03

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/night-run.ps1 -Stories S-02 -Trial
  Trial run: only the spec phase of the first story.
#>
param(
  [string[]]$Stories = @('S-02', 'S-29', 'S-03'),
  [string]$StopAt = '07:00',
  [int]$MaxFixRounds = 2,
  [string]$Model = 'opus',
  [int]$PhaseTimeoutMinutes = 150,
  [int]$RetryWaitMinutes = 15,
  [int]$MaxRetries = 4,
  [switch]$Trial
)

$ErrorActionPreference = 'Continue'
$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = $utf8
$OutputEncoding = $utf8

$repo = Split-Path $PSScriptRoot -Parent
Set-Location $repo

# `-File` passes "S-02,S-29" as one string, so split on commas here.
$Stories = @($Stories | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })

# A night is named after its evening: starting or resuming after midnight continues the same night.
$date = (Get-Date).AddHours(-12).ToString('yyyy-MM-dd')
$branch = "night/$date"
$logDir = Join-Path $repo '.night'
New-Item -ItemType Directory -Force $logDir | Out-Null
$runLog = Join-Path $logDir "run-$date.log"
$stateFile = Join-Path $logDir "state-$date.txt"
if (-not (Test-Path $stateFile)) { New-Item -ItemType File $stateFile | Out-Null }

$stopTime = [datetime]::Today.Add([timespan]::Parse($StopAt))
if ($stopTime -le (Get-Date)) { $stopTime = $stopTime.AddDays(1) }

function Write-Log([string]$message) {
  $line = '[{0}] {1}' -f (Get-Date -Format 'HH:mm:ss'), $message
  Write-Host $line
  Add-Content -Path $runLog -Value $line -Encoding UTF8
}

function Invoke-Git([string[]]$gitArgs) {
  $out = & git @gitArgs 2>&1 | Out-String
  if ($LASTEXITCODE -ne 0) { throw "git $($gitArgs -join ' ') failed: $out" }
  return $out.Trim()
}

function Get-State([string]$key) {
  $line = Get-Content $stateFile | Where-Object { $_ -like "$key *" } | Select-Object -Last 1
  if (-not $line) { return $null }
  return ($line.Substring($key.Length)).Trim()
}

function Test-Done([string]$key) {
  return [bool](Get-Content $stateFile | Where-Object { $_ -eq $key })
}

function Set-State([string]$line) {
  Add-Content -Path $stateFile -Value $line -Encoding UTF8
}

function Stop-Night([string]$reason) {
  Write-Log "NIGHT STOPPED: $reason"
  Write-Log "Decision log: docs/night-log/$date.md, raw output: .night/"
  exit 1
}

# Keep the laptop awake while the script runs (released automatically when it exits).
# Closing the lid can still put it to sleep, depending on the power settings.
Add-Type -Name Power -Namespace NightRun -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);'
[NightRun.Power]::SetThreadExecutionState([uint32]2147483649) | Out-Null # ES_CONTINUOUS | ES_SYSTEM_REQUIRED

$claudeExe = (Get-Command claude -ErrorAction SilentlyContinue).Source
if (-not $claudeExe) { Stop-Night 'claude was not found on PATH' }

# --- start conditions ---------------------------------------------------------------------------
$dirty = Invoke-Git @('status', '--porcelain')
if ($dirty) { Stop-Night "the working tree is not clean:`n$dirty" }

$current = Invoke-Git @('rev-parse', '--abbrev-ref', 'HEAD')
if ($current -ne $branch) {
  & git show-ref --verify --quiet "refs/heads/$branch"
  if ($LASTEXITCODE -eq 0) { Invoke-Git @('switch', $branch) | Out-Null }
  else { Invoke-Git @('switch', '-c', $branch, 'main') | Out-Null }
}

Write-Log "Night run on $branch, stories: $($Stories -join ', '), stop at $($stopTime.ToString('yyyy-MM-dd HH:mm')), model $Model$(if ($Trial) { ', TRIAL' })"

# --- one phase = one fresh claude session ------------------------------------------------------
function Invoke-Claude([string]$prompt, [string]$tag) {
  $promptFile = Join-Path $logDir "$date-$tag.prompt.txt"
  $outFile = Join-Path $logDir "$date-$tag.out.json"
  $errFile = Join-Path $logDir "$date-$tag.err.txt"
  [IO.File]::WriteAllText($promptFile, $prompt, $utf8)

  $argList = @(
    '-p', '--model', $Model,
    '--permission-mode', 'auto', '--permission-prompts', 'none',
    '--output-format', 'json',
    '--disallowed-tools', '"Bash(git push*)"', '"Bash(git merge*)"', '"Bash(git rebase*)"', '"Bash(git reset*)"'
  )

  for ($attempt = 1; $attempt -le $MaxRetries; $attempt++) {
    if ((Get-Date) -gt $stopTime) { return @{ ok = $false; text = 'stop time reached' } }
    $proc = Start-Process -FilePath $claudeExe -ArgumentList $argList -NoNewWindow -PassThru `
      -RedirectStandardInput $promptFile -RedirectStandardOutput $outFile -RedirectStandardError $errFile
    $null = $proc.Handle # needed so ExitCode is available later
    if (-not $proc.WaitForExit($PhaseTimeoutMinutes * 60 * 1000)) {
      & taskkill /PID $proc.Id /T /F | Out-Null
      return @{ ok = $false; text = "timeout after $PhaseTimeoutMinutes min" }
    }
    $proc.WaitForExit()

    $result = $null
    try { $result = Get-Content $outFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch { $result = $null }
    if ($proc.ExitCode -eq 0 -and $result -and -not $result.is_error) {
      return @{ ok = $true; text = [string]$result.result }
    }

    $errTail = ''
    if (Test-Path $errFile) { $errTail = (Get-Content $errFile -Tail 5 -Encoding UTF8) -join ' | ' }
    $resultText = if ($result) { [string]$result.result } else { '' }
    Write-Log "  claude failed (exit $($proc.ExitCode), attempt $attempt/$MaxRetries): $errTail $resultText"
    if ($attempt -lt $MaxRetries) {
      Write-Log "  waiting $RetryWaitMinutes min (usage limit or network?)"
      Start-Sleep -Seconds ($RetryWaitMinutes * 60)
    }
  }
  return @{ ok = $false; text = 'claude kept failing' }
}

function Get-NightResult([string]$text) {
  $found = [regex]::Matches($text, 'NIGHT_RESULT:\s*(OK|FIXES_NEEDED|BLOCKED)([^\r\n]*)')
  if ($found.Count -eq 0) { return @{ status = 'BLOCKED'; reason = 'no NIGHT_RESULT line in the reply' } }
  $last = $found[$found.Count - 1]
  return @{ status = $last.Groups[1].Value; reason = $last.Groups[2].Value.Trim() }
}

function Test-AfterPhase([string]$tag, [bool]$runCheck) {
  $now = Invoke-Git @('rev-parse', '--abbrev-ref', 'HEAD')
  if ($now -ne $branch) { Stop-Night "$tag left the branch $branch (now on $now)" }
  $dirty = Invoke-Git @('status', '--porcelain')
  if ($dirty) { Stop-Night "$tag left uncommitted changes:`n$dirty" }
  if ($runCheck) {
    $checkLog = Join-Path $logDir "$date-$tag.check.txt"
    & npm run check *> $checkLog
    if ($LASTEXITCODE -ne 0) { Stop-Night "npm run check is red after $tag (see $checkLog)" }
  }
}

function Invoke-Phase([string]$story, [string]$phase, [string]$task, [bool]$runCheck) {
  $tag = "$story-$phase"
  if (Test-Done "$story $phase done") { Write-Log "$tag already done, skipping"; return 'OK' }
  if ((Get-Date) -gt $stopTime) { Stop-Night 'stop time reached' }

  Write-Log "$tag started"
  $prompt = @"
NIGHT MODE - read the "Night mode" section of docs/sdlc/WORKFLOW.md first and follow it strictly.
Bartosz is asleep: nobody will answer questions. Today's decision log: docs/night-log/$date.md.
Current branch: $branch (stay on it).

Story: $story. Phase: $phase.

$task

End your final reply with exactly one line: NIGHT_RESULT: OK, NIGHT_RESULT: FIXES_NEEDED or NIGHT_RESULT: BLOCKED <reason>.
"@
  $run = Invoke-Claude $prompt $tag
  if (-not $run.ok) { Stop-Night "$tag could not run: $($run.text)" }

  $result = Get-NightResult $run.text
  Write-Log "$tag finished: $($result.status) $($result.reason)"
  if ($result.status -eq 'BLOCKED') { Stop-Night "$tag blocked: $($result.reason)" }
  Test-AfterPhase $tag $runCheck
  if ($result.status -eq 'OK') { Set-State "$story $phase done" }
  return $result.status
}

# --- the night ---------------------------------------------------------------------------------
foreach ($story in $Stories) {
  if (Test-Done "$story story done") { Write-Log "$story already done, skipping"; continue }

  $base = Get-State "$story base"
  if (-not $base) {
    $base = Invoke-Git @('rev-parse', 'HEAD')
    Set-State "$story base $base"
  }
  $findDocs = "Find the spec and plan of $story through the links in docs/backlog/BACKLOG.md."

  Invoke-Phase $story 'spec' @"
Follow .claude/skills/spec/SKILL.md for $story. Then, as night mode rule 2 says, answer the open questions
yourself, approve the spec, update the backlog and commit it (docs(NNN): ...).
"@ $false | Out-Null
  if ($Trial) { Write-Log 'Trial finished: spec phase only.'; exit 0 }

  Invoke-Phase $story 'plan' @"
Follow .claude/skills/plan/SKILL.md for the spec of $story. $findDocs
Approve the plan as night mode rule 2 says, update the backlog and commit (docs(NNN): ...).
"@ $false | Out-Null

  Invoke-Phase $story 'implement' @"
Follow .claude/skills/implement/SKILL.md for the plan of $story. $findDocs
Work on the current branch (rule 1), do every step, commit after each one.
Finish with npm run check and npm run test:e2e green.
"@ $true | Out-Null

  $round = 0
  while ($true) {
    $reviewPhase = if ($round -eq 0) { 'review' } else { "review$round" }
    $status = Invoke-Phase $story $reviewPhase @"
Follow .claude/skills/review/SKILL.md for $story. $findDocs
The changes of this story are $base..HEAD on the current branch (not main...HEAD: earlier stories of the night
are on this branch too). The reviewer agent edits nothing; you write and commit the report
(append a new section if the report exists). Blocking issues -> reply NIGHT_RESULT: FIXES_NEEDED.
No blocking issues -> set the backlog status as night mode rule 6 says, commit, reply NIGHT_RESULT: OK.
"@ $false
    if ($status -eq 'OK') { break }

    $round++
    if ($round -gt $MaxFixRounds) { Stop-Night "$story still has blocking issues after $MaxFixRounds fix rounds" }
    Invoke-Phase $story "fix$round" @"
Fix the blocking issues from the latest section of the review report of $story. $findDocs
Test first, commit each fix (fix(NNN): ...), also fix small in-scope suggestions (rule 5),
append a short "Fixes" note to the review report and commit it. Finish with npm run check and npm run test:e2e green.
"@ $true | Out-Null
  }

  Set-State "$story story done"
  Write-Log "$story done (waiting for Bartosz: playtest and merge)"
}

Write-Log "Night finished. Decision log: docs/night-log/$date.md. Branch: $branch (not pushed, not merged)."
exit 0
