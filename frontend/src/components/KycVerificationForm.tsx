import React, { useState } from "react";
import {
  ShieldCheck,
  Upload,
  CheckCircle2,
  FileText,
  AlertTriangle,
  Calendar,
  Mail,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { FaceVerificationCapture } from "./FaceVerificationCapture";

const DOC_OPTIONS = [
  { id: "AADHAAR_REF", label: "Aadhaar Card", hint: "Age & address ID" },
  { id: "PAN_REF", label: "PAN Card", hint: "DOB & tax identity" },
  { id: "DL_REF", label: "Driving Licence", hint: "Photo & DOB ID" },
  { id: "PASSPORT_REF", label: "Passport", hint: "International photo ID" },
] as const;

function calculateAge(dobStr: string): number | null {
  if (!dobStr) return null;
  const parsed = new Date(dobStr);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const m = today.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < parsed.getDate())) {
    age--;
  }
  return age;
}

interface KycVerificationFormProps {
  compact?: boolean;
  submitLabel?: string;
  onSuccess?: (res: any) => void;
}

export const KycVerificationForm: React.FC<KycVerificationFormProps> = ({
  compact = false,
  submitLabel = "Submit Docs & Face Verification",
  onSuccess,
}) => {
  const { user, refreshUser } = useAuth();

  const [docType, setDocType] = useState<string>("AADHAAR_REF");
  const [dob, setDob] = useState<string>(user?.date_of_birth || "1999-05-15");
  const [lastFour, setLastFour] = useState<string>("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [faceDataUrl, setFaceDataUrl] = useState<string>("");
  const [faceDescriptor, setFaceDescriptor] = useState<number[] | undefined>(undefined);

  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const age = calculateAge(dob);

  const handleDocSelect = (file: File | undefined) => {
    if (!file) return;
    setError("");
    if (file.size > 3_500_000) {
      setError("Document file exceeds the 3.5 MB limit. Please upload a smaller DOCX, PDF, or image.");
      return;
    }
    setDocFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!dob) {
      setError("Please enter your Date of Birth for 18+ age verification.");
      return;
    }
    if (!docFile) {
      setError("Please upload your selected Aadhaar, PAN, Driving Licence, or Passport document (DOCX, DOC, PDF, or image).");
      return;
    }
    if (!faceDataUrl) {
      setError("Please complete human face verification before submitting.");
      return;
    }

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("document_type", docType);
      fd.append("date_of_birth", dob);
      if (lastFour.trim()) fd.append("id_last_four", lastFour.trim());
      fd.append("document_file", docFile);
      fd.append("face_photo_data_url", faceDataUrl);
      fd.append("face_photo_filename", `face_selfie_${Date.now()}.jpg`);
      if (faceDescriptor && faceDescriptor.length > 0) {
        fd.append("face_descriptor", JSON.stringify(faceDescriptor));
      }

      const res = await apiRequest<any>("/auth/kyc/submit", {
        method: "POST",
        body: fd,
      });
      await refreshUser();

      const msg =
        res.verification?.status === "rejected"
          ? res.verification?.rejection_reason || "Verification did not meet the 18+ age requirement."
          : res.team_email_sent
          ? `Documents and face photo stored in DB and emailed to ${res.team_email} for approval.`
          : `Documents and face photo stored securely in the database and queued for review (${res.team_email}).`;
      setSuccessMsg(msg);
      if (onSuccess) onSuccess(res);
    } catch (err: any) {
      setError(err.message || "Failed to submit identity verification.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      <div>
        <label className="mb-2 block text-xs font-semibold text-slate-200">
          1. Select Government ID Document (For 18+ Age &amp; Identity Check)
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DOC_OPTIONS.map((opt) => {
            const active = docType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDocType(opt.id)}
                className={`rounded-xl border p-2.5 text-left transition ${
                  active
                    ? "border-[#A855F7] bg-[#A855F7]/20 text-white shadow"
                    : "border-white/10 bg-[#111017] text-[#A6A3AF] hover:border-white/25 hover:text-white"
                }`}
              >
                <div className="text-xs font-bold">{opt.label}</div>
                {!compact && <div className="mt-0.5 text-[10px] opacity-80">{opt.hint}</div>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-200">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#C084FC]" /> 2. Date of Birth (18+ Check)
            </span>
            {age !== null && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  age >= 18 ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"
                }`}
              >
                Age {age} {age >= 18 ? "· 18+ Eligible" : "· Under 18"}
              </span>
            )}
          </label>
          <input
            type="date"
            required
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            className="nc-input text-xs"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-200">
            Last 4 ID Characters (Optional)
          </label>
          <input
            maxLength={4}
            placeholder="e.g. 4821"
            value={lastFour}
            onChange={(e) => setLastFour(e.target.value)}
            className="nc-input font-mono text-xs"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-200">
          3. Upload Selected ID Document (DOCX, DOC, PDF, JPG, PNG · Max 3.5 MB)
        </label>
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-[#A855F7]/40 bg-[#111017] p-3.5 transition hover:border-[#A855F7] hover:bg-[#191620]">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#A855F7]/15 text-[#C084FC]">
              {docFile ? <FileText className="h-5 w-5" /> : <Upload className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-white">
                {docFile
                  ? docFile.name
                  : `Upload ${DOC_OPTIONS.find((d) => d.id === docType)?.label || "ID"} (.docx, .pdf, .jpg, .png)`}
              </div>
              <div className="text-[11px] text-[#A6A3AF]">
                {docFile
                  ? `${(docFile.size / 1024).toFixed(1)} KB · Ready to store & share with NIGHT GO team`
                  : "Stored securely in database & forwarded to nightgo.info@gmail.com"}
              </div>
            </div>
          </div>
          <span className="shrink-0 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-white">
            {docFile ? "Change File" : "Choose File"}
          </span>
          <input
            type="file"
            accept=".doc,.docx,.pdf,.jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={(e) => handleDocSelect(e.target.files?.[0])}
          />
        </label>
      </div>

      <FaceVerificationCapture
        title="4. Verified Human Face Selfie"
        subtitle="Human face detection ensures only real applicants can verify. Same face cannot be used across multiple accounts."
        allowUploadFallback
        value={faceDataUrl}
        onVerified={(dataUrl, res) => {
          setFaceDataUrl(dataUrl);
          setFaceDescriptor(res?.descriptor);
        }}
        onClear={() => {
          setFaceDataUrl("");
          setFaceDescriptor(undefined);
        }}
      />

      <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#080C1A] p-3 text-[11px] text-[#A6A3AF]">
        <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C084FC]" />
        <span>
          Your uploaded ID document and face photo are stored securely in the database and emailed to{" "}
          <strong className="text-white">nightgo.info@gmail.com</strong> for 18+ verification. They are
          never shared with other members or venue partners.
        </span>
      </div>

      <button type="submit" disabled={loading} className="nc-btn-primary w-full py-3 text-sm">
        <ShieldCheck className="h-4 w-4" />
        {loading ? "Uploading & Submitting Verification..." : submitLabel}
      </button>
    </form>
  );
};
