"use client";

// Profile menu: "Product news emails" on / off for the user's email address (backend
// lib/announcements.js, GET/PUT /api/me/news-emails). Service notices from BADE always arrive.

import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import api from "@/lib/api";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { ErrorMessage, SuccessToast } from "../../../Functions/Mics";

export default function NewsEmailsToggle() {
  const [on, setOn] = useState(null);
  useEffect(() => {
    let live = true;
    api.get("/api/me/news-emails").then((r) => { if (live && r.ok) setOn(r.data?.productNewsEmails !== false); });
    return () => { live = false; };
  }, []);
  if (on === null) return null;
  const flip = async (e) => {
    e.preventDefault(); // keep the menu open to show the new state
    const r = await api.put("/api/me/news-emails", { on: !on });
    if (!r.ok) return ErrorMessage(r.data?.error || "Could not change it");
    setOn(r.data?.productNewsEmails === true);
    SuccessToast(r.data?.productNewsEmails ? "You'll get BADE product news emails" : "No more product news emails (service notices still arrive)");
  };
  return (
    <DropdownMenuItem onClick={flip} title="New features and tips from BADE by email">
      <Mail className="mr-2 h-4 w-4" />
      Product news emails: {on ? "on" : "off"}
    </DropdownMenuItem>
  );
}
