# The VS Code window of the capture workspace: brings it to the front at the capture size and
# prints its visible bounds as "x y width height", or saves a PNG of it. Called by capture.mjs.
#   -Title  part of the window title (the workspace folder's name)
#   -Out    PNG path; without it, the bounds are printed only
param(
  [Parameter(Mandatory)] [string] $Title,
  [int] $Width = 1600,
  [int] $Height = 1000,
  [string] $Out
)
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class CaptureWin {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int ht, uint flags);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
  public static RECT Visible(IntPtr h) {
    RECT r;
    // DWMWA_EXTENDED_FRAME_BOUNDS: the window without its invisible resize border.
    if (DwmGetWindowAttribute(h, 9, out r, Marshal.SizeOf(typeof(RECT))) != 0) GetWindowRect(h, out r);
    return r;
  }
}
'@
[void][CaptureWin]::SetProcessDPIAware()

$window = Get-Process Code -ErrorAction SilentlyContinue |
  Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like "*$Title*" } |
  Select-Object -First 1
if (-not $window) { throw "No VS Code window with '$Title' in its title. Open the workspace first." }
$h = $window.MainWindowHandle

[void][CaptureWin]::ShowWindow($h, 9) # SW_RESTORE: a maximised window can't be sized
$x = 40; $y = 40
[void][CaptureWin]::SetWindowPos($h, [IntPtr]::Zero, $x, $y, $Width, $Height, 0x0040)
# The outer rectangle includes an invisible border; size again so the visible part is exact.
$outer = New-Object CaptureWin+RECT
[void][CaptureWin]::GetWindowRect($h, [ref]$outer)
$seen = [CaptureWin]::Visible($h)
$extraW = ($outer.Right - $outer.Left) - ($seen.Right - $seen.Left)
$extraH = ($outer.Bottom - $outer.Top) - ($seen.Bottom - $seen.Top)
[void][CaptureWin]::SetWindowPos($h, [IntPtr]::Zero, $x, $y, $Width + $extraW, $Height + $extraH, 0x0040)
[void][CaptureWin]::SetForegroundWindow($h)
Start-Sleep -Milliseconds 400
$seen = [CaptureWin]::Visible($h)
$w = $seen.Right - $seen.Left
$ht = $seen.Bottom - $seen.Top

if ($Out) {
  $bitmap = New-Object System.Drawing.Bitmap $w, $ht
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.CopyFromScreen($seen.Left, $seen.Top, 0, 0, $bitmap.Size)
  $bitmap.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose(); $bitmap.Dispose()
}
"$($seen.Left) $($seen.Top) $w $ht"
