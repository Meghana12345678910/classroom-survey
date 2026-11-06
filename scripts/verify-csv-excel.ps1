param([Parameter(Mandatory=$true)][string]$FixtureDirectory)
$ErrorActionPreference = 'Stop'
$surveyExcel = $null
$surveyBook = $null
function Assert-Csv($ok, $label) {
  if (-not $ok) { throw "FAIL: $label" }
}
try {
  $surveyExcel = New-Object -ComObject Excel.Application
  $surveyExcel.Visible = $false
  $surveyExcel.DisplayAlerts = $false
  $surveyExcel.AutomationSecurity = 3
  # Normal CSV open: BOM detects UTF-8, format 2 selects comma delimiters.
  $null = $surveyExcel.Workbooks.Open((Join-Path $FixtureDirectory 'responses.csv'),0,$true,2)
  $surveyBook = $surveyExcel.ActiveWorkbook
  $sheet = $surveyBook.Worksheets.Item(1)
  Assert-Csv ($sheet.UsedRange.Rows.Count -eq 3) 'exactly two response rows plus header'
  Assert-Csv ($sheet.UsedRange.Columns.Count -eq 9) 'metadata and ordered questions'
  $title = 'R' + [char]0x00e9 + 'sum' + [char]0x00e9 + ', "Quiz"'
  Assert-Csv ($sheet.Cells.Item(2,2).Value2 -ceq $title) 'Unicode, comma and quote preserved'
  Assert-Csv ($sheet.Cells.Item(2,3).Value2.Replace("`r",'') -ceq "Line 1`nLine 2") 'multiline description stays in one cell'
  $choice = [string][char]0x65e5 + [char]0x672c + [char]0x8a9e + ', "yes"'
  Assert-Csv ($sheet.Cells.Item(2,8).Value2 -ceq $choice) 'non-Latin choice text preserved'
  Assert-Csv ($sheet.Cells.Item(2,9).Value2 -ceq 'True') 'True/False answer preserved'
  Assert-Csv ($sheet.Cells.Item(3,9).Value2 -ceq '[Unanswered]') 'missing answer labeled'
  Assert-Csv ($sheet.Cells.Item(2,7).Value2 -ceq '2026-01-02T00:00:00Z') 'original submission timestamp preserved'
  Assert-Csv (-not $sheet.Cells.Item(1,8).HasFormula) 'question header does not execute formula'
  Assert-Csv (-not $sheet.Cells.Item(3,8).HasFormula) 'answer does not execute formula'
  Assert-Csv ($sheet.Cells.Item(3,8).Value2 -match "^'?=1\+1$") 'formula-like answer remains literal'
  $surveyBook.Close($false)
  $surveyBook = $null
  [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($sheet)
  $null = $surveyExcel.Workbooks.Open((Join-Path $FixtureDirectory 'empty.csv'),0,$true,2)
  $surveyBook = $surveyExcel.ActiveWorkbook
  $sheet = $surveyBook.Worksheets.Item(1)
  Assert-Csv ($sheet.UsedRange.Rows.Count -eq 1 -and $sheet.UsedRange.Columns.Count -eq 9) 'empty survey has headers only'
  $surveyBook.Close($false)
  $surveyBook = $null
  [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($sheet)
  'PASS: Desktop Excel CSV import, metadata, response rows, timestamps, Unicode, multiline fields, literal formulas, and empty export.'
} finally {
  if ($null -ne $surveyBook) { $surveyBook.Close($false) }
  if ($null -ne $surveyExcel) {
    $surveyExcel.Quit()
    [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($surveyExcel)
  }
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
