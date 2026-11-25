"use client";

// Add someone who already uses BADE (in another business) to this one: no new login, they keep
// their email and password and switch business from their profile menu. Takes one user licence.
// Backend: lib/memberships.js (POST /api/memberships { email, isAdmin?, isHRM?, … }).

import { useState } from "react";
import { Loader2, UserCheck } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

const idem = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));

export default function AddExistingUser({ open, onOpenChange, initialEmail = "", isAdmin, onAdded }) {
  const [email, setEmail] = useState(initialEmail);
  const [role, setRole] = useState("member");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = { email: email.trim(), ...(isAdmin && role === "admin" ? { isAdmin: true } : {}), ...(isAdmin && role === "hr" ? { isHRM: true } : {}) };
    const r = await api.post("/api/memberships", body, { headers: { "Idempotency-Key": idem() } });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error || r.data?.error || "They couldn't be added");
    SuccessToast(r.data?.reactivated ? "Access given back" : "Added. They've been emailed and can switch to this business from their profile menu.");
    setEmail("");
    onOpenChange(false);
    onAdded && onAdded();
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><UserCheck className="h-5 w-5" /> Add an existing BADE user</DialogTitle>
          <DialogDescription>For someone who already signs in to BADE for another business. They keep one login and switch between businesses; it uses one of your user licences.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="existing-email">Their BADE email</Label>
            <Input id="existing-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
          </div>
          {isAdmin && (
            <div className="space-y-1">
              <Label htmlFor="existing-role">Role in this business</Label>
              <select id="existing-role" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="member">Member (give access to apps afterwards)</option>
                <option value="hr">HR manager</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy || !email.trim()}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Add to this business</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
