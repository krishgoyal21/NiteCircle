import React, { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, RefreshCw, ShieldAlert, Upload } from "lucide-react";
import { compressImageToDataUrl } from "../utils/imageUpload";
import {
  FaceCheckResult,
  verifyHumanFaceCanvas,
  verifyHumanFaceFromDataUrl,
} from "../utils/faceVerification";

interface FaceVerificationCaptureProps {
  title?: string;
  subtitle?: string;
  allowUploadFallback?: boolean;
  value: string;
  onVerified: (dataUrl: string, result: FaceCheckResult) => void;
  onClear?: () => void;
}

export const FaceVerificationCapture: React.FC<FaceVerificationCaptureProps> = ({
  title = "Live Face Verification (Required)",
  subtitle = "Only verified real human faces can proceed. Random or multi-person frames are rejected.",
  allowUploadFallback = false,
  value,
  onVerified,
  onClear,
}) => {
  const [cameraOpen, setCameraOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [checkResult, setCheckResult] = useState<FaceCheckResult | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    setCameraError("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        allowUploadFallback
          ? "Live camera is unavailable in this browser. Upload a clear selfie photo below."
          : "Camera access is required in your browser to verify your face before signup."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        allowUploadFallback
          ? "Camera permission denied. Upload a clear selfie photo instead."
          : "Camera permission was denied. Allow camera access so we can verify your live face before signup."
      );
    }
  };

  const captureAndVerify = async () => {
    const video = videoRef.current;
    if (!video) return;
    setChecking(true);
    setCameraError("");
    try {
      const w = Math.min(480, video.videoWidth || 480);
      const h = Math.round(w * ((video.videoHeight || 360) / Math.max(1, video.videoWidth || 480)));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable.");
      ctx.drawImage(video, 0, 0, w, h);

      const res = await verifyHumanFaceCanvas(canvas, true);
      setCheckResult(res);
      if (!res.verified) {
        setCameraError(res.reason);
        return;
      }

      const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
      onVerified(dataUrl, res);
      stopCamera();
    } catch (err: any) {
      setCameraError(err.message || "Face verification check failed. Try again in clear light.");
    } finally {
      setChecking(false);
    }
  };

  const handleUploadFallback = async (file: File | undefined) => {
    if (!file) return;
    setChecking(true);
    setCameraError("");
    try {
      const compressed = await compressImageToDataUrl(file, 480, 0.84);
      const res = await verifyHumanFaceFromDataUrl(compressed, false);
      setCheckResult(res);
      if (!res.verified) {
        setCameraError(res.reason);
        return;
      }
      onVerified(compressed, res);
      stopCamera();
    } catch (err: any) {
      setCameraError(err.message || "Could not verify uploaded photo.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-[#111017] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-white">{title}</div>
          <div className="text-[11px] text-[#A6A3AF]">{subtitle}</div>
        </div>
        {value && checkResult?.verified && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" /> Face Verified ({checkResult.confidence}%)
          </span>
        )}
      </div>

      {cameraError && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 p-2.5 text-[11px] text-rose-200">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{cameraError}</span>
        </div>
      )}

      {cameraOpen && (
        <div className="space-y-2.5">
          <div className="relative overflow-hidden rounded-xl border border-[#A855F7]/40 bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              className="mx-auto max-h-64 w-full -scale-x-100 object-cover"
            />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-44 w-36 rounded-full border-2 border-dashed border-[#C084FC]/70" />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={checking}
              onClick={captureAndVerify}
              className="nc-btn-primary flex-1 text-xs"
            >
              <Camera className="h-4 w-4" />
              {checking ? "Detecting & Verifying Face..." : "Verify & Capture Face"}
            </button>
            <button type="button" onClick={stopCamera} className="nc-btn-secondary text-xs">
              Cancel
            </button>
          </div>
        </div>
      )}

      {!cameraOpen && value && (
        <div className="flex items-center gap-4">
          <img
            src={value}
            alt="Verified live face"
            className="h-20 w-20 rounded-xl border border-emerald-500/50 object-cover"
          />
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-emerald-300">
              {checkResult?.reason || "Human face verified and stored."}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (onClear) onClear();
                  startCamera();
                }}
                className="nc-btn-secondary py-1.5 text-[11px]"
              >
                <RefreshCw className="h-3 w-3" /> Retake Live Face
              </button>
              {allowUploadFallback && (
                <label className="nc-btn-secondary cursor-pointer py-1.5 text-[11px]">
                  <Upload className="h-3 w-3" /> Replace Photo
                  <input
                    type="file"
                    accept="image/*"
                    capture="user"
                    className="hidden"
                    onChange={(e) => handleUploadFallback(e.target.files?.[0])}
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      )}

      {!cameraOpen && !value && (
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={startCamera} className="nc-btn-secondary text-xs">
            <Camera className="h-4 w-4 text-[#C084FC]" /> Start Live Face Verification
          </button>
          {allowUploadFallback && (
            <label className="nc-btn-secondary cursor-pointer text-xs">
              <Upload className="h-4 w-4 text-[#C084FC]" /> Upload Face Photo
              <input
                type="file"
                accept="image/*"
                capture="user"
                className="hidden"
                onChange={(e) => handleUploadFallback(e.target.files?.[0])}
              />
            </label>
          )}
        </div>
      )}
    </div>
  );
};
