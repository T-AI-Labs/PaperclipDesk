; Up to 1.6.2 the app was called PaperclipDesk. Its installation goes without its uninstaller, which would also remove the
; data Paperclip Studio goes on using.
!macro NSIS_HOOK_PREINSTALL
  Push $R0
  Push $R1
  SetShellVarContext current
  ReadRegStr $R0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PaperclipDesk" "InstallLocation"
  ${If} $R0 != ""
    StrCpy $R1 $R0 1
    ${If} $R1 == '"'
      StrCpy $R0 $R0 -1 1
    ${EndIf}
    nsExec::Exec `powershell -NoProfile -NonInteractive -Command "Get-CimInstance Win32_Process | Where-Object { $$_.ExecutablePath -like '$R0\*' -or $$_.ExecutablePath -like '$LOCALAPPDATA\Paperclip\*' } | ForEach-Object { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue }"`
    Pop $0
    Delete "$R0\paperclipdesk.exe"
    Delete "$R0\uninstall.exe"
    Delete "$R0\THIRD_PARTY_LICENSES.txt"
    RMDir "$R0"
    Delete "$SMPROGRAMS\PaperclipDesk.lnk"
    Delete "$DESKTOP\PaperclipDesk.lnk"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PaperclipDesk"
    DeleteRegKey HKCU "Software\paperclipdesk\PaperclipDesk"
    DeleteRegKey /ifempty HKCU "Software\paperclipdesk"
  ${EndIf}
  Pop $R1
  Pop $R0
!macroend

; Uninstalling removes everything the app keeps: settings, connections, logs, the local server's instances with their
; backups, browser profiles and the downloaded server. An update runs the uninstaller too, with /UPDATE; it keeps all of it.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    SetShellVarContext current
    ; A server killed with the app keeps its database open, and its files could not be removed.
    nsExec::Exec `powershell -NoProfile -NonInteractive -Command "Get-CimInstance Win32_Process | Where-Object { $$_.ExecutablePath -like '$LOCALAPPDATA\Paperclip\*' } | ForEach-Object { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue }"`
    Pop $0
    ; RmDir stops at MAX_PATH, and the server's node_modules go deeper; rd with \\?\ does not.
    nsExec::Exec `cmd /c rd /s /q "\\?\$APPDATA\Paperclip"`
    Pop $0
    nsExec::Exec `cmd /c rd /s /q "\\?\$LOCALAPPDATA\Paperclip"`
    Pop $0
    RmDir /r "$APPDATA\${BUNDLEID}"
    RmDir /r "$LOCALAPPDATA\${BUNDLEID}"
  ${EndIf}
!macroend
