package io.filemanager.storageexplorer

import android.app.Activity
import android.content.ContentResolver
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import android.provider.Settings
import android.webkit.MimeTypeMap
import androidx.activity.result.ActivityResult
import androidx.core.content.FileProvider
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Channel
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.io.File

@InvokeArg
class ScanArguments {
  lateinit var root: String
  lateinit var onBatch: Channel
}

@InvokeArg
class ProtectionArguments {
  lateinit var path: String
  var protected: Boolean = false
}

@InvokeArg
class DeleteArguments {
  lateinit var paths: Array<String>
  lateinit var method: String
}

@InvokeArg
class OpenArguments {
  lateinit var path: String
  var reveal: Boolean = false
}

@TauriPlugin
class MobileStoragePlugin(private val activity: Activity) : Plugin(activity) {
  private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private val preferences by lazy {
    activity.getSharedPreferences("mobile-storage", Activity.MODE_PRIVATE)
  }

  @Command
  fun pickDirectory(invoke: Invoke) {
    try {
      val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
        .addFlags(
          Intent.FLAG_GRANT_READ_URI_PERMISSION or
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION or
            Intent.FLAG_GRANT_PREFIX_URI_PERMISSION,
        )
      startActivityForResult(invoke, intent, "directoryPickerResult")
    } catch (error: Exception) {
      invoke.reject("Could not open the Android folder picker: ${error.message}", error)
    }
  }

  @ActivityCallback
  fun directoryPickerResult(invoke: Invoke, result: ActivityResult) {
    if (result.resultCode != Activity.RESULT_OK) {
      invoke.resolveObject(mapOf<String, Any?>("uri" to null))
      return
    }

    val uri = result.data?.data
    if (uri == null) {
      invoke.reject("The folder picker returned no folder.")
      return
    }

    try {
      val flags = result.data?.flags ?: 0
      activity.contentResolver.takePersistableUriPermission(
        uri,
        flags and (Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION),
      )
      preferences.edit().putString(SELECTED_ROOT, uri.toString()).apply()
      invoke.resolveObject(mapOf("uri" to uri.toString()))
    } catch (error: Exception) {
      invoke.reject("Could not retain access to the selected folder: ${error.message}", error)
    }
  }

  @Command
  fun getSelectedRoot(invoke: Invoke) {
    try {
      val root = if (hasAllFilesAccess()) {
        sharedStorageRoots().firstOrNull()?.path
      } else {
        selectedRoot()?.toString()
      }
      if (root == null) invoke.resolve() else invoke.resolveObject(root)
    } catch (error: Exception) {
      invoke.reject("Could not read the selected folder: ${error.message}", error)
    }
  }

  @Command
  fun checkAllFilesAccess(invoke: Invoke) {
    invoke.resolveObject(hasAllFilesAccess())
  }

