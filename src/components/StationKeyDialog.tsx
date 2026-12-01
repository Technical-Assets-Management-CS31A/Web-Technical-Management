import { useEffect } from "react";
import { Copy, KeyRound, X } from "lucide-react";
import { showToast } from "./AppToast";

/**
 * Shows a room station's secret key. The backend sends the plain key only once (on create and on
 * rotate-key) and stores just its hash, so this is the one chance to copy it onto the device.
 */
export default function StationKeyDialog({ stationCode, stationKey, onClose }: { stationCode: string; stationKey: string; onClose: () => void }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(stationKey);
      showToast.success("Copied", `Key for ${stationCode} copied.`);
    } catch {
      showToast.error("Not Copied", "Select the key and copy it by hand.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="station-key-title">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h2 id="station-key-title" className="text-base font-semibold text-slate-900">Station key</h2>
              <p className="font-mono text-xs text-slate-500">{stationCode}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 px-6 py-5">
          <p className="text-sm text-slate-600">
            Enter this key in the station's configuration. It is shown <span className="font-semibold">only now</span>; if it is lost, rotate the key again.
          </p>
          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
            <code className="min-w-0 flex-1 select-all break-all font-mono text-sm text-slate-900">{stationKey}</code>
            <button type="button" onClick={copy} aria-label="Copy key" className="shrink-0 rounded-md p-1.5 text-amber-800 hover:bg-amber-100">
              <Copy className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex justify-end border-t border-slate-200 bg-slate-50/60 px-6 py-3">
          <button type="button" onClick={onClose} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            I saved the key
          </button>
        </div>
      </div>
    </div>
  );
}
