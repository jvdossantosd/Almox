$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$outDir = "C:\Users\pesca\Documents\Software de Controle de Estoque\docs\screenshots"
if (!(Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force }

$routes = @(
  @{ name = "dashboard"; url = "http://localhost:4173/#/" },
  @{ name = "estoque"; url = "http://localhost:4173/#/estoque" },
  @{ name = "movimentacoes"; url = "http://localhost:4173/#/movimentacoes" },
  @{ name = "reposicao"; url = "http://localhost:4173/#/reposicao" },
  @{ name = "compras"; url = "http://localhost:4173/#/compras" },
  @{ name = "relatorios"; url = "http://localhost:4173/#/relatorios" },
  @{ name = "configuracoes"; url = "http://localhost:4173/#/configuracoes" }
)

$viewports = @(
  @{ name = "1280"; size = "1280,800" },
  @{ name = "768";  size = "768,1024" },
  @{ name = "375";  size = "375,812" }
)

foreach ($vp in $viewports) {
  foreach ($r in $routes) {
    $fileName = "$($r.name)_$($vp.name).png"
    $tempFile = Join-Path $env:TEMP $fileName
    $destFile = Join-Path $outDir $fileName
    $args = "--headless=new --no-sandbox --disable-gpu --virtual-time-budget=2500 --window-size=$($vp.size) --screenshot=$tempFile $($r.url)"
    
    Start-Process -FilePath $chrome -ArgumentList $args -NoNewWindow -Wait
    if (Test-Path $tempFile) {
      Copy-Item $tempFile $destFile -Force
      Remove-Item $tempFile -Force
      Write-Host "Captured: $fileName -> $([Math]::Round((Get-Item $destFile).Length / 1024, 1)) KB"
    } else {
      Write-Warning "Failed: $fileName"
    }
  }
}
