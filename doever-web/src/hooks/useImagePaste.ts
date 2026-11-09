import { useEffect } from "react";

export function useImagePaste(onFiles: (files: File[]) => void) {
  useEffect(() => {
    function paste(event: ClipboardEvent) {
      if (event.defaultPrevented) return;
      const files = Array.from(event.clipboardData?.files ?? []).filter(
        (file) => file.type.startsWith("image/"),
      );
      if (files.length) {
        event.preventDefault();
        onFiles(files);
      }
    }
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [onFiles]);
}
