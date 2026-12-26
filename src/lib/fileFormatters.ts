import type { FileCategory } from "../types/files";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unitIndex]}`;
}

export function formatDate(timestamp: number | null): string {
  if (timestamp === null) return "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(timestamp));
}

export function fileGlyph(category: FileCategory): string {
  switch (category) {
    case "video":
      return "▷";
    case "audio":
      return "♫";
    case "image":
      return "▧";
    case "document":
      return "▤";
    default:
      return "◇";
  }
}
