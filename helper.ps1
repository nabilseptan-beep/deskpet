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
  [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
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
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool attach);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
  [DllImport("user32.dll")] static extern void mouse_event(uint flags, uint dx, uint dy, int data, UIntPtr extra);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] static extern uint SendInput(uint count, INPUT[] inputs, int size);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int max);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int height, uint flags);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder name, ref uint size);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern int GetApplicationUserModelId(IntPtr process, ref uint length, StringBuilder id);

  static uint appPid;

  public static void Init(uint pid) {
    appPid = pid;
    SetProcessDPIAware();
  }

  // شباك برنامج عادي ظاهر، ومش من شبابيك الكاركتر
  public static bool Usable(IntPtr h) {
    return Listed(h) && !IsIconic(h);
  }

  // زي Usable بس المتصغّر في شريط المهام محسوب
  static bool Listed(IntPtr h) {
    if (h == IntPtr.Zero || !IsWindowVisible(h)) return false;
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

  // بيرجّع true لو الشباك بقى قدام فعلاً
  public static bool Focus(IntPtr h) {
    if (GetForegroundWindow() == h) return true;
    if (IsIconic(h)) ShowWindow(h, 9); // متصغّر: يرجع لحجمه الأول
    SetForegroundWindow(h);
    Thread.Sleep(150);
    if (GetForegroundWindow() == h) return true;
    // ويندوز ساعات بيرفض يبدّل الشباك: ضغطة Alt بتفك القفل
    keybd_event(0x12, 0, 0, UIntPtr.Zero);
    SetForegroundWindow(h);
    keybd_event(0x12, 0, 2, UIntPtr.Zero);
    Thread.Sleep(150);
    if (GetForegroundWindow() == h) return true;
    // ولو بيلي لسه شغال على شباك تاني ويندوز بيرفض برضه: نستلف طابور الإدخال بتاع الشباك اللي قدام ونبدّل من جواه
    uint pid;
    uint front = GetWindowThreadProcessId(GetForegroundWindow(), out pid);
    uint me = GetCurrentThreadId();
    AttachThreadInput(me, front, true);
    BringWindowToTop(h);
    SetForegroundWindow(h);
    AttachThreadInput(me, front, false);
    Thread.Sleep(150);
    return GetForegroundWindow() == h;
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

  // بيستنى دوسة بالزرار الشمال لحد ms وبيرجّع مكانها، أو فاضي لو مفيش. fresh = انسى أي دوسة قبل كده
  public static int[] WaitClick(int ms, bool fresh) {
    if (fresh) GetAsyncKeyState(1);
    for (int t = 0; t < ms; t += 20) {
      if ((GetAsyncKeyState(1) & 0x8001) != 0) {
        POINT p;
        GetCursorPos(out p);
        return new int[] { p.X, p.Y };
      }
      Thread.Sleep(20);
    }
    return new int[0];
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
  // ---- ترتيب الشبابيك ----
  // كل شبابيك البرامج (من فوق لتحت)، من غير سطح المكتب والحوارات التابعة لشباك تاني
  public static long[] Windows() {
    var found = new System.Collections.Generic.List<long>();
    EnumWindows((h, l) => {
      if (!Listed(h) || GetWindow(h, 4) != IntPtr.Zero) return true; // 4 = GW_OWNER
      var name = new StringBuilder(64);
      GetClassName(h, name, 64);
      if (name.ToString() != "Progman" && name.ToString() != "WorkerW") found.Add(h.ToInt64());
      return true;
    }, IntPtr.Zero);
    return found.ToArray();
  }

  // المكان والمقاس الخام (بالإطار الشفاف، زي ما SetWindowPos بياخدهم)، ومكبّر ولا لأ، ومتصغّر ولا لأ
  public static int[] Raw(IntPtr h) {
    RECT r;
    GetWindowRect(h, out r);
    return new[] { r.L, r.T, r.R - r.L, r.B - r.T, IsZoomed(h) ? 1 : 0, IsIconic(h) ? 1 : 0 };
  }

  public static void Place(IntPtr h, int x, int y, int w, int height, bool max) {
    ShowWindow(h, 9); // SW_RESTORE: يرجع من التكبير أو التصغير
    SetWindowPos(h, IntPtr.Zero, x, y, w, height, 0x0014); // SWP_NOZORDER | SWP_NOACTIVATE
    if (max) ShowWindow(h, 3); // SW_MAXIMIZE على الشاشة اللي اتحط فيها
  }

  // مسار برنامج الشباك، ورقم تطبيق المتجر لو هو منهم (ده بيتفتح برقمه مش بمساره)
  public static string[] App(IntPtr h) {
    uint pid;
    GetWindowThreadProcessId(h, out pid);
    IntPtr p = OpenProcess(0x1000, false, pid); // PROCESS_QUERY_LIMITED_INFORMATION
    if (p == IntPtr.Zero) return new[] { "", "", pid.ToString() };
    var path = new StringBuilder(1024);
    uint size = 1024;
    QueryFullProcessImageName(p, 0, path, ref size);
    var id = new StringBuilder(256);
    uint length = 256;
    int failed = GetApplicationUserModelId(p, ref length, id);
    CloseHandle(p);
    return new[] { path.ToString(), failed == 0 ? id.ToString() : "", pid.ToString() };
  }
}
'@

[Desk]::Init([uint32]$AppPid)

function Describe($h) {
  if ($h -eq [IntPtr]::Zero) { throw 'no window found' }
  $b = [Desk]::Bounds($h)
  @{ hwnd = $h.ToInt64(); x = $b[0]; y = $b[1]; w = $b[2]; h = $b[3]; title = [Desk]::Title($h) }
}

# عنوان الصفحة الظاهرة في شباك متصفح (من خانة العنوان)، أو فاضي
function Url($h) {
  try {
    $root = [System.Windows.Automation.AutomationElement]::FromHandle($h)
    $isEdit = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit)
    $edit = $root.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $isEdit)
    $v = $edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value
    if ($v -and $v -notmatch '\s') { if ($v -match '^[a-z][a-z0-9+.-]*:') { return $v } else { return "https://$v" } }
  } catch {}
  ''
}

