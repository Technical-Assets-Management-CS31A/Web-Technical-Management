import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TagScanDto } from "../@types/types";
import { cancelTagScanApi, getTagScanApi, startTagScanApi } from "../api/asset_api";
import { getErrorMessage } from "../components/form/FormKit";
import { errorCode, errorStatus } from "../lib/cardErrors";
import { getToken } from "../utils/token";

// "Scan tag" on the asset form (backend docs/ASSET-TAG-SCAN.md): POST /assets/tag-scan puts every idle
// counter kiosk into tag scan mode, and the next tag tapped there comes back as tagUid. Nothing is saved.
// Only one request (tag scan or Add card) waits at a time, server-wide.

const POLL_MS = 1500;
const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const cancelQuietly = (id: string) => {
  cancelTagScanApi(id).catch(() => undefined);
};

// Tab closed or reloaded: axios may not finish, so send the cancel with keepalive.
const cancelOnUnload = (id: string) => {
  const token = getToken();
  fetch(`${BASE_URL}/assets/tag-scan/${id}/cancel`, {
    method: "POST",
    keepalive: true,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  }).catch(() => undefined);
};

const startErrorMessage = (error: unknown) =>
  errorCode(error) === "ASSET_NOT_FOUND"
    ? "This asset no longer exists, so its tag cannot be scanned."
    : errorStatus(error) === 403
      ? "Only admins and tech staff can scan tags at the kiosk."
      : getErrorMessage(error, "Could not reach the kiosk.");

type Options = {
  /** The asset being edited; its own current tag is then accepted. Omit for a new asset. */
  assetId?: string;
  /** A tag was read at the kiosk. */
  onRead: (tagUid: string) => void;
  /** The request ended without a read (expired, replaced, or failed). */
  onEnd: (message: string) => void;
};

export function useKioskTagScan({ assetId, onRead, onEnd }: Options) {
  const queryClient = useQueryClient();
  const [scanId, setScanId] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const handlers = useRef({ onRead, onEnd });
  handlers.current = { onRead, onEnd };
  // Bumped by every start and cancel, so a start that resolves late is cancelled instead of used.
  const attempt = useRef(0);
  const mounted = useRef(true);

  const { data: scan, error } = useQuery<TagScanDto>({
    queryKey: ["tag-scan", scanId],
    queryFn: () => getTagScanApi(scanId),
    enabled: !!scanId,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchInterval: (query) =>
      query.state.error || (query.state.data && query.state.data.status !== "WAITING") ? false : POLL_MS,
  });

  const status = scanId ? scan?.status : undefined;
  const waitingId = useRef("");
  waitingId.current = scanId && status === "WAITING" && !error ? scanId : "";

  const cancel = useCallback(() => {
    attempt.current++;
    setIsStarting(false);
    if (waitingId.current) cancelQuietly(waitingId.current);
    waitingId.current = "";
    setScanId("");
  }, []);

  const start = useCallback(
    (label?: string) => {
      const mine = ++attempt.current;
      setScanId("");
      setIsStarting(true);
      // A new request cancels any waiting one server-side, so the old id needs no cancel of its own.
      startTagScanApi({ assetId, label: label?.trim() || undefined }).then(
        (s) => {
          if (!mounted.current || mine !== attempt.current) {
            if (s.status === "WAITING") cancelQuietly(s.id);
            return;
          }
          setIsStarting(false);
          queryClient.setQueryData(["tag-scan", s.id], s);
          setScanId(s.id);
        },
        (err) => {
          if (!mounted.current || mine !== attempt.current) return;
          setIsStarting(false);
          handlers.current.onEnd(startErrorMessage(err));
        },
      );
    },
    [assetId, queryClient],
  );

  // The request left WAITING: hand back the tag, or say why it ended.
  useEffect(() => {
    if (!scanId || !status || status === "WAITING") return;
    setScanId("");
    if (status === "COMPLETED" && scan?.tagUid) handlers.current.onRead(scan.tagUid);
    else if (status === "EXPIRED") handlers.current.onEnd("No tag was tapped on the kiosk in time. Press Scan on kiosk to try again.");
    else handlers.current.onEnd("The kiosk scan was cancelled or replaced by another scan or Add card.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanId, status]);

  useEffect(() => {
    if (!scanId || !error) return;
    setScanId("");
    handlers.current.onEnd(
      errorCode(error) === "TAG_SCAN_NOT_FOUND" || errorStatus(error) === 404
        ? "The kiosk scan request is gone. Press Scan on kiosk to try again."
        : getErrorMessage(error, "Lost contact with the server."),
    );
  }, [scanId, error]);

  // Closing the form or leaving the page puts the kiosk back to normal.
  useEffect(() => {
    mounted.current = true;
    const onPageHide = () => {
      if (waitingId.current) cancelOnUnload(waitingId.current);
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      mounted.current = false;
      window.removeEventListener("pagehide", onPageHide);
      if (waitingId.current) cancelQuietly(waitingId.current);
    };
  }, []);

  return {
    start,
    cancel,
    isStarting,
    isWaiting: !!waitingId.current,
    expiresAt: waitingId.current ? scan?.expiresAt : undefined,
    /** Why the last tap was refused, while the request keeps waiting for another tag. */
    tapError: waitingId.current ? scan?.lastError?.detail : undefined,
  };
}
