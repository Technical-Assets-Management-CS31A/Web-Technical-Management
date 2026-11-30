import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, Printer, QrCode, Search } from "lucide-react";
import type { AssetDto } from "../@types/types";
import { QR_SHEET_MAX_ASSETS, qrSheetApi } from "../api/asset_api";
import { useAllAssets, useGetCategories } from "../hooks/assetHooks";
import { formatEnum } from "../lib/utils";
import { showToast } from "./AppToast";
import { FormAlert, FormDialog, SelectInput, TextInput, getErrorMessage } from "./form/FormKit";

// Bulk QR labels: pick assets (or select all shown), then print or download one PDF sheet
// from POST /assets/qr-sheet (at most 200 labels per sheet).

const sheetFileName = () => `qr-labels-${new Date().toISOString().slice(0, 10)}.pdf`;

const downloadPdf = (blob: Blob) => {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: sheetFileName() });
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

// Prints the PDF through a hidden iframe so no popup is blocked; falls back to a download.
const printPdf = (blob: Blob) => {
  const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  const cleanup = () => {
    frame.remove();
    URL.revokeObjectURL(url);
  };
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      // The print dialog blocks in most browsers; keep the frame a while for those where it does not.
      setTimeout(cleanup, 60_000);
    } catch {
      cleanup();
      downloadPdf(blob);
    }
  };
  frame.src = url;
  document.body.appendChild(frame);
};

type Action = "print" | "download";

type PrintQrLabelsDialogProps = {
  onClose: () => void;
};

const matches = (asset: AssetDto, q: string) =>
  !q ||
  [asset.assetCode, asset.name, asset.serialNo, asset.rfidTagUid, asset.category?.name]
    .some((v) => v?.toLowerCase().includes(q));

export default function PrintQrLabelsDialog({ onClose }: PrintQrLabelsDialogProps) {
  const { data: assets = [], isPending, error } = useQuery(useAllAssets(false));
  const { data: categories = [] } = useQuery(useGetCategories());

  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState<Action | null>(null);
  const [printError, setPrintError] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const sorted = useMemo(() => [...assets].sort((a, b) => a.assetCode.localeCompare(b.assetCode, undefined, { numeric: true })), [assets]);
  const q = search.trim().toLowerCase();
  const shown = sorted.filter((a) => (!categoryId || a.category?.id === categoryId) && matches(a, q));

  const shownSelected = shown.filter((a) => selected.has(a.id)).length;
  const allShownSelected = shown.length > 0 && shownSelected === shown.length;
  const someShownSelected = shownSelected > 0 && !allShownSelected;

  const selectAllRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someShownSelected;
  }, [someShownSelected]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Selects or clears only the rows that match the search and category; other selections stay.
  const toggleAllShown = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (allShownSelected) shown.forEach((a) => next.delete(a.id));
      else shown.forEach((a) => next.add(a.id));
      return next;
    });

  const isPrinting = busy !== null;
  const count = selected.size;
  const tooMany = count > QR_SHEET_MAX_ASSETS;

  const run = async (action: Action) => {
    if (count === 0 || tooMany || isPrinting) return;
    setPrintError("");
    setBusy(action);
    try {
      const pdf = await qrSheetApi(sorted.filter((a) => selected.has(a.id)).map((a) => a.id));
      if (!mounted.current) return;
      if (action === "print") printPdf(pdf);
      else downloadPdf(pdf);
    } catch (err) {
      const message = getErrorMessage(err, "Could not make the QR label sheet.");
      if (mounted.current) setPrintError(message);
      showToast.error("QR Labels", message);
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const print = (e: React.FormEvent) => {
    e.preventDefault();
    void run("print");
  };

  return (
    <FormDialog
      title="Print QR labels"
      subtitle="Choose the assets to print labels for"
      icon={QrCode}
      size="xl"
      onClose={onClose}
      onSubmit={print}
      preventClose={isPrinting}
      submitIcon={Printer}
      submitLabel={
        busy === "print"
          ? "Preparing…"
          : count > 0
            ? `Print ${count} label${count !== 1 ? "s" : ""}`
            : "Print labels"
      }
      submitDisabled={count === 0 || tooMany || isPrinting}
      footerNote={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button
            type="button"
            onClick={() => void run("download")}
            disabled={count === 0 || tooMany || isPrinting}
            className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:text-blue-700 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            {busy === "download" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Download PDF
          </button>
          {count > 0 && (
            <span>
              {count} selected ·{" "}
              <button type="button" onClick={() => setSelected(new Set())} disabled={isPrinting} className="font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50">
                Clear
              </button>
            </span>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <TextInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, name, serial or tag…"
            className="pl-9"
            aria-label="Search assets"
          />
        </div>
        <SelectInput value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Category" className="sm:w-56">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </SelectInput>
      </div>

      {error ? (
        <FormAlert tone="error">{getErrorMessage(error, "Could not load the assets.")}</FormAlert>
      ) : isPending ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-label="Loading assets" />
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <label className="flex cursor-pointer items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700">
            <input
              ref={selectAllRef}
              type="checkbox"
              checked={allShownSelected}
              onChange={toggleAllShown}
              disabled={shown.length === 0 || isPrinting}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            {q || categoryId ? `Select all ${shown.length} shown` : `Select all ${shown.length} assets`}
            {shownSelected > 0 && <span className="ml-auto text-xs font-normal text-slate-500">{shownSelected} of {shown.length} selected</span>}
          </label>

          {shown.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">No assets match.</p>
          ) : (
            <ul className="scrollbar-thin max-h-[45vh] divide-y divide-slate-100 overflow-y-auto">
              {shown.map((a) => (
                <li key={a.id}>
                  <label className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-slate-50 ${selected.has(a.id) ? "bg-blue-50/50" : ""}`}>
                    <input
                      type="checkbox"
                      checked={selected.has(a.id)}
                      onChange={() => toggle(a.id)}
                      disabled={isPrinting}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="w-24 shrink-0 font-mono text-xs text-slate-600">{a.assetCode}</span>
                    <span className="min-w-0 flex-1 truncate text-slate-900">{a.name}</span>
                    <span className="hidden w-32 shrink-0 truncate text-xs text-slate-500 sm:block">{a.category?.name}</span>
                    <span className="hidden w-24 shrink-0 text-right text-xs text-slate-500 sm:block">{formatEnum(a.status)}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tooMany && (
        <FormAlert tone="error">
          One sheet holds at most {QR_SHEET_MAX_ASSETS} labels. Unselect {count - QR_SHEET_MAX_ASSETS} or print in batches.
        </FormAlert>
      )}
      {printError && <FormAlert tone="error">{printError}</FormAlert>}
    </FormDialog>
  );
}
