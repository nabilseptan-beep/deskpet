# مساعد ويندوز للكاركتر: بيعرف الشباك اللي بيلي شغال عليه، وبيحرّك الماوس والكيبورد.
# البرنامج (desktop.js) بيبعتله أمر JSON في كل سطر على stdin، وهو بيرد بسطر JSON على stdout.
# كل الإحداثيات بالبكسل الحقيقي للشاشة.
param([int]$AppPid)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class Desk {
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct UNION { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public UNION u; }

  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int index);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int max);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int v, int size);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern void mouse_event(uint flags, uint dx, uint dy, int data, UIntPtr extra);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] static extern uint SendInput(uint count, INPUT[] inputs, int size);

  static uint appPid;

  public static void Init(uint pid) {
    appPid = pid;
    SetProcessDPIAware();
  }

  // شباك برنامج عادي ظاهر، ومش من شبابيك الكاركتر
  public static bool Usable(IntPtr h) {
    if (h == IntPtr.Zero || !IsWindowVisible(h) || IsIconic(h)) return false;
    uint pid;
    GetWindowThreadProcessId(h, out pid);
    if (pid == appPid) return false;
    if ((GetWindowLong(h, -20) & 0x80) != 0) return false; // WS_EX_TOOLWINDOW
    if (GetWindowTextLength(h) == 0) return false;
    int cloaked;
    DwmGetWindowAttribute(h, 14, out cloaked, 4); // شبابيك مخفية بتاعة تطبيقات المتجر
    return cloaked == 0;
  }

  // الشباك اللي بيلي شغال عليه: اللي قدام لو مش بتاعنا، وإلا أول شباك عادي تحت شبابيكنا
  public static IntPtr Target() {
    IntPtr found = GetForegroundWindow();
    if (Usable(found)) return found;
    found = IntPtr.Zero;
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      if (!Usable(h)) return true;
      found = h;
      return false;
    }, IntPtr.Zero);
    return found;
  }

  public static int[] Bounds(IntPtr h) {
    RECT r;
    if (DwmGetWindowAttribute(h, 9, out r, 16) != 0) GetWindowRect(h, out r); // 9 = الحدود الظاهرة من غير الإطار الشفاف
    return new int[] { r.L, r.T, r.R - r.L, r.B - r.T };
  }

  public static string Title(IntPtr h) {
    StringBuilder s = new StringBuilder(256);
    GetWindowText(h, s, 256);
    return s.ToString();
  }

  public static void Focus(IntPtr h) {
    if (GetForegroundWindow() == h) return;
    SetForegroundWindow(h);
    Thread.Sleep(150);
    if (GetForegroundWindow() == h) return;
    // ويندوز ساعات بيرفض يبدّل الشباك: ضغطة Alt بتفك القفل
    keybd_event(0x12, 0, 0, UIntPtr.Zero);
    SetForegroundWindow(h);
    keybd_event(0x12, 0, 2, UIntPtr.Zero);
    Thread.Sleep(150);
  }

  public static void Click(int x, int y, bool right, bool twice) {
    SetCursorPos(x, y);
    Thread.Sleep(80);
    uint down = right ? 0x0008u : 0x0002u;
    uint up = right ? 0x0010u : 0x0004u;
    for (int i = 0; i < (twice ? 2 : 1); i++) {
      mouse_event(down, 0, 0, 0, UIntPtr.Zero);
      mouse_event(up, 0, 0, 0, UIntPtr.Zero);
      Thread.Sleep(80);
    }
  }

  // notches: موجب = لتحت
  public static void Scroll(int x, int y, int notches) {
    SetCursorPos(x, y);
    Thread.Sleep(80);
    mouse_event(0x0800, 0, 0, -120 * notches, UIntPtr.Zero);
  }

  // الأسهم و Home/End والميديا لازم معاها علامة "extended"
  static uint Ext(int vk) {
    return (vk >= 0x21 && vk <= 0x2E) || vk == 0x5B || (vk >= 0xAD && vk <= 0xB3) ? 1u : 0u;
  }

  // بيدوس الأزرار كلها مع بعض ويسيبها بالعكس (اختصار زي Ctrl+L)
  public static void Keys(int[] vks) {
    foreach (int vk in vks) keybd_event((byte)vk, 0, Ext(vk), UIntPtr.Zero);
    Thread.Sleep(40);
    for (int i = vks.Length - 1; i >= 0; i--) keybd_event((byte)vks[i], 0, Ext(vks[i]) | 2, UIntPtr.Zero);
  }

  // بيكتب الحروف كيونيكود مباشرة، فمش بتتأثر بلغة الكيبورد الحالية
  public static void Type(string text) {
    foreach (char c in text) {
      if (c == '\r') continue;
      if (c == '\n') { Keys(new int[] { 0x0D }); continue; }
      if (c == '\t') { Keys(new int[] { 0x09 }); continue; }
      INPUT[] io = new INPUT[2];
      io[0].type = 1; io[0].u.ki.scan = c; io[0].u.ki.flags = 4;
      io[1].type = 1; io[1].u.ki.scan = c; io[1].u.ki.flags = 6;
      SendInput(2, io, Marshal.SizeOf(typeof(INPUT)));
      Thread.Sleep(8);
    }
  }
}
'@

[Desk]::Init([uint32]$AppPid)

function Describe($h) {
  if ($h -eq [IntPtr]::Zero) { throw 'no window found' }
  $b = [Desk]::Bounds($h)
  @{ hwnd = $h.ToInt64(); x = $b[0]; y = $b[1]; w = $b[2]; h = $b[3]; title = [Desk]::Title($h) }
}

while ($null -ne ($line = [Console]::In.ReadLine())) {
  try {
    $c = $line | ConvertFrom-Json
    $r = $null
    switch ($c.op) {
      'target' { $r = Describe ([Desk]::Target()) }
      'focus' { $h = [Desk]::Target(); [Desk]::Focus($h); $r = Describe $h }
      'window' { $h = [IntPtr][int64]$c.hwnd; if ([Desk]::Usable($h)) { $r = Describe $h } }
      'open' { if ($c.args) { Start-Process $c.target -ArgumentList $c.args } else { Start-Process $c.target } }
      'click' { [Desk]::Click($c.x, $c.y, [bool]$c.right, [bool]$c.double) }
      'scroll' { [Desk]::Scroll($c.x, $c.y, $c.amount) }
      'keys' { [Desk]::Keys([int[]]$c.vks) }
      'type' { [Desk]::Type($c.text) }
      default { throw "unknown op: $($c.op)" }
    }
    $out = @{ ok = $true; r = $r }
  } catch {
    $out = @{ ok = $false; error = $_.Exception.Message }
  }
  [Console]::Out.WriteLine(($out | ConvertTo-Json -Compress))
}
