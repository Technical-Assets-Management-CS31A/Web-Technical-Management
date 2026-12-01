import type { AxiosResponse } from "axios";

// Helpers for endpoints that answer with a file (reports, checklists, images) instead of JSON.

/** The file name the server put in Content-Disposition, or the fallback. */
export const fileNameFrom = (response: AxiosResponse, fallback: string) => {
  const header = String(response.headers?.["content-disposition"] ?? "");
  const star = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (star) return decodeURIComponent(star[1]);
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1] : fallback;
};

/** Saves a blob through a temporary link. */
export const saveBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * With responseType "blob", an error body (problem details JSON) also arrives as a Blob, so
 * getErrorMessage would find no detail. Parse it back into JSON before rethrowing.
 */
export const rethrowBlobError = async (err: unknown): Promise<never> => {
  const res = (err as { response?: { data?: unknown } }).response;
  if (res?.data instanceof Blob) {
    try {
      res.data = JSON.parse(await res.data.text());
    } catch {
      // Not JSON: keep the blob, the caller falls back to its own message.
    }
  }
  throw err;
};

/** Reads a File as base64 without the data: prefix (the manual-loan photo field wants bare base64). */
export const fileToBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
