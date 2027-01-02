import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";
import type { AppSelector } from "./companion-specs.js";
import type { PsResult } from "./ps.js";
export type AppControl = { selector: AppSelector; keys?: string; chords?: string[]; menu?: string[][]; choices?: { names: string[]; options: string[] }[]; last?: boolean };
/** Separate worker bounds slow accessibility providers and verifies the foreground app before input. */
export const APP_CONTROL_SCRIPT = String.raw`
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$data=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadLine())) | ConvertFrom-Json
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class ToolkitAppWindow {
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
 [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
 [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h,int n);
 [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a,uint b,bool attach);
 [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
 public delegate bool EnumProc(IntPtr h,IntPtr l);
 [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc callback,IntPtr l);
 public static IntPtr Window(int pid){IntPtr result=IntPtr.Zero;EnumWindows(delegate(IntPtr h,IntPtr l){uint p;GetWindowThreadProcessId(h,out p);if(p==pid&&IsWindowVisible(h)){result=h;return false;}return true;},IntPtr.Zero);return result;}
 public static int ForegroundPid(){uint p;GetWindowThreadProcessId(GetForegroundWindow(),out p);return (int)p;}
 [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
 [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
 [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h,out RECT r);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h,System.Text.StringBuilder s,int n);
 [DllImport("user32.dll")] public static extern void mouse_event(uint f,uint x,uint y,uint d,UIntPtr e);
 public struct POINT{public int X;public int Y;}
 public struct RECT{public int L;public int T;public int R;public int B;}
 public static bool Inside(IntPtr h,int x,int y){RECT r;return GetWindowRect(h,out r)&&x>=r.L&&x<=r.R&&y>=r.T&&y<=r.B;}
 public static void Click(int x,int y){POINT o;GetCursorPos(out o);SetCursorPos(x,y);mouse_event(2,0,0,0,UIntPtr.Zero);mouse_event(4,0,0,0,UIntPtr.Zero);System.Threading.Thread.Sleep(40);SetCursorPos(o.X,o.Y);}
 public static void Focus(IntPtr h){uint pid;uint thread=GetWindowThreadProcessId(GetForegroundWindow(),out pid),me=GetCurrentThreadId();bool attached=thread!=0&&thread!=me&&AttachThreadInput(me,thread,true);try{SetForegroundWindow(h);}finally{if(attached)AttachThreadInput(me,thread,false);}}
 public static string Title(IntPtr h){var s=new System.Text.StringBuilder(512);return GetWindowText(h,s,s.Capacity)>0?s.ToString():"";}
 public static string ProcessTitle(int pid){string title="";EnumWindows(delegate(IntPtr h,IntPtr l){uint p;GetWindowThreadProcessId(h,out p);if(p==pid&&IsWindowVisible(h)){string t=Title(h);if(!string.IsNullOrEmpty(t)){title=t;return false;}}return true;},IntPtr.Zero);return title;}
}
'@
$null=[ToolkitAppWindow]::SetProcessDPIAware()
function Test-Name($names,$value){ if(-not $names){return $false}; foreach($n in @($names)){ if($n -and ([string]$n -ieq [string]$value)){return $true} }; return $false }
function Test-Title($titles,$title){ if(-not $titles -or -not $title){return $false}; foreach($t in @($titles)){ if($t -and $title.ToLower().Contains(([string]$t).ToLower())){return $true} }; return $false }
function Matches-App($p){
 if(-not $p){return $false}
 $name=[string]$p.ProcessName
 $primary=Test-Name $data.selector.names $name
 $fallback=Test-Name $data.selector.fallbackNames $name
 if(-not $primary -and -not $fallback){return $false}
 $path=''; try{$path=[string]$p.Path}catch{}
 $title=''; try{$title=[string]$p.MainWindowTitle}catch{}
 if(-not $title){ try{$title=[ToolkitAppWindow]::ProcessTitle([int]$p.Id)}catch{} }
 $pathOk=$data.selector.path -and $path -and ($path -match $data.selector.path)
 $titleOk=Test-Title $data.selector.titles $title
 if($primary){
  if(-not $data.selector.titles -and -not $data.selector.fallbackNames){ if($data.selector.path -and (-not $path -or -not $pathOk)){return $false} }
  return $true
 }
 return [bool]($pathOk -or $titleOk)
}
try{
 $front=[ToolkitAppWindow]::ForegroundPid()
 $candidates=@(Get-Process | Where-Object {Matches-App $_} | Sort-Object @{Expression={if($_.Id -eq $front){0}else{1}}})
 $chosen=$null;$window=[IntPtr]::Zero
 foreach($candidate in $candidates){$window=[ToolkitAppWindow]::Window($candidate.Id);if($window -ne [IntPtr]::Zero){$chosen=$candidate;break}}
 if(-not $chosen){throw 'Open the app first. No matching app window was found.'}
 if([ToolkitAppWindow]::IsIconic($window)){$null=[ToolkitAppWindow]::ShowWindow($window,9)}
 [ToolkitAppWindow]::Focus($window);Start-Sleep -Milliseconds 120
 function Confirm-Target{if([ToolkitAppWindow]::ForegroundPid() -ne $chosen.Id -or -not (Matches-App (Get-Process -Id $chosen.Id -ErrorAction Stop))){throw 'The app lost focus. No further control was sent.'}}
 Confirm-Target
 if($data.keys){$shell=New-Object -ComObject WScript.Shell;$chords=if($data.chords){@($data.chords)}else{@($data.keys)};foreach($chord in $chords){Confirm-Target;$shell.SendKeys([string]$chord);Start-Sleep -Milliseconds 30}}
 if($data.menu){
  Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
  $previous=$null
  foreach($names in @($data.menu)){
   Confirm-Target
   $root=[System.Windows.Automation.AutomationElement]::FromHandle([ToolkitAppWindow]::GetForegroundWindow())
   $conditions=@($names | ForEach-Object {[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::NameProperty,[string]$_)})
   $condition=if($conditions.Count -eq 1){$conditions[0]}else{[System.Windows.Automation.OrCondition]::new([System.Windows.Automation.Condition[]]$conditions)}
   $hits=@($root.FindAll([System.Windows.Automation.TreeScope]::Descendants,$condition) | Where-Object {$_.Current.IsEnabled -and -not $_.Current.IsOffscreen -and $_.Current.ProcessId -eq $chosen.Id})
   $usable=@($hits | Where-Object {$pattern=$null;$_.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$pattern) -or $_.TryGetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern,[ref]$pattern) -or $_.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern,[ref]$pattern)})
   $snapshot=@($root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition) | ForEach-Object {($_.GetRuntimeId()) -join '.'})
   if($usable.Count -ge 1 -and -not ($usable.Count -gt 1 -and -not $data.last)){
    Confirm-Target;$element=if($data.last){$usable[$usable.Count-1]}else{$usable[0]};$pattern=$null
    if($element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$pattern)){$pattern.Invoke()}
    elseif($element.TryGetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern,[ref]$pattern)){$pattern.Expand()}
    elseif($element.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern,[ref]$pattern)){$pattern.Select()}
   }else{
    # Some apps (WinUI tool menus such as Fidelity Trader+) draw menu entries as plain text with no pressable element.
    # Click the label itself, preferring labels that appeared after the previous step and the first listed name.
    $labels=@($hits | Where-Object {-not $_.Current.BoundingRectangle.IsEmpty})
    if($previous -and $labels.Count -gt 1){$fresh=@($labels | Where-Object {$previous -notcontains (($_.GetRuntimeId()) -join '.')});if($fresh.Count -ge 1){$labels=$fresh}}
    if($labels.Count -gt 1){foreach($wanted in @($names)){$same=@($labels | Where-Object {$_.Current.Name -eq [string]$wanted});if($same.Count -ge 1){$labels=$same;break}}}
    if($labels.Count -lt 1 -or ($labels.Count -gt 1 -and -not $data.last)){throw 'This control is not available in the app right now. Set its keyboard shortcut in the key settings.'}
    $label=if($data.last){$labels[$labels.Count-1]}else{$labels[0]}
    $box=$label.Current.BoundingRectangle;$x=[int]($box.X+$box.Width/2);$y=[int]($box.Y+$box.Height/2)
    if(-not [ToolkitAppWindow]::Inside($window,$x,$y)){throw 'This control is not visible in the app window right now.'}
    Confirm-Target;[ToolkitAppWindow]::Click($x,$y)
   }
   $previous=$snapshot
   Start-Sleep -Milliseconds 500
  }
 }
 foreach($choice in @($data.choices)){
  if(-not $choice){continue}
  Confirm-Target
  $root=[System.Windows.Automation.AutomationElement]::FromHandle([ToolkitAppWindow]::GetForegroundWindow())
  $combos=@($root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::ComboBox)) | Where-Object {$_.Current.IsEnabled -and -not $_.Current.IsOffscreen -and $_.Current.ProcessId -eq $chosen.Id -and ($choice.names -contains $_.Current.Name -or ($_.Current.LabeledBy -and $choice.names -contains $_.Current.LabeledBy.Current.Name))})
  if($combos.Count -ne 1){throw 'The order template selector is not uniquely available. Open the bracket in the app or configure a bracket-opening hotkey.'}
  $expand=$null
  if(-not $combos[0].TryGetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern,[ref]$expand)){throw 'The app does not expose this template selector'}
  Confirm-Target;$expand.Expand();Start-Sleep -Milliseconds 120
  $options=@($root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition) | Where-Object {$choice.options -contains $_.Current.Name -and $_.Current.IsEnabled -and -not $_.Current.IsOffscreen -and $_.Current.ProcessId -eq $chosen.Id})
  $selectable=@($options | Where-Object {$p=$null;$_.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern,[ref]$p)})
  if($selectable.Count -ne 1){throw 'The requested bracket template is not uniquely available'}
  $selection=$null;$null=$selectable[0].TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern,[ref]$selection)
  Confirm-Target;$selection.Select()
 }
 @{status='ok';message='Control sent'} | ConvertTo-Json -Compress
}catch{@{status='miss';message=$_.Exception.Message} | ConvertTo-Json -Compress}
`;
export function controlApp(data: AppControl): Promise<PsResult> {
	if (process.env.WINTOOLKIT_DRYRUN === "1" || process.platform !== "win32") {
		if (process.env.WINTOOLKIT_DRYRUN_LOG) appendFileSync(process.env.WINTOOLKIT_DRYRUN_LOG, JSON.stringify({ command: "app-control", data }) + "\n");
		return Promise.resolve({ status: "ok", message: "Control simulated" });
	}
	return new Promise((resolve) => {
		const bootstrap = "$s=[Console]::In.ReadLine(); & ([ScriptBlock]::Create([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($s))))";
		const worker = spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", Buffer.from(bootstrap, "utf16le").toString("base64")], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
		let output = "", done = false;
		const finish = (result: PsResult) => { if (done) return; done = true; clearTimeout(timer); resolve(result); };
		const timer = setTimeout(() => { worker.kill(); finish({ status: "err", message: "The app did not respond. No further control was sent." }); }, 15000);
		worker.stdin.on("error", () => {});
		worker.stdout.on("data", (part: Buffer) => { if (output.length < 65536) output += part.toString("utf8"); });
		worker.on("error", () => finish({ status: "err", message: "Windows app controls are unavailable" }));
		worker.on("exit", () => { try { const parsed = JSON.parse(output.trim()); finish(parsed.status === "ok" || parsed.status === "miss" ? parsed : { status: "err", message: "The app control failed" }); } catch { finish({ status: "err", message: "The app control failed" }); } });
		worker.stdin.end(Buffer.from(APP_CONTROL_SCRIPT, "utf8").toString("base64") + "\n" + Buffer.from(JSON.stringify(data), "utf8").toString("base64") + "\n");
	});
}
