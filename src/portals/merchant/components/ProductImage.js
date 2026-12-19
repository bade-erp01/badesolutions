"use client";

import { useState } from "react";

// The ERP's own "no photo" picture (public/preview.png, copied from the ERP).
const PLACEHOLDER = "/preview.png";

// Products without a photo carry the ERP's placeholder path ("/preview.png") or nothing; only a
// full https/http address is a real photo. A photo that fails to load also falls back.
const realPhoto = (src) => (typeof src === "string" && /^https?:\/\//i.test(src.trim()) ? src.trim() : "");

export default function ProductImage({ src, alt = "", className = "" }) {
  const [failed, setFailed] = useState(false);
  const url = !failed && realPhoto(src);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- photos come from any host the ERP allows
    <img
      src={url || PLACEHOLDER}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`bg-white object-contain ${className}`}
    />
  );
}