# شبابيك البرامج المفتوحة. full = معاها اللي بيتفتح بيه كل برنامج (ملف، فولدر، صفحة المتصفح)، وده أبطأ
# أقرب شباك لقدام لبرنامج مفتوح: بمسار الـexe كامل أو باسمه ("chrome"). مفيش = Zero
function AppWindow($app) {
  try { $name = [IO.Path]::GetFileNameWithoutExtension($app) } catch { return [IntPtr]::Zero }
  foreach ($id in [Desk]::Windows()) {
    $exe = [Desk]::App([IntPtr]$id)[0]
    if ($exe -and ($exe -eq $app -or [IO.Path]::GetFileNameWithoutExtension($exe) -eq $name)) { return [IntPtr]$id }
  }
  return [IntPtr]::Zero
}

function Windows($full) {
  $lines = @{}
  $folders = @{}
  if ($full) {
    Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
    Get-CimInstance Win32_Process -Property ProcessId, CommandLine | ForEach-Object { $lines["$($_.ProcessId)"] = $_.CommandLine }
    foreach ($f in (New-Object -ComObject Shell.Application).Windows()) { try { $folders["$($f.HWND)"] = $f.Document.Folder.Self.Path } catch {} }
  }
  @(foreach ($id in [Desk]::Windows()) {
    $h = [IntPtr]$id
    $app = [Desk]::App($h)
    $raw = [Desk]::Raw($h)
    $w = @{ hwnd = $id; exe = $app[0]; aumid = $app[1]; title = [Desk]::Title($h); x = $raw[0]; y = $raw[1]; w = $raw[2]; h = $raw[3]; max = [bool]$raw[4]; min = [bool]$raw[5] }
    if ($full) {
      # اللي بعد اسم البرنامج في سطر تشغيله
      $w.args = if ("$($lines[$app[2]])" -match '^\s*(?:"[^"]*"|\S+)\s+(.+)$') { $Matches[1].Trim() } else { '' }
      if ($folders["$id"]) { $w.args = '"' + $folders["$id"] + '"' }
      $w.url = if ($app[0] -match '\\(chrome|msedge|brave|firefox|opera|vivaldi)\.exe$') { Url $h } else { '' }
    }
    $w
  })
}

while ($null -ne ($line = [Console]::In.ReadLine())) {
  try {
    $c = $line | ConvertFrom-Json
    $r = $null
    switch ($c.op) {
      'target' { $r = Describe ([Desk]::Target()) }
      'focus' { $h = [Desk]::Target(); $null = [Desk]::Focus($h); $r = Describe $h }
      'front' { $h = AppWindow $c.app; if ($h -ne [IntPtr]::Zero -and [Desk]::Focus($h)) { $r = Describe $h } }
      'window' { $h = [IntPtr][int64]$c.hwnd; if ([Desk]::Usable($h)) { $r = Describe $h } }
      'open' { if ($c.args) { Start-Process $c.target -ArgumentList $c.args } else { Start-Process $c.target } }
      'windows' { $r = @(Windows ([bool]$c.full)) }
      'place' { [Desk]::Place([IntPtr][int64]$c.hwnd, $c.x, $c.y, $c.w, $c.h, [bool]$c.max) }
      'launch' { if ($c.aumid) { Start-Process explorer.exe "shell:AppsFolder\$($c.aumid)" } elseif ($c.args) { Start-Process $c.exe -ArgumentList $c.args } else { Start-Process $c.exe } }
      'click' { [Desk]::Click($c.x, $c.y, [bool]$c.right, [bool]$c.double) }
      'scroll' { [Desk]::Scroll($c.x, $c.y, $c.amount) }
      'waitclick' { $at = [Desk]::WaitClick($c.ms, [bool]$c.fresh); if ($at.Length) { $r = @{ x = $at[0]; y = $at[1] } } }
      'keys' { [Desk]::Keys([int[]]$c.vks) }
      'type' { [Desk]::Type($c.text) }
      default { throw "unknown op: $($c.op)" }
    }
    $out = @{ ok = $true; r = $r }
  } catch {
    $out = @{ ok = $false; error = $_.Exception.Message }
  }
  [Console]::Out.WriteLine(($out | ConvertTo-Json -Compress -Depth 4))
}
