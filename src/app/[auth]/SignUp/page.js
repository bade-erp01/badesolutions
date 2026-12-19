"use client";

import { termsAndConditions } from "../../../../Functions/Functions";
import { referralCode, rememberReferral } from "@/lib/referral";
import { SuccessToast, ErrorMessage } from "../../../../Functions/Mics";
import { useState, useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";

import api, { API_URL } from "@/lib/api";
import Nav1 from "@/app/Components/Nav1";
import TermsAndConditionsLink from "@/app/Components/TermsAndCondition";
import GoogleButton from "@/components/GoogleButton";


// the email inside Google's ID token, to show it (the backend checks the token itself)
const googleEmail = (credential) => {
  try {
    const part = credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part)).email || "";
  } catch {
    return "";
  }
};

// shadcn components
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export default function SignUpPage() {
  const params = useSearchParams();
  const router = useRouter();
  const plan = params.get("plan");

  // Basic and Standard are no longer sold to new businesses: sign-up is by niche now
  // (/get-started, backend lib/niches.js). Old links land there.
  useEffect(() => {
    router.replace("/get-started");
  }, [plan, router]);


  
  
  
  const [formData, setFormData] = useState({
    CompayName: "",
    email: "",
    Tel: "",
    plan: plan,
    referalCode: "",
  });
  // a referral partner's code from their link (src/lib/referral.js)
  useEffect(() => {
    rememberReferral();
    const code = referralCode();
    if (code) setFormData((f) => (f.referalCode ? f : { ...f, referalCode: code }));
  }, []);

  // price and seats come from the backend (lib/plans.js); it also decides what is charged
  const [pricing, setPricing] = useState(null);
  const [pricingError, setPricingError] = useState("");
  useEffect(() => {
    let cancelled = false;
    api.get("/api/v1/plans").then((r) => {
      if (cancelled) return;
      const p = r.ok ? r.data?.plans?.find((x) => x.name === plan) : null;
      if (p) setPricing(p);
      else setPricingError("We couldn't load the price. Refresh the page to try again.");
    });
    return () => {
      cancelled = true;
    };
  }, [plan]);


  // scrap user data 
const hasCapturedLead = useRef(false);

useEffect(() => {
  const saveDraft = async () => {
    if (hasCapturedLead.current) return;
    if (!formData.email && !formData.Tel) return;

    try {
      const res = await fetch(
        "https://api.badesolutions.com.ng/api/lead-capture",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: formData.email,
            phone: formData.Tel,
            company: formData.CompayName,
            plan: formData.plan,
            source: "signup-page",
            capturedAt: new Date(),
          }),
        }
      );

      const data = await res.json();

      if (data?.success) {
        hasCapturedLead.current = true;
      }
    } catch (err) {
      // console.error(err.message);
    }
  };

  const interval = setInterval(saveDraft, 20000);

  return () => clearInterval(interval);
}, [formData]);


  
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // "Sign up with Google": Google vouches for the email, so the setup page opens at once
  const [google, setGoogle] = useState(null); // { credential, email }
  const onGoogle = (credential) => {
    const email = googleEmail(credential);
    setGoogle({ credential, email });
    setFormData((f) => ({ ...f, email }));
    SuccessToast(`Signing up as ${email}. Add your business name and phone number to continue.`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await termsAndConditions(google ? { ...formData, credential: google.credential } : formData);
    if (!res) return; // terms not accepted, or the server's error was already shown
    // signed up with Google: straight on to the setup page (the link is emailed too)
    if (res.setupUrl) {
      SuccessToast(res.data);
      window.location.assign(res.setupUrl);
      return;
    }
    if (res.data){
      SuccessToast(res.data) 
      router.push("/onboarding-success")
    }else{
       ErrorMessage(res.error)
       router.push("/onbarding-error")
    }
    
  };

  return (
    <div className="min-h-dvh bg-zinc-950 text-white flex flex-col">
      <Nav1 />

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-16">
        <div className="w-full max-w-6xl grid lg:grid-cols-2 rounded-3xl overflow-hidden border border-zinc-800 shadow-xl">

          {/* LEFT PANEL */}
          <div className="relative hidden lg:block">
            <Image
              src="/original-9fb073b9c59cd90e574db1b12f7d769b.webp"
              alt="Enterprise office"
              fill
              className="object-cover opacity-60"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-black/80 via-black/60 to-black/90" />

            <div className="relative z-10 p-10 flex flex-col justify-between h-full">
              <div>
                <h1 className="text-3xl font-semibold leading-tight">
                  Business Automated Dynamic Enterprise
                </h1>
                <p className="mt-4 text-sm text-zinc-400 max-w-md">
                  Structured automation, enterprise workflows, and scalable
                  infrastructure designed for operational clarity.
                </p>
              </div>

              <p className="text-xs text-zinc-500">
                © {new Date().getFullYear()} B.A.D.E
              </p>
            </div>
          </div>

          {/* RIGHT PANEL */}
          <div className="bg-white text-black flex items-center py-4 sm:py-8">
            <Card className="w-full min-w-0 max-w-md mx-auto border-none shadow-none">
              
              <CardHeader>
                <CardTitle className="text-2xl">
                  Create account
                </CardTitle>
                <CardDescription>
                  {formData.plan} plan
                </CardDescription>
              </CardHeader>

              <CardContent>
                {!google && <GoogleButton apiUrl={API_URL} text="signup_with" onCredential={onGoogle} divider="OR SIGN UP WITH YOUR EMAIL" />}
                <form onSubmit={handleSubmit} className="space-y-5">

                  {/* BUSINESS NAME */}
                  <div className="space-y-2">
                    <Label htmlFor="CompayName">Business name</Label>
                    <Input
                      id="CompayName"
                      name="CompayName"
                      value={formData.CompayName}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  {/* EMAIL */}
                  <div className="space-y-2">
                    <Label htmlFor="email">Business email</Label>
                    <Input
                      id="email"
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      readOnly={Boolean(google)}
                      className={google ? "bg-zinc-100" : undefined}
                      required
                    />
                    {google && (
                      <p className="text-xs text-emerald-700">
                        Verified by Google.{" "}
                        <button type="button" className="underline" onClick={() => { setGoogle(null); setFormData((f) => ({ ...f, email: "" })); }}>
                          Use a different email
                        </button>
                      </p>
                    )}
                  </div>

                  {/* PHONE */}
                  <div className="space-y-2">
                    <Label htmlFor="Tel">Phone number</Label>
                    <Input
                      id="Tel"
                      type="tel"
                      name="Tel"
                      value={formData.Tel}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  {/* REFERRAL */}
                  <div className="space-y-2">
                    <Label htmlFor="referalCode">Referral code (optional)</Label>
                    <Input
                      id="referalCode"
                      name="referalCode"
                      value={formData.referalCode}
                      onChange={handleChange}
                    />
                  </div>

                  {/* PRICING */}
                  <div className="rounded-xl border p-4 bg-zinc-50">
                    
                    {pricing ? (
                      <>
                        <p className="text-xs text-zinc-500">
                          {pricing.users} users included
                        </p>

                        <p className="text-sm mt-2">
                          ₦{pricing.monthly.toLocaleString()} a month, or ₦{pricing.yearly.toLocaleString()} a year (one month free)
                          {pricing.vatIncluded && ", 7.5% VAT included."}
                        </p>
                        <p className="text-xs text-zinc-500 mt-2">You choose monthly or yearly when you finish setting up.</p>
                        {pricing.freeMonth && (
                          <p className="mt-2 text-sm font-semibold text-emerald-700">Start with a free month: no payment to start.</p>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-zinc-500">{pricingError || "Loading price…"}</p>
                    )}
                  </div>

                  <p className="text-[11px] text-zinc-500">
                    We may securely save your signup progress to help complete onboarding.
                  </p>

                  {/* TERMS */}
                  <TermsAndConditionsLink BusinessPlan={formData.plan} />

                  {/* BUTTON */}
                  <Button className="w-full h-11">
                    Signup
                  </Button>

                  {/* PAYMENT */}
                  <div className="text-center pt-2">
                    <p className="text-xs text-zinc-500 mb-2">
                      Secure payment via
                    </p>

                    <Image
                      src="/assets/paystack-logo-png_seeklogo-409509-removebg-preview.png"
                      alt="Paystack"
                      width={90}
                      height={30}
                      className="mx-auto opacity-80"
                    />
                  </div>

                </form>
              </CardContent>
            </Card>
          </div>

        </div>
      </main>
    </div>
  );
}