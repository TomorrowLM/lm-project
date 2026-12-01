param([switch]$Center, [switch]$Reverse, [switch]$Normal, [switch]$Minimized, [Parameter(Mandatory = $true)][string]$Executable)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class WindowProbe {
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd, out Rect rect);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
}
'@
$screens = [System.Windows.Forms.Screen]::AllScreens
if ($screens.Count -lt 2) { throw 'Two monitors are required' }
$first = @($screens | Where-Object Primary)[0]
$second = @($screens | Where-Object { -not $_.Primary })[0]
if ($Reverse) { $swap = $first; $first = $second; $second = $swap }
$form = New-Object System.Windows.Forms.Form
$form.Text = 'WorkspaceSwitcher cross-display diagnostic'
$form.StartPosition = [System.Windows.Forms.FormStartPosition]::Manual
$form.Bounds = New-Object System.Drawing.Rectangle ($second.WorkingArea.Left + 100), ($second.WorkingArea.Top + 100), 500, 350
try {
  $form.Show()
  [System.Windows.Forms.Application]::DoEvents()
  if ($Minimized) { $form.WindowState = [System.Windows.Forms.FormWindowState]::Minimized }
  elseif (-not $Normal) { $form.WindowState = [System.Windows.Forms.FormWindowState]::Maximized }
  [System.Windows.Forms.Application]::DoEvents()
  $assembly = [Reflection.Assembly]::LoadFrom($Executable)
  $type = $assembly.GetType('WorkspaceSwitcher.App.WorkspaceForm')
  if ($Normal -or $Minimized) {
    $normalMethod = $type.GetMethod('MoveNormalWindowToDisplayMaximized', [Reflection.BindingFlags]'NonPublic,Static')
    if ($null -eq $normalMethod) { throw 'Normal window maximize move helper does not exist' }
    $arguments = New-Object object[] 2
    $arguments[0] = $form.Handle
    $arguments[1] = $first.PSObject.BaseObject
    $result = $normalMethod.Invoke($null, $arguments)
    [System.Windows.Forms.Application]::DoEvents()
    $actual = [System.Windows.Forms.Screen]::FromHandle($form.Handle)
    $zoomed = [WindowProbe]::IsZoomed($form.Handle)
    Write-Output "result=$result target=$($first.DeviceName) actual=$($actual.DeviceName) maximized=$zoomed"
    if (-not $result -or $actual.DeviceName -ne $first.DeviceName -or -not $zoomed) { exit 1 }
    exit 0
  }
  if ($Center) {
    $centerMethod = $type.GetMethod('RestoreWindowCenteredOnCurrentScreen', [Reflection.BindingFlags]'NonPublic,Static')
    if ($null -eq $centerMethod) { throw 'Center restore helper does not exist' }
    $result = $centerMethod.Invoke($null, [object[]]@($form.Handle))
    [System.Windows.Forms.Application]::DoEvents()
    $rect = New-Object WindowProbe+Rect
    [void][WindowProbe]::GetWindowRect($form.Handle, [ref]$rect)
    $work = $second.WorkingArea
    $width = [int][Math]::Floor($work.Width / 2)
    $height = [int][Math]::Floor($work.Height / 2)
    $x = $work.Left + [int][Math]::Floor(($work.Width - $width) / 2)
    $y = $work.Top + [int][Math]::Floor(($work.Height - $height) / 2)
    Write-Output "actual=$($rect.Left),$($rect.Top),$($rect.Right),$($rect.Bottom) expected=$x,$y,$($x + $width),$($y + $height)"
    if (-not $result -or $rect.Left -ne $x -or $rect.Top -ne $y -or ($rect.Right - $rect.Left) -ne $width -or ($rect.Bottom - $rect.Top) -ne $height) { exit 1 }
    exit 0
  }
  $method = $type.GetMethod('MoveMaximizedWindowToDisplay', [Reflection.BindingFlags]'NonPublic,Static')
  $before = New-Object WindowProbe+Rect
  [void][WindowProbe]::GetWindowRect($form.Handle, [ref]$before)
  $arguments = New-Object object[] 3
  $arguments[0] = $form.Handle
  $arguments[1] = $first.PSObject.BaseObject
  $arguments[2] = $first.Bounds
  $result = $method.Invoke($null, $arguments)
  [System.Windows.Forms.Application]::DoEvents()
  $after = New-Object WindowProbe+Rect
  [void][WindowProbe]::GetWindowRect($form.Handle, [ref]$after)
  $current = [System.Windows.Forms.Screen]::FromHandle($form.Handle)
  Write-Output "before=$($before.Left),$($before.Top),$($before.Right),$($before.Bottom) result=$result after=$($after.Left),$($after.Top),$($after.Right),$($after.Bottom) target=$($first.DeviceName) actual=$($current.DeviceName)"
  if ($current.DeviceName -ne $first.DeviceName) { exit 1 }
} finally { $form.Close(); $form.Dispose() }
