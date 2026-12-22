"use client";
import React, { useEffect } from "react";
import { toastInfo } from "@/lib/feedback";

export default function CookiesPolicyAlert() {
  useEffect(() => {


    // Check localStorage flag
    const hasSeenPolicy = localStorage.getItem("cookiesPolicy");

    if (!hasSeenPolicy) {
      // Save flag in localStorage so it won't show again (when it goes away by itself or is closed)
      const seen = () => localStorage.setItem("cookiesPolicy", "true");
      toastInfo("🍪 Cookies Policy", {
        id: "cookies-policy", // one on screen, however often this mounts
        description: (
          <span className="block text-left leading-relaxed">
            <span className="block">We use cookies to improve your experience, analyze Application usage, and deliver personalized content.</span>
            <span className="mt-2 block">By continuing to use this site, you agree to our cookies policy.</span>
          </span>
        ),
        position: "bottom-right", // bottom-right corner
        duration: 30000, // auto-close after 30s
        onAutoClose: seen,
        onDismiss: seen,
      });
    }
  }, []);

  return null;
}
