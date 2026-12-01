// «Київ. Вистояти» — запускатор для Windows: открывает игру окном приложения (Edge/Chrome --app),
// иначе в браузере по умолчанию. Игра всегда последней версии с GitHub Pages. Сборка: build.ps1.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;

[assembly: AssemblyTitle("Kyiv. Vystoiaty")]
[assembly: AssemblyProduct("Kyiv. Vystoiaty BETA")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Launcher
{
    const string Url = "https://danilkokryuk-debug.github.io/kyiv-vystoiaty/";

    static void Main()
    {
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] browsers = {
            Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(local, @"Google\Chrome\Application\chrome.exe"),
        };
        foreach (string exe in browsers)
        {
            if (!File.Exists(exe)) continue;
            try { Process.Start(exe, "--app=\"" + Url + "\" --start-maximized"); return; }
            catch (Exception) { } // браузер не запустился — пробуем следующий
        }
        Process.Start(new ProcessStartInfo(Url) { UseShellExecute = true });
    }
}
