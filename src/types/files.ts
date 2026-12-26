export type FileCategory = "video" | "audio" | "image" | "document" | "other";
export type CategoryFilter = FileCategory | "all";
export type FileSort = "name" | "type" | "modified" | "size" | "safety";
export type DeleteMethod = "trash" | "permanent";

export type FileEntry = {
  path: string;
  displayPath?: string;
  name: string;
  extension: string;
  sizeBytes: number;
  modifiedAt: number | null;
  category: FileCategory;
  protected: boolean;
};

export type ScanSummary = {
  root: string;
  skippedPaths: number;
  warnings: string[];
};

export type ScanBatch = {
  files: FileEntry[];
  scannedFiles: number;
};

export type ScanNotice = Pick<ScanSummary, "root" | "skippedPaths" | "warnings">;

export type StorageVolume = {
  mountPoint: string;
  name: string;
  fileSystem: string;
  totalBytes: number;
  availableBytes: number;
  removable: boolean;
};

export type DeleteResult = {
  deleted: string[];
  failed: { path: string; error: string }[];
};

export const FILE_CATEGORIES: {
  id: CategoryFilter;
  label: string;
  glyph: string;
}[] = [
  { id: "all", label: "All files", glyph: "◫" },
  { id: "video", label: "Video", glyph: "▷" },
  { id: "audio", label: "Audio", glyph: "♫" },
  { id: "image", label: "Images", glyph: "▧" },
  { id: "document", label: "Documents", glyph: "▤" },
  { id: "other", label: "Other", glyph: "◇" },
];

export const CATEGORY_LABELS: Record<FileCategory, string> = {
  video: "Video",
  audio: "Audio",
  image: "Image",
  document: "Document",
  other: "Other",
};
