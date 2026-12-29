import React, { useState } from "react";
import { Camera, Plus, Star, Trash2, ImagePlus } from "lucide-react";
import { compressImageToDataUrl } from "../utils/imageUpload";

interface Props {
  photos: string[];
  avatarUrl?: string;
  maxPhotos?: number;
  readOnly?: boolean;
  onChange?: (nextPhotos: string[], nextAvatar?: string) => Promise<void> | void;
}

export const ProfilePhotoGallery: React.FC<Props> = ({
  photos,
  avatarUrl,
  maxPhotos = 6,
  readOnly = false,
  onChange,
}) => {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || !fileList.length || !onChange) return;
    setUploadError("");
    setUploading(true);
    try {
      const remaining = Math.max(0, maxPhotos - photos.length);
      const picked = Array.from(fileList).slice(0, remaining);
      if (picked.length === 0) {
        setUploadError(`Maximum ${maxPhotos} profile photos allowed.`);
        return;
      }
      const compressed: string[] = [];
      for (const file of picked) {
        const dataUrl = await compressImageToDataUrl(file, 480, 0.78);
        compressed.push(dataUrl);
      }
      const nextPhotos = [...photos, ...compressed].slice(0, maxPhotos);
      const nextAvatar = avatarUrl || nextPhotos[0];
      await onChange(nextPhotos, nextAvatar);
    } catch (err: any) {
      setUploadError(err.message || "Failed to process selected photos.");
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = async (index: number) => {
    if (!onChange) return;
    const removed = photos[index];
    const nextPhotos = photos.filter((_, idx) => idx !== index);
    const nextAvatar = avatarUrl === removed ? nextPhotos[0] || "" : avatarUrl;
    await onChange(nextPhotos, nextAvatar);
  };

  const setAsMain = async (url: string) => {
    if (!onChange) return;
    await onChange(photos, url);
  };

  if (readOnly && photos.length === 0) return null;

  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-[#111017] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Camera className="h-4 w-4 text-[#EC4899]" />
          {readOnly ? "Member Photos" : `Profile Photos (${photos.length}/${maxPhotos})`}
        </div>
        {!readOnly && photos.length < maxPhotos && (
          <label className="nc-btn-secondary inline-flex min-h-[34px] cursor-pointer px-3 py-1.5 text-[11px] font-semibold text-[#C084FC]">
            <ImagePlus className="h-3.5 w-3.5" />
            {uploading ? "Uploading..." : "Add Photos"}
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploading}
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>

      {!readOnly && (
        <p className="text-[11px] text-[#A6A3AF]">
          Add 1–{maxPhotos} lifestyle or hangout photos to complete your profile (+25%). Your live selfie remains private for verification unless you set a profile photo.
        </p>
      )}

      {uploadError && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
          {uploadError}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
        {photos.map((url, idx) => {
          const isMain = avatarUrl === url;
          return (
            <div
              key={`${idx}-${url.slice(-16)}`}
              className={`group relative aspect-square overflow-hidden rounded-xl border ${
                isMain ? "border-[#A855F7] ring-1 ring-[#A855F7]/50" : "border-white/10"
              } bg-[#09090D]`}
            >
              <img
                src={url}
                alt={`Profile photo ${idx + 1}`}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              {isMain && (
                <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-[#A855F7]/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  <Star className="h-2.5 w-2.5 fill-white" /> Main
                </span>
              )}
              {!readOnly && (
                <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                  {!isMain ? (
                    <button
                      type="button"
                      onClick={() => setAsMain(url)}
                      className="rounded-md bg-black/80 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur hover:bg-[#A855F7]"
                    >
                      Set Main
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    aria-label={`Remove photo ${idx + 1}`}
                    onClick={() => removePhoto(idx)}
                    className="rounded-md bg-black/80 p-1 text-rose-300 backdrop-blur hover:bg-rose-600 hover:text-white"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {!readOnly && photos.length < maxPhotos && (
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/20 bg-[#0b0a10] p-2 text-center text-[11px] text-[#A6A3AF] transition hover:border-[#A855F7]/60 hover:text-white">
            <Plus className="h-5 w-5 text-[#C084FC]" />
            <span>{uploading ? "Wait..." : "Add Photo"}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploading}
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
};