  @Command
  fun requestAllFilesAccess(invoke: Invoke) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
      invoke.reject("All-files access requires Android 11 or later.")
      return
    }
    if (hasAllFilesAccess()) {
      invoke.resolveObject(true)
      return
    }

    try {
      val appSettings = Intent(
        Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
        Uri.parse("package:${activity.packageName}"),
      )
      startActivityForResult(invoke, appSettings, "allFilesAccessResult")
    } catch (error: Exception) {
      invoke.reject(
        "Could not open Android's all-files access settings: ${error.message}",
        error,
      )
    }
  }

  @ActivityCallback
  fun allFilesAccessResult(invoke: Invoke, result: ActivityResult) {
    invoke.resolveObject(hasAllFilesAccess())
  }

  @Command
  fun getSystemRoots(invoke: Invoke) {
    try {
      val roots = if (hasAllFilesAccess()) {
        sharedStorageRoots().map { it.path }
      } else {
        listOfNotNull(selectedRoot()?.toString())
      }
      if (roots.isEmpty()) {
        throw IllegalStateException(
          "Grant all-files access or choose a folder with Browse before scanning storage.",
        )
      }
      invoke.resolveObject(roots)
    } catch (error: Exception) {
      invoke.reject(error.message ?: "No accessible folder is selected.", error)
    }
  }

  @Command
  fun scanDirectory(invoke: Invoke) {
    val args = invoke.parseArgs(ScanArguments::class.java)
    ioScope.launch {
      try {
        val result = if (args.root.startsWith("content://")) {
          scanDocumentTree(args.root, args.onBatch)
        } else {
          scanSharedStorage(args.root, args.onBatch)
        }
        invoke.resolveObject(result)
      } catch (error: Exception) {
        invoke.reject("Could not scan the selected folder: ${error.message}", error)
      }
    }
  }

  @Command
  fun setProtected(invoke: Invoke) {
    try {
      val args = invoke.parseArgs(ProtectionArguments::class.java)
      val path = if (args.path.startsWith("content://")) {
        val uri = requireDocumentUri(requireSelectedTree(), args.path)
        if (isDirectory(uri)) {
          throw IllegalArgumentException("Only regular files can be protected.")
        }
        uri.toString()
      } else {
        val file = requireSharedStoragePath(args.path)
        if (!file.isFile) throw IllegalArgumentException("Only regular files can be protected.")
        file.path
      }
      val protectedPaths = protectedPaths()
      if (args.protected) protectedPaths.add(path) else protectedPaths.remove(path)
      preferences.edit().putStringSet(PROTECTED_PATHS, protectedPaths).apply()
      invoke.resolve()
    } catch (error: Exception) {
      invoke.reject("Could not update file protection: ${error.message}", error)
    }
  }

  @Command
  fun deleteFiles(invoke: Invoke) {
    ioScope.launch {
      try {
        val args = invoke.parseArgs(DeleteArguments::class.java)
        if (args.paths.isEmpty()) throw IllegalArgumentException("Select at least one file to delete.")
        if (args.method == "trash") {
          throw IllegalArgumentException(
            "Android document providers do not offer a shared Trash. Choose permanent deletion.",
          )
        }
        val protected = protectedPaths()
        val uniquePaths = args.paths.distinct()
        val allDocuments = uniquePaths.all { it.startsWith("content://") }
        val allFiles = uniquePaths.none { it.startsWith("content://") }
        if (!allDocuments && !allFiles) {
          throw IllegalArgumentException("A deletion request cannot mix document and filesystem paths.")
        }
        val deleted = mutableListOf<String>()
        val failed = mutableListOf<Map<String, String>>()
        if (allDocuments) {
          val root = requireSelectedTree()
          val uris = uniquePaths.map { path ->
            val uri = requireDocumentUri(root, path)
            if (isDirectory(uri)) {
              throw IllegalArgumentException("Only regular files can be deleted.")
            }
            uri
          }
          val protectedPath = uris.firstOrNull { protected.contains(it.toString()) }
          if (protectedPath != null) {
            throw IllegalArgumentException("Protected files cannot be deleted: $protectedPath")
          }
          for (uri in uris) {
            try {
              if (!DocumentsContract.deleteDocument(activity.contentResolver, uri)) {
                throw IllegalStateException("The document provider declined the deletion.")
              }
              deleted.add(uri.toString())
            } catch (error: Exception) {
              failed.add(mapOf("path" to uri.toString(), "error" to (error.message ?: "Deletion failed.")))
            }
          }
        } else {
          val files = uniquePaths.map { path ->
            val file = requireSharedStoragePath(path)
            if (!file.isFile) {
              throw IllegalArgumentException("Only regular files can be deleted: $path")
            }
            file
          }
          val protectedPath = files.firstOrNull { protected.contains(it.path) }
          if (protectedPath != null) {
            throw IllegalArgumentException("Protected files cannot be deleted: ${protectedPath.path}")
          }
          for (file in files) {
            if (file.delete()) {
              deleted.add(file.path)
            } else {
              failed.add(mapOf("path" to file.path, "error" to "The file could not be deleted."))
            }
          }
        }
        invoke.resolveObject(mapOf("deleted" to deleted, "failed" to failed))
      } catch (error: Exception) {
        invoke.reject("Deletion was not completed: ${error.message}", error)
      }
    }
  }

  @Command
  fun openItem(invoke: Invoke) {
    try {
      val args = invoke.parseArgs(OpenArguments::class.java)
      if (args.reveal) {
        throw IllegalArgumentException(
          "Android does not provide a standard action to reveal a document in its folder. Use Open file instead.",
        )
      }
      val uri = if (args.path.startsWith("content://")) {
        val document = requireDocumentUri(requireSelectedTree(), args.path)
        if (isDirectory(document)) throw IllegalArgumentException("The selected document is a folder.")
        document
      } else {
        val file = requireSharedStoragePath(args.path)
        if (!file.isFile) throw IllegalArgumentException("The selected document is a folder.")
        FileProvider.getUriForFile(
          activity,
          "${activity.packageName}.fileprovider",
          file,
        )
      }
      val mimeType = activity.contentResolver.getType(uri) ?: mimeTypeFor(uri)
      val viewIntent = Intent(Intent.ACTION_VIEW)
        .setDataAndType(uri, mimeType)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      activity.startActivity(Intent.createChooser(viewIntent, "Open file"))
      invoke.resolve()
    } catch (error: Exception) {
      invoke.reject("Could not open this file: ${error.message}", error)
    }
  }

  private fun selectedRoot(): Uri? {
    val saved = preferences.getString(SELECTED_ROOT, null) ?: return null
    val uri = Uri.parse(saved)
    val permission = activity.contentResolver.persistedUriPermissions
      .firstOrNull { it.uri == uri && it.isReadPermission }
    if (permission == null) {
      preferences.edit().remove(SELECTED_ROOT).apply()
      return null
    }
    return uri
  }

  private fun requireSelectedTree(): Uri {
    val root = selectedRoot()
      ?: throw IllegalStateException("Choose a folder with Browse before using storage features.")
    if (!DocumentsContract.isTreeUri(root)) {
      throw IllegalStateException("The saved folder permission is invalid. Choose the folder again.")
    }
    return root
  }

  private fun requireDocumentUri(root: Uri, path: String): Uri {
    val uri = Uri.parse(path)
    if (uri.scheme != ContentResolver.SCHEME_CONTENT ||
      uri.authority != root.authority ||
      !DocumentsContract.isTreeUri(uri) ||
      DocumentsContract.getTreeDocumentId(uri) != DocumentsContract.getTreeDocumentId(root)
    ) {
      throw SecurityException("The file is outside the selected folder or its access has expired.")
    }
    return uri
  }

  private fun protectedPaths(): MutableSet<String> =
    preferences.getStringSet(PROTECTED_PATHS, emptySet())?.toMutableSet() ?: mutableSetOf()

  private fun isDirectory(uri: Uri): Boolean =
    query(uri, arrayOf(DocumentsContract.Document.COLUMN_MIME_TYPE)) { cursor ->
      cursor.getString(0) == DocumentsContract.Document.MIME_TYPE_DIR
    } ?: throw IllegalStateException("The document provider could not inspect this item.")

  private fun hasAllFilesAccess(): Boolean =
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && Environment.isExternalStorageManager()

  private fun sharedStorageRoots(): List<File> {
    if (!hasAllFilesAccess()) {
      throw SecurityException("Grant Android all-files access before scanning shared storage.")
    }

    val paths = linkedSetOf<String>()
    paths.add(Environment.getExternalStorageDirectory().canonicalPath)
    activity.getExternalFilesDirs(null).filterNotNull().forEach { appDirectory ->
      val path = appDirectory.canonicalPath
      val marker = "${File.separator}Android${File.separator}data${File.separator}"
      val markerIndex = path.indexOf(marker, ignoreCase = true)
      if (markerIndex > 0) paths.add(path.substring(0, markerIndex))
    }
    return paths.map { File(it).canonicalFile }
      .filter { it.isDirectory && it.canRead() }
      .distinctBy { it.path }
  }

  private fun requireSharedStoragePath(path: String): File {
    val target = File(path)
    if (!target.isAbsolute) throw SecurityException("Storage paths must be absolute.")
    val canonical = target.canonicalFile
    val root = sharedStorageRoots().firstOrNull { isWithin(it, canonical) }
      ?: throw SecurityException("The path is outside user-accessible shared storage.")
    val relativePath = canonical.relativeTo(root).path
    val segments = relativePath.split(File.separatorChar)
    if (segments.size >= 2 &&
      segments[0].equals("Android", ignoreCase = true) &&
      (segments[1].equals("data", ignoreCase = true) ||
        segments[1].equals("obb", ignoreCase = true))
    ) {
      throw SecurityException("Android protects app-private data and OBB folders.")
    }
    return canonical
  }

  private fun isWithin(root: File, child: File): Boolean =
    child.path == root.path || child.path.startsWith(root.path + File.separator)

  private fun scanSharedStorage(rootText: String, onBatch: Channel): Map<String, Any> {
    val root = requireSharedStoragePath(rootText)
    if (!root.isDirectory) throw IllegalArgumentException("$rootText is not a folder.")

    val pending = ArrayDeque<File>()
    val visited = mutableSetOf<String>()
    val protected = protectedPaths()
    val warnings = mutableListOf<String>()
    val batch = mutableListOf<Map<String, Any?>>()
    var fileCount = 0
    var skipped = 0
    pending.addLast(root)

    while (pending.isNotEmpty()) {
      val directory = pending.removeLast()
      if (!visited.add(directory.path)) continue
      val children = directory.listFiles()
      if (children == null) {
        skipped += 1
        if (warnings.size < MAX_WARNINGS) {
          warnings.add("Could not list folder ${directory.path}.")
        }
        continue
      }

      for (child in children) {
        val file = try {
          requireSharedStoragePath(child.path)
        } catch (_: SecurityException) {
          skipped += 1
          continue
        } catch (error: Exception) {
          skipped += 1
          if (warnings.size < MAX_WARNINGS) {
            warnings.add("Could not resolve ${child.path}: ${error.message}")
          }
          continue
        }

        if (file.isDirectory) {
          pending.addLast(file)
          continue
        }
        if (!file.isFile) continue

        val name = file.name
        val extension = name.substringAfterLast('.', "").lowercase()
        batch.add(
          mapOf(
            "path" to file.path,
            "displayPath" to file.path,
            "name" to name,
            "extension" to extension,
            "sizeBytes" to file.length(),
            "modifiedAt" to file.lastModified().takeIf { it > 0 },
            "category" to category(extension),
            "protected" to protected.contains(file.path),
          ),
        )
        if (batch.size >= BATCH_SIZE) {
          fileCount += batch.size
          onBatch.sendObject(mapOf("files" to batch.toList(), "scannedFiles" to fileCount))
          batch.clear()
        }
      }
    }

    if (batch.isNotEmpty()) {
      fileCount += batch.size
      onBatch.sendObject(mapOf("files" to batch, "scannedFiles" to fileCount))
    }
    return mapOf(
      "root" to root.path,
      "skippedPaths" to skipped,
      "warnings" to warnings,
    )
  }

  private fun category(extension: String): String = when (extension) {
    "mp4", "m4v", "mov", "mkv", "avi", "webm", "mpg", "mpeg", "wmv", "flv", "3gp", "ts" -> "video"
    "mp3", "m4a", "aac", "wav", "flac", "ogg", "opus", "wma", "aiff", "mid", "midi" -> "audio"
    "jpg", "jpeg", "png", "gif", "webp", "bmp", "tif", "tiff", "heic", "heif", "svg", "avif", "ico" -> "image"
    "pdf", "doc", "docx", "odt", "rtf", "txt", "md", "csv", "xls", "xlsx", "ods", "ppt", "pptx", "odp", "epub" -> "document"
    else -> "other"
  }

  private fun scanDocumentTree(rootText: String, onBatch: Channel): Map<String, Any> {
    val root = requireDocumentUri(requireSelectedTree(), rootText)
    val resolver = activity.contentResolver
    val rootDocumentId = DocumentsContract.getTreeDocumentId(root)
    val pending = ArrayDeque<Pair<String, String>>()
    val visited = mutableSetOf<String>()
    val protected = protectedPaths()
    val warnings = mutableListOf<String>()
    val batch = mutableListOf<Map<String, Any?>>()
    var fileCount = 0
    var skipped = 0
    val rootName = displayName(root)
    pending.addLast(rootDocumentId to rootName)

    while (pending.isNotEmpty()) {
      val (parentId, parentDisplayPath) = pending.removeLast()
      if (!visited.add(parentId)) continue
      val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(root, parentId)
      try {
        resolver.query(
          childrenUri,
          arrayOf(
            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_MIME_TYPE,
            DocumentsContract.Document.COLUMN_SIZE,
            DocumentsContract.Document.COLUMN_LAST_MODIFIED,
          ),
          null,
          null,
          null,
        )?.use { cursor ->
          val idColumn = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
          val nameColumn = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
          val mimeColumn = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_MIME_TYPE)
          val sizeColumn = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE)
          val modifiedColumn = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_LAST_MODIFIED)
          while (cursor.moveToNext()) {
            val id = cursor.getString(idColumn) ?: continue
            val name = cursor.getString(nameColumn) ?: id
            val mime = cursor.getString(mimeColumn)
            val displayPath = "$parentDisplayPath/$name"
            if (mime == DocumentsContract.Document.MIME_TYPE_DIR) {
              pending.addLast(id to displayPath)
              continue
            }
            val fileUri = DocumentsContract.buildDocumentUriUsingTree(root, id)
            val extension = name.substringAfterLast('.', "").lowercase()
            batch.add(
              mapOf(
                "path" to fileUri.toString(),
                "displayPath" to displayPath,
                "name" to name,
                "extension" to extension,
                "sizeBytes" to if (sizeColumn < 0 || cursor.isNull(sizeColumn)) {
                  0L
                } else {
                  cursor.getLong(sizeColumn).coerceAtLeast(0)
                },
                "modifiedAt" to if (modifiedColumn < 0 || cursor.isNull(modifiedColumn)) {
                  null
                } else {
                  cursor.getLong(modifiedColumn).takeIf { it > 0 }
                },
                "category" to category(extension),
                "protected" to protected.contains(fileUri.toString()),
              ),
            )
            if (batch.size >= BATCH_SIZE) {
              fileCount += batch.size
              onBatch.sendObject(mapOf("files" to batch.toList(), "scannedFiles" to fileCount))
              batch.clear()
            }
          }
        } ?: throw IllegalStateException("The document provider could not list this folder.")
      } catch (error: Exception) {
        skipped += 1
        if (warnings.size < MAX_WARNINGS) {
          warnings.add("Could not read folder $parentId: ${error.message}")
        }
        if (parentId == rootDocumentId) throw error
      }
    }

    if (batch.isNotEmpty()) {
      fileCount += batch.size
      onBatch.sendObject(mapOf("files" to batch, "scannedFiles" to fileCount))
    }
    return mapOf(
      "root" to displayName(root),
      "skippedPaths" to skipped,
      "warnings" to warnings,
    )
  }

  private fun displayName(root: Uri): String {
    val documentUri = DocumentsContract.buildDocumentUriUsingTree(
      root,
      DocumentsContract.getTreeDocumentId(root),
    )
    return query(documentUri, arrayOf(OpenableColumns.DISPLAY_NAME)) { cursor ->
      cursor.getString(0)
    } ?: root.toString()
  }

  private fun <T> query(uri: Uri, projection: Array<String>, read: (android.database.Cursor) -> T): T? =
    activity.contentResolver.query(uri, projection, null, null, null)?.use { cursor ->
      if (cursor.moveToFirst()) read(cursor) else null
    }

  private fun mimeTypeFor(uri: Uri): String {
    val name = query(uri, arrayOf(OpenableColumns.DISPLAY_NAME)) { cursor ->
      cursor.getString(0)
    } ?: return "*/*"
    val extension = name.substringAfterLast('.', "")
    return MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension) ?: "*/*"
  }

  companion object {
    private const val SELECTED_ROOT = "selected-root"
    private const val PROTECTED_PATHS = "protected-paths"
    private const val BATCH_SIZE = 256
    private const val MAX_WARNINGS = 12
  }
}
