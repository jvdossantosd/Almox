$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$outDir = "C:\Users\pesca\Documents\Software de Controle de Estoque\docs\screenshots"
$tempScreenDir = Join-Path $env:TEMP "almox_screenshots"
$tempUserData = Join-Path $env:TEMP "chrome_almox_headless"

if (!(Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force }
if (!(Test-Path $tempScreenDir)) { New-Item -ItemType Directory -Path $tempScreenDir -Force }
if (!(Test-Path $tempUserData)) { New-Item -ItemType Directory -Path $tempUserData -Force }

$routes = @(
  @{ name = "dashboard"; url = "http://127.0.0.1:4173/#/" },
  @{ name = "estoque"; url = "http://127.0.0.1:4173/#/estoque" },
  @{ name = "movimentacoes"; url = "http://127.0.0.1:4173/#/movimentacoes" },
  @{ name = "reposicao"; url = "http://127.0.0.1:4173/#/reposicao" },
  @{ name = "compras"; url = "http://127.0.0.1:4173/#/compras" },
  @{ name = "relatorios"; url = "http://127.0.0.1:4173/#/relatorios" },
  @{ name = "configuracoes"; url = "http://127.0.0.1:4173/#/configuracoes" }
)

$viewports = @(
  @{ name = "1280"; size = "1280,800" },
  @{ name = "768";  size = "768,1024" },
  @{ name = "375";  size = "375,812" }
)

foreach ($vp in $viewports) {
  foreach ($r in $routes) {
    $fileName = "$($r.name)_$($vp.name).png"
    $tempFile = Join-Path $tempScreenDir $fileName
    $finalFile = Join-Path $outDir $fileName
    
    if (Test-Path $tempFile) { Remove-Item $tempFile -Force }

    $argList = @(
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--user-data-dir=$tempUserData",
      "--virtual-time-budget=3000",
      "--window-size=$($vp.size)",
      "--screenshot=$tempFile",
      $r.url
    )
    
    $p = Start-Process -FilePath $chrome -ArgumentList $argList -NoNewWindow -Wait -PassThru
    if (Test-Path $tempFile) {
      Copy-Item -Path $tempFile -Destination $finalFile -Force
      $sizeKb = [Math]::Round((Get-Item $finalFile).Length / 1024, 1)
      Write-Host "Captured: $fileName -> $sizeKb KB"
    } else {
      Write-Warning "Failed: $fileName"
    }
  }
}

# Also capture print PDFs
$pdfKardexTemp = Join-Path $tempScreenDir "ficha_kardex_print.pdf"
$pdfComprasTemp = Join-Path $tempScreenDir "solicitacao_compra_print.pdf"

$p1 = Start-Process -FilePath $chrome -ArgumentList @(
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--user-data-dir=$tempUserData",
  "--virtual-time-budget=3000",
  "--print-to-pdf=$pdfKardexTemp",
  "http://127.0.0.1:4173/#/movimentacoes"
) -NoNewWindow -Wait -PassThru

if (Test-Path $pdfKardexTemp) {
  Copy-Item -Path $pdfKardexTemp -Destination (Join-Path $outDir "ficha_kardex_print.pdf") -Force
  Write-Host "Captured: ficha_kardex_print.pdf -> $([Math]::Round((Get-Item $pdfKardexTemp).Length / 1024, 1)) KB"
}

$p2 = Start-Process -FilePath $chrome -ArgumentList @(
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--user-data-dir=$tempUserData",
  "--virtual-time-budget=3000",
  "--print-to-pdf=$pdfComprasTemp",
  "http://127.0.0.1:4173/#/compras"
) -NoNewWindow -Wait -PassThru

if (Test-Path $pdfComprasTemp) {
  Copy-Item -Path $pdfComprasTemp -Destination (Join-Path $outDir "solicitacao_compra_print.pdf") -Force
  Write-Host "Captured: solicitacao_compra_print.pdf -> $([Math]::Round((Get-Item $pdfComprasTemp).Length / 1024, 1)) KB"
}
