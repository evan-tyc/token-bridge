export interface DownloadTextFileOptions {
  content: string;
  filename: string;
  mimeType?: string;
}

/**
 * 以純前端 Blob + 暫時性 `<a download>` 觸發文字檔下載，成功回傳 `true`。
 */
export function downloadTextFile(options: DownloadTextFileOptions): boolean {
  const filename = options.filename.trim();
  if (
    !filename ||
    typeof document === 'undefined' ||
    !document.body ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }

  let objectUrl: string;
  try {
    const blob = new Blob([options.content], {
      type: options.mimeType ?? 'text/plain;charset=utf-8',
    });
    objectUrl = URL.createObjectURL(blob);
  } catch {
    return false;
  }

  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';

  document.body.appendChild(anchor);
  try {
    anchor.click();
  } catch {
    if (typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
    return false;
  } finally {
    if (anchor.parentNode === document.body) {
      document.body.removeChild(anchor);
    }
  }

  setTimeout(() => {
    if (typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }, 0);

  return true;
}
