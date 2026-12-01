@echo off
rem "Kyiv. Vystoiaty" - zapusk oknom prylozhennia. Hra zavzhdy ostannoi versii z GitHub.
set "URL=https://danilkokryuk-debug.github.io/asfalt-kazan-87/kyiv/"
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%EDGE%" (start "" "%EDGE%" --app="%URL%" & exit /b)
if exist "%CHROME%" (start "" "%CHROME%" --app="%URL%" & exit /b)
start "" "%URL%"
