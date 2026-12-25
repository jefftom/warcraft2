; The Windows installer. godot/tools/installer.mjs builds it and passes on VERSION, VERSION4, KILOBYTES, LIST and OUT.
; It installs for one person, so that Windows doesn't ask for an administrator.

Unicode true
ManifestDPIAware true
ManifestSupportedOS Win10
RequestExecutionLevel user
!ifdef QUICK ; for trying things out
  SetCompress off
!else
  SetCompressor /SOLID /FINAL lzma
  SetCompressorDictSize 64
!endif

!include MUI2.nsh
!include LogicLib.nsh
!include FileFunc.nsh
!include WinVer.nsh
!include x64.nsh
!include "${LIST}" ; what INSTALL_FILES and REMOVE_FILES stand for

!define NAME "Kingdoms of Plastic Toy Box"
!define EXE "ToyBox.exe"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\KingdomsOfPlasticToyBox"

Name "${NAME}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\${NAME}"
InstallDirRegKey HKCU "${KEY}" "InstallLocation"
BrandingText "${NAME} ${VERSION}"
AllowSkipFiles off
ShowInstDetails nevershow
ShowUninstDetails nevershow

VIProductVersion "${VERSION4}"
VIAddVersionKey ProductName "${NAME}"
VIAddVersionKey ProductVersion "${VERSION}"
VIAddVersionKey FileDescription "${NAME}, setup"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey LegalCopyright "${NAME}"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "head.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP "side.bmp"

!define MUI_WELCOMEPAGE_TITLE "Welcome to ${NAME}"
!define MUI_WELCOMEPAGE_TEXT "This puts the game on your computer, with an entry in the Start menu.$\r$\n$\r$\nIf an older version is installed, this one takes its place. Your saved games and settings stay."
!insertmacro MUI_PAGE_WELCOME

!define MUI_PAGE_CUSTOMFUNCTION_LEAVE FolderChosen
!insertmacro MUI_PAGE_DIRECTORY

!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "Ready to play"
!define MUI_FINISHPAGE_TEXT "${NAME} is in the Start menu.$\r$\n$\r$\nTo remove it later, go to Settings, Apps, Installed apps."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Play now"
; The page has room for a second box, meant for a file to read.
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Put an icon on the desktop"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION DesktopIcon
!insertmacro MUI_PAGE_FINISH

!define MUI_UNCONFIRMPAGE_TEXT_TOP "This removes ${NAME} from your computer. Your saved games and settings stay, in case you come back: they are in the folder kingdoms-of-plastic-trial in %APPDATA%."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

Var Update ; whether the uninstaller only makes room for another version

; A program that runs can't be written to.
!macro NotWhileItRuns UN
  Function ${UN}NotWhileItRuns
    again:
    ${If} ${FileExists} "$INSTDIR\${EXE}"
      ClearErrors
      FileOpen $0 "$INSTDIR\${EXE}" a
      ${If} ${Errors}
        MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "${NAME} is still running. Close it, then choose Retry." /SD IDCANCEL IDRETRY again
        SetErrorLevel 2
        Quit
      ${EndIf}
      FileClose $0
    ${EndIf}
  FunctionEnd
!macroend
!insertmacro NotWhileItRuns ""
!insertmacro NotWhileItRuns "un."

Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONSTOP "${NAME} needs Windows 10 or 11 with 64 bits." /SD IDOK
    SetErrorLevel 3
    Quit
  ${EndIf}
FunctionEnd

Function FolderChosen
  CreateDirectory "$INSTDIR"
  ClearErrors
  FileOpen $0 "$INSTDIR\can-write.tmp" w
  ${If} ${Errors}
    MessageBox MB_OK|MB_ICONEXCLAMATION "Windows allows nothing to be written into this folder. Please choose another."
    Abort
  ${EndIf}
  FileClose $0
  Delete "$INSTDIR\can-write.tmp"
  RMDir "$INSTDIR" ; does nothing if there is something in it
FunctionEnd

; Makes a shortcut in the folder $R0 and notes under the name $R1 which one it is, for the uninstaller.
; Whoever works on the game already has one of this name, which starts something else: it stays as it is.
Function Shortcut
  ReadRegStr $R2 HKCU "${KEY}" $R1
  ${If} $R2 == ""
    StrCpy $R2 "$R0\${NAME}.lnk"
    ${If} ${FileExists} $R2
      StrCpy $R2 "$R0\${NAME} (installed).lnk"
    ${EndIf}
  ${EndIf}
  SetOutPath "$INSTDIR"
  CreateShortcut $R2 "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  WriteRegStr HKCU "${KEY}" $R1 $R2
FunctionEnd

Function DesktopIcon
  StrCpy $R0 $DESKTOP
  StrCpy $R1 "DesktopIcon"
  Call Shortcut
FunctionEnd

Section
  Call NotWhileItRuns

  ReadRegStr $1 HKCU "${KEY}" "InstallLocation"
  ${If} $1 != ""
  ${AndIf} ${FileExists} "$1\Uninstall.exe"
    DetailPrint "Removing the older version"
    ClearErrors
    ExecWait '"$1\Uninstall.exe" /S /UPDATE _?=$1' $2
    ${If} ${Errors}
    ${OrIf} $2 <> 0
      MessageBox MB_OK|MB_ICONSTOP "The older version could not be removed. Close the game, then start this again." /SD IDOK
      SetErrorLevel 2
      Quit
    ${EndIf}
    Delete "$1\Uninstall.exe"
    RMDir "$1"
  ${EndIf}

  !insertmacro INSTALL_FILES
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  WriteRegStr HKCU "${KEY}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${KEY}" "Publisher" "${NAME}"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" ${KILOBYTES}
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1

  StrCpy $R0 $SMPROGRAMS
  StrCpy $R1 "StartMenuIcon"
  Call Shortcut
  ; An icon on the desktop that is still there from the older version follows to where the game is now.
  ReadRegStr $R2 HKCU "${KEY}" "DesktopIcon"
  ${If} $R2 != ""
  ${AndIf} ${FileExists} $R2
    Call DesktopIcon
  ${EndIf}
SectionEnd

Function un.onInit
  StrCpy $Update 0
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/UPDATE" $1
  ${IfNot} ${Errors}
    StrCpy $Update 1
  ${EndIf}
FunctionEnd

; Only what was installed goes: whatever else somebody keeps in this folder stays.
Section Uninstall
  Call un.NotWhileItRuns
  !insertmacro REMOVE_FILES
  ${If} $Update = 0
    Delete "$INSTDIR\Uninstall.exe"
    RMDir "$INSTDIR"
    ReadRegStr $0 HKCU "${KEY}" "StartMenuIcon"
    ${If} $0 != ""
      Delete $0
    ${EndIf}
    ReadRegStr $0 HKCU "${KEY}" "DesktopIcon"
    ${If} $0 != ""
      Delete $0
    ${EndIf}
    DeleteRegKey HKCU "${KEY}"
  ${EndIf}
SectionEnd
