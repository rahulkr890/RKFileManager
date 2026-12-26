!macro NSIS_HOOK_PREINSTALL
  MessageBox MB_YESNO|MB_ICONEXCLAMATION \
    "RK FileStorage Explorer is intended to be an open-source file-management project.$\r$\n$\r$\nIt can move selected files to your system Trash or permanently delete them. You are responsible for reviewing every selected file and path and keeping backups.$\r$\n$\r$\nThe software is provided 'as is', to the extent permitted by law, without warranties. The maintainers disclaim liability for data loss arising from use of the app, except where applicable law does not allow that exclusion.$\r$\n$\r$\nSelect Yes to accept and continue installing, or No to cancel." \
    IDYES terms_accepted
  Abort
  terms_accepted:
  CreateDirectory "$APPDATA\io.filemanager.storageexplorer"
  ClearErrors
  FileOpen $0 "$APPDATA\io.filemanager.storageexplorer\terms-accepted-version" w
  IfErrors terms_marker_write_failed
  FileWrite $0 "1"
  FileClose $0
  terms_marker_write_failed:
!macroend
