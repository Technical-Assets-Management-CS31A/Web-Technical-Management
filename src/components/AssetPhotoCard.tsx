import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ImageOff, ImagePlus, Loader2, Trash2 } from "lucide-react";
import type { AssetDto } from "../@types/types";
import { useAssetImage, useDeleteAssetImage, useUploadAssetImage } from "../hooks/assetHooks";
import { useObjectUrl } from "../hooks/useObjectUrl";
import { ImageLightbox } from "./ArchiveDetailShell";
import PopUpModal from "./PopUpModal";
import { showToast } from "./AppToast";
import { getErrorMessage } from "./form/FormKit";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png"];

/** The asset's reference photo. Viewing is open to custodians; uploading and removing to ADMIN and TECH_STAFF. */
export default function AssetPhotoCard({ asset, canEdit }: { asset: AssetDto; canEdit: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [zoom, setZoom] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const { data: blob, isFetching, isError } = useQuery(useAssetImage(asset.id, asset.imageFileId));
  const src = useObjectUrl(blob);
  const upload = useUploadAssetImage();
  const remove = useDeleteAssetImage();
  const busy = upload.isPending || remove.isPending;

  const onPick = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) return showToast.error("Photo Not Uploaded", "Use a JPEG or PNG image.");
    if (file.size > MAX_BYTES) return showToast.error("Photo Not Uploaded", "The image is larger than 5 MB.");
    upload.mutate(
      { id: asset.id, file },
      {
        onSuccess: () => showToast.success("Photo Uploaded", asset.assetCode),
        onError: (err) => showToast.error("Photo Not Uploaded", getErrorMessage(err, "Failed to upload the photo.")),
      },
    );
  };

  const confirmDelete = () =>
    remove.mutate(asset.id, {
      onSuccess: () => showToast.success("Photo Removed", asset.assetCode),
      onError: (err) => showToast.error("Not Removed", getErrorMessage(err, "Failed to remove the photo.")),
      onSettled: () => setConfirmRemove(false),
    });

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-400">Photo</p>
        {canEdit && (
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 disabled:opacity-50"
            >
              {upload.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
              {asset.imageFileId ? "Replace" : "Upload"}
            </button>
            {asset.imageFileId && (
              <button
                type="button"
                onClick={() => setConfirmRemove(true)}
                disabled={busy}
                aria-label="Remove photo"
                className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
        <input
          ref={input}
          type="file"
          accept={ACCEPTED.join(",")}
          className="hidden"
          onChange={(e) => {
            onPick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {src ? (
        <button type="button" onClick={() => setZoom(true)} className="overflow-hidden rounded-xl border border-slate-100">
          <img src={src} alt={`Photo of ${asset.assetCode}`} className="aspect-[4/3] w-full object-cover" />
        </button>
      ) : (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
          {isFetching ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImageOff className="h-5 w-5" />}
          {isFetching ? "Loading photo…" : isError ? "Photo could not be loaded" : "No photo yet"}
        </div>
      )}

      {zoom && src && <ImageLightbox src={src} alt={`Photo of ${asset.assetCode}`} onClose={() => setZoom(false)} />}

      {confirmRemove && (
        <PopUpModal
          title="Remove Photo"
          label="remove"
          noun="photo"
          onHandleCancelAction={() => setConfirmRemove(false)}
          onHandleConfirmAction={confirmDelete}
          isLoading={remove.isPending}
        />
      )}
    </div>
  );
}
