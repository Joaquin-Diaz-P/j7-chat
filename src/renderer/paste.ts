export interface ClipboardLike {
  types?: Iterable<string>;
  items?: Iterable<{ kind?: string; type?: string }>;
}

/** Intercept paste only when the clipboard carries files or images; plain text uses native paste. */
export function clipboardHasAttachment(data: ClipboardLike | null | undefined): boolean {
  if (!data) return false;
  for (const type of data.types ?? []) {
    if (type === "Files" || type.startsWith("image/")) return true;
  }
  for (const item of data.items ?? []) {
    if (item.kind === "file" || item.type?.startsWith("image/")) return true;
  }
  return false;
}
