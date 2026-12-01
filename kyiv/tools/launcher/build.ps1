# Собирает kyiv/download/Kyiv-Vystoiaty.exe компилятором C#, встроенным в Windows (.NET Framework 4).
# Нужен Python с Pillow — только чтобы сделать icon.ico из icons/icon-512.png.
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$kyiv = Resolve-Path "$here\..\.."
$ico = Join-Path $here 'icon.ico'
python -c "import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])" "$kyiv\icons\icon-512.png" $ico
if ($LASTEXITCODE) { throw 'icon.ico не создан' }
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$out = "$kyiv\download\Kyiv-Vystoiaty.exe"
& $csc /nologo /optimize /target:winexe "/win32icon:$ico" "/out:$out" "$here\Launcher.cs"
Remove-Item $ico  # временный, в репозиторий не кладём
if ($LASTEXITCODE) { throw 'csc: ошибка сборки' }
Write-Host "Собрано: $out"
