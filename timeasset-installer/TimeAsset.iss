; Build with Inno Setup 6.7 and its bundled Thai language pack.
#ifndef AppVersion
  #error Supply AppVersion using package-windows.py
#endif
#define Product "X-Stage TimeAsset"
#define Binary "X-Stage-TimeAsset.exe"
#ifndef PayloadDir
  #define PayloadDir "dist"
#endif
#ifndef OutDir
  #define OutDir "dist"
#endif

[Setup]
; Same installation identity and per-user location as the public v0.3.86 Wizard.
#ifdef SmokeTest
AppId=X-Stage-TimeAsset-Local-Smoke-Test
#else
AppId={{C9D72CFB-8159-4C9F-B3DF-986DAF730A86}
#endif
AppName={#Product}
AppVersion={#AppVersion}
AppVerName={#Product} {#AppVersion}
AppPublisher=X-Stage
AppPublisherURL=https://webbase-x.github.io/xstage/
AppUpdatesURL=https://github.com/webbase-x/xstage/releases/tag/timeasset-stable
VersionInfoCompany=X-Stage
VersionInfoVersion={#AppVersion}.0
VersionInfoProductVersion={#AppVersion}.0
VersionInfoTextVersion={#AppVersion}
VersionInfoProductTextVersion={#AppVersion}
VersionInfoDescription=X-Stage TimeAsset Setup
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
MinVersion=10.0
DefaultDirName={localappdata}\X-Stage\TimeAsset\App
DefaultGroupName={#Product}
DisableProgramGroupPage=yes
DisableDirPage=no
DisableWelcomePage=no
DisableReadyPage=no
DisableFinishedPage=no
UsePreviousAppDir=yes
UsePreviousTasks=yes
SetupIconFile={#PayloadDir}\Resources\timeasset.ico
UninstallDisplayName={#Product}
UninstallDisplayIcon={app}\{#Binary}
WizardStyle=modern
WizardSmallImageFile={#PayloadDir}\Resources\icons\brand-64.png
WizardSizePercent=115,110
OutputDir={#OutDir}
OutputBaseFilename=X-Stage-TimeAsset-v{#AppVersion}-Setup
Compression=none
CloseApplications=yes
RestartApplications=no
#ifdef SmokeTest
  Uninstallable=no
  CreateUninstallRegKey=no
  UsePreviousSetupType=no
#endif

[Languages]
Name: "thai"; MessagesFile: "compiler:Languages\Thai.isl"

[Messages]
WelcomeLabel1=ยินดีต้อนรับสู่การติดตั้ง%n[name]
WelcomeLabel2=ตัวช่วยนี้จะติดตั้ง [name/ver] สำหรับบัญชี Windows ของคุณ%n%nคุณเลือกโฟลเดอร์และสร้างทางลัดได้ในขั้นตอนถัดไป หากมีข้อมูลอยู่แล้ว โปรแกรมจะใช้ฐานข้อมูลเดิม%n%nกรุณาปิด TimeAsset ก่อนเริ่มติดตั้ง
SelectDirDesc=เลือกโฟลเดอร์สำหรับเก็บโปรแกรม
FinishedHeadingLabel=ติดตั้ง [name] เรียบร้อยแล้ว
FinishedLabel=ติดตั้ง SDK ของ HIP และ ZKTeco ในโฟลเดอร์ Resources\SDK แล้ว คุณจัดการสิทธิ์ HIP ได้ในเมนูตั้งค่า%n%nโปรแกรมจะตรวจสอบอัปเดตก่อนเข้าสู่ระบบ การติดตั้งใหม่จะเริ่มด้วยรายการเครื่องว่าง
FinishedLabelNoIcons=เมื่อตรวจพบรุ่นใหม่ โปรแกรมจะติดตั้งอัปเดตก่อนเข้าสู่ระบบ

[Tasks]
Name: "desktopicon"; Description: "สร้างทางลัดบนเดสก์ท็อป"; GroupDescription: "ทางลัด"

[Files]
Source: "{#PayloadDir}\{#Binary}"; DestDir: "{app}"; Flags: replacesameversion
Source: "{#PayloadDir}\Resources\*"; DestDir: "{app}\Resources"; Flags: recursesubdirs createallsubdirs comparetimestamp

#ifndef SmokeTest
[Icons]
Name: "{userprograms}\{#Product}"; Filename: "{app}\{#Binary}"; WorkingDir: "{app}"
Name: "{userdesktop}\{#Product}"; Filename: "{app}\{#Binary}"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#Binary}"; Description: "เปิด {#Product} และตรวจสอบอัปเดต"; WorkingDir: "{app}"; Flags: nowait postinstall skipifsilent
#endif

[Code]
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Folder, Probe: String;
begin
  Result := '';
  Folder := ExpandConstant('{app}');
  if not ForceDirectories(Folder) then begin
    Result := 'สร้างโฟลเดอร์ไม่ได้ กรุณาเลือกโฟลเดอร์ที่บัญชีนี้เขียนได้';
    Exit;
  end;
  Probe := AddBackslash(Folder) + '.TimeAsset-' + GetDateTimeString('yyyymmddhhnnsszzz', '-', ':') + '.tmp';
  if FileExists(Probe) or (not SaveStringToFile(Probe, 'TimeAsset', False)) or (not DeleteFile(Probe)) then
    Result := 'ต้องเลือกโฟลเดอร์ที่บัญชีนี้เขียนและลบไฟล์ได้ เพื่อให้โปรแกรมอัปเดตอัตโนมัติได้';
end;
