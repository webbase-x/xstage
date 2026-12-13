#ifndef AppVersion
  #error AppVersion is required
#endif
#ifndef PayloadDir
  #error PayloadDir is required
#endif
#ifndef OutDir
  #error OutDir is required
#endif
[Setup]
AppId={{C9D72CFB-8159-4C9F-B3DF-986DAF730A86}
AppName=X-Stage TimeAsset
AppVersion={#AppVersion}
AppPublisher=X-Stage
AppPublisherURL=https://webbase-x.github.io/xstage/
DefaultDirName={localappdata}\X-Stage\TimeAsset\App
DefaultGroupName=X-Stage TimeAsset
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
MinVersion=10.0
OutputDir={#OutDir}
OutputBaseFilename=X-Stage-TimeAsset-v{#AppVersion}-Setup
SetupIconFile={#PayloadDir}\timeasset.ico
UninstallDisplayIcon={app}\X-Stage-TimeAsset.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
RestartApplications=no
Uninstallable=yes
VersionInfoVersion={#AppVersion}
[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional shortcuts:"
[Files]
Source: "{#PayloadDir}\X-Stage-TimeAsset.exe"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{autoprograms}\X-Stage TimeAsset"; Filename: "{app}\X-Stage-TimeAsset.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\X-Stage TimeAsset"; Filename: "{app}\X-Stage-TimeAsset.exe"; WorkingDir: "{app}"; Tasks: desktopicon
[Run]
Filename: "{app}\X-Stage-TimeAsset.exe"; Description: "Launch X-Stage TimeAsset"; Flags: nowait postinstall skipifsilent
