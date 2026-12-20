import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sparkles, ShieldCheck, ArrowRight, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { FaceVerificationCapture } from "../components/FaceVerificationCapture";
import { FaceCheckResult } from "../utils/faceVerification";
import {
  PasswordStrengthChecklist,
  validatePasswordStrength,
} from "../components/PasswordStrengthChecklist";

const INTEREST_OPTIONS = [
  "Clubbing",
  "Night-out",
  "Dinner",
  "Parties",
  "Night Drives",
  "Concerts",
  "Rooftops",
  "Casual Meetups",
  "Jazz & Vinyl",
  "Standup",
];

const DELHI_AREAS = [
  "Hauz Khas, New Delhi",
  "Connaught Place, New Delhi",
  "Aerocity, New Delhi",
  "Saket, New Delhi",
  "Greater Kailash, New Delhi",
  "Dwarka, New Delhi",
  "Cyber Hub, Gurugram",
  "Sector 29, Gurugram",
  "Noida Sector 18",
  "Greater Noida",
];

export const RegisterPage: React.FC = () => {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    date_of_birth: "1999-05-15",
    city_area: DELHI_AREAS[0],
    bio: "",
    interests: ["Night-out", "Dinner"],
    terms_accepted: false,
    privacy_accepted: false,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [facePhotoDataUrl, setFacePhotoDataUrl] = useState("");
  const [faceCheck, setFaceCheck] = useState<FaceCheckResult | null>(null);

  const toggleInterest = (tag: string) => {
    setForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(tag)
        ? prev.interests.filter((x) => x !== tag)
        : [...prev.interests, tag],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const pwdErr = validatePasswordStrength(form.password);
    if (pwdErr) {
      setError(pwdErr);
      return;
    }
    if (!facePhotoDataUrl || !faceCheck?.verified) {
      setError("Live human face verification is required before creating an account.");
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: any; otp_delivery?: any }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          face_verified: true,
          face_photo_data_url: facePhotoDataUrl,
          face_confidence: faceCheck.confidence,
          face_detector: faceCheck.detector,
          face_descriptor: faceCheck.descriptor,
        }),
      });
      await loginWithToken(res.token, res.user);
      navigate("/onboarding", { state: { otpDelivery: res.otp_delivery } });
    } catch (err: any) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090D] px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-bold text-[#C084FC]">
            <Sparkles className="h-4 w-4 text-[#EC4899]" /> NIGHT GO · Delhi NCR Pilot
          </Link>
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#191620] px-3 py-1.5 text-xs font-semibold text-[#A6A3AF] transition hover:border-[#A855F7]/50 hover:text-white"
            aria-label="Go Back"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
        </div>

        <div className="nc-card-elevated mt-4 p-7">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-extrabold text-white">Create Your Free NIGHT GO Account</h1>
            <span className="rounded-full border border-[#A855F7]/40 bg-[#A855F7]/15 px-3 py-1 text-xs font-semibold text-[#C084FC]">
              Step 1 · Free Signup
            </span>
          </div>
          <p className="mt-1.5 text-sm text-[#A6A3AF]">
            Sign up free → Mobile/Email OTP → 18+ Identity Verification → Nightlife Preferences → Browse free (₹99 only on first group join/host).
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Full Name</label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Aarav Sharma"
                  className="nc-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Date of Birth (Proposed 18+ Policy)
                </label>
                <input
                  type="date"
                  required
                  value={form.date_of_birth}
                  onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                  className="nc-input"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@domain.com"
                  className="nc-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Mobile Number</label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+919811000000"
                  className="nc-input"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Password</label>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    required
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="8+ chars, A-z, 0-9, !@#$"
                    className="nc-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Delhi NCR Area</label>
                <select
                  value={form.city_area}
                  onChange={(e) => setForm({ ...form, city_area: e.target.value })}
                  className="nc-input"
                >
                  {DELHI_AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <PasswordStrengthChecklist password={form.password} />

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Short Bio</label>
              <textarea
                rows={2}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                placeholder="Tell verified members your vibe, music taste, or favorite hangout spots..."
                className="nc-input"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-300">
                Interests & Preferences
              </label>
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((tag) => {
                  const selected = form.interests.includes(tag);
                  return (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => toggleInterest(tag)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                        selected
                          ? "border-violet-500 bg-violet-600/25 text-violet-200"
                          : "border-slate-700 bg-[#080C1A] text-slate-400 hover:border-slate-500"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <FaceVerificationCapture
              title="Mandatory Live Face Verification (Required Before Signup)"
              subtitle="One person = one account. Same face cannot register multiple accounts; deleted accounts may re-register after 36 hours."
              allowUploadFallback={false}
              value={facePhotoDataUrl}
              onVerified={(dataUrl, res) => {
                setFacePhotoDataUrl(dataUrl);
                setFaceCheck(res);
                setError("");
              }}
              onClear={() => {
                setFacePhotoDataUrl("");
                setFaceCheck(null);
              }}
            />

            <div className="space-y-2 rounded-xl border border-slate-800 bg-[#080C1A] p-4 text-xs text-slate-300">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.terms_accepted}
                  onChange={(e) => setForm({ ...form, terms_accepted: e.target.checked })}
                  className="mt-0.5 rounded border-slate-600 bg-slate-900 text-violet-500"
                />
                <span>
                  I accept the NIGHT GO Terms &amp; Conditions and acknowledge the proposed 18+ minimum age
                  eligibility requirement (subject to final legal sign-off).
                </span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.privacy_accepted}
                  onChange={(e) => setForm({ ...form, privacy_accepted: e.target.checked })}
                  className="mt-0.5 rounded border-slate-600 bg-slate-900 text-violet-500"
                />
                <span>
                  I consent to the Privacy Policy. My verified face photo and ID references are stored
                  securely in our database and never exposed publicly without privacy consent.
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading || !facePhotoDataUrl || !faceCheck?.verified}
              className="nc-btn-primary w-full py-3"
            >
              {loading
                ? "Creating Account..."
                : !facePhotoDataUrl || !faceCheck?.verified
                ? "Verify Your Face Above to Sign Up"
                : "Continue to OTP Verification"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            Identity verification helps improve trust but does not guarantee another member&apos;s behaviour or personal safety.
          </div>
        </div>
      </div>
    </div>
  );
};
