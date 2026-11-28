"use client";

// The business logo on Settings → company profile (administrators). PNG, JPG or WebP up to 1.5 MB,
// sent as a data URL to POST /api/account/logo (backend: controllers/businessLogo.js). The new
// logo shows at once here, and for everyone on their next page load.

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { SuccessToast, ErrorMessage } from "../../../Functions/Mics";

const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 1.5 * 1024 * 1024;

export default function BusinessLogoUpload({ logo, name, onChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);

  const pick = () => input.current?.click();

  const onFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = ""; // choosing the same file again still triggers a change
    if (!file) return;
    if (!TYPES.includes(file.type)) return ErrorMessage("Choose a PNG, JPG or WebP image.");
    if (file.size > MAX_BYTES) return ErrorMessage("The logo must be smaller than 1.5 MB.");
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("The file could not be read."));
      reader.readAsDataURL(file);
    }).catch((err) => ErrorMessage(err.message));
    if (!dataUrl) return;
    setBusy(true);
    const r = await api.post("/api/account/logo", { logo: dataUrl });
    setBusy(false);
    if (!r.ok || !r.data?.companyLogo) return ErrorMessage(r.data?.error || r.error || "The logo could not be saved.");
    onChange?.(r.data.companyLogo);
    SuccessToast("Logo updated");
  };

  return (
    <div className="flex flex-col items-center gap-2 shrink-0">
      <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border bg-muted flex items-center justify-center">
        {logo ? (
          <img src={logo} alt={name || "Business logo"} className="w-full h-full object-cover" />
        ) : (
          <span className="text-2xl font-semibold text-muted-foreground">{String(name || "").substring(0, 2)}</span>
        )}
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center bg-background/70">
            <Loader2 className="h-5 w-5 animate-spin" />
          </span>
        )}
      </div>
      <input ref={input} type="file" accept={TYPES.join(",")} className="hidden" onChange={onFile} aria-label="Business logo file" />
      <Button type="button" size="sm" variant="outline" onClick={pick} disabled={busy}>
        <Camera className="h-4 w-4" /> {logo ? "Change logo" : "Add logo"}
      </Button>
    </div>
  );
}
