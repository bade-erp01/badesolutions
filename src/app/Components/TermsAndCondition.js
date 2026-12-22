"use client";

import React from "react";
import { notice } from "@/lib/feedback";

export default function TermsAndConditionsLink({ BusinessPlan }) {
  const showEulaModal = async () => {
    await notice({
      title: "End User License Agreement (EULA)",
      width: "680px",
      content: (
        <div className="space-y-6 text-left text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <p>
            <strong className="text-slate-900 dark:text-white">1. License Grant</strong>
            <br />
            You are granted a limited, non‑exclusive, non‑transferable license to use the App.
          </p>

          <p>
            <strong className="text-slate-900 dark:text-white">2. No Ownership</strong>
            <br />
            Your payment grants rights to <em>use/lease</em> the App only. You do not acquire ownership or intellectual property rights.
          </p>

          <p>
            <strong className="text-slate-900 dark:text-white">3. Restrictions</strong>
            <br />
            You may not copy, modify, distribute, reverse engineer, or transfer the App without consent.
          </p>

          <p>
            <strong className="text-slate-900 dark:text-white">4. Payment Terms</strong>
            <br />
            Payments are strictly for the license to use the App during the agreed period. No purchase of the App itself.
          </p>

          <p>
            <strong className="text-slate-900 dark:text-white">5. Termination</strong>
            <br />
            The provider may suspend or terminate your license if you breach these terms.
          </p>

          <p>
            <strong className="text-slate-900 dark:text-white">6. Acceptance</strong>
            <br />
            By virtue of viewing or usage of the application, you acknowledge and agree to our Terms and Conditions.
          </p>
        </div>
      ),
    });
  };

  return (
    <span
      onClick={showEulaModal}
      className="text-blue-500 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-500 cursor-pointer text-sm tracking-wide underline-offset-4 hover:underline"
    >
      Read T&C&apos;s of Use for {BusinessPlan} plan.
    </span>
  );
}