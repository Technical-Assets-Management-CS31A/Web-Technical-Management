import { useEffect, useState } from "react";

/**
 * An object URL for a blob, revoked when the blob changes or the component unmounts.
 * Images behind the API (loan photos, asset photos) need the Bearer token, which an <img src>
 * cannot send, so they are fetched as blobs and shown through this.
 */
export const useObjectUrl = (blob: Blob | null | undefined): string | null => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  return url;
};
