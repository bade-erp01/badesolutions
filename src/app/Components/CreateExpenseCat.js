"use client";

// Create an expense tag (category): a name and whether it is a Direct expense (posts to
// Operating Expense) or an Indirect one (Indirect Expense). POST /api/expense/Category/create.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SquaresPlusIcon } from "@heroicons/react/24/outline";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorMessage, SuccessToast } from "../../../Functions/Mics";

const TYPES = [
  { value: "Direct", label: "Direct expense", hint: "Costs of making or selling: posts to Operating Expense" },
  { value: "Indirect", label: "Indirect expense", hint: "Running the business: posts to Indirect Expense" },
];

const ExpenseCategoryModal = () => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("Direct");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setName("");
    setType("Direct");
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    const NAME = name.trim();
    if (!NAME) return setError("Enter a tag name");
    setBusy(true);
    const r = await api.post("/api/expense/Category/create", { NAME, type });
    setBusy(false);
    if (!r.ok) return ErrorMessage((r.data && r.data.error) || r.error || "Couldn't create the tag");
    SuccessToast((r.data && r.data.message) || "Tag created");
    setOpen(false);
    reset();
    router.refresh();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-3 p-3 rounded-md hover:bg-gray-700 transition text-xs w-full"
      >
        <SquaresPlusIcon className="h-4 w-4 text-white" />
        Create Tag
      </button>

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Create expense tag</DialogTitle>
              <DialogDescription>Tags group expenses for reports and decide which expense account they post to.</DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor="expense-tag-name">Tag name</Label>
              <Input
                id="expense-tag-name"
                autoFocus
                value={name}
                maxLength={80}
                placeholder="e.g. Fuel, Office supplies"
                onChange={(e) => { setName(e.target.value); setError(""); }}
                aria-invalid={!!error}
              />
              {error && <p className="text-xs text-destructive">{error}</p>}
            </div>

            <div className="space-y-2">
              <Label>Expense type</Label>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Expense type">
                {TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    role="radio"
                    aria-checked={type === t.value}
                    onClick={() => setType(t.value)}
                    className={`rounded-md border p-3 text-left text-sm transition ${type === t.value ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted"}`}
                  >
                    <span className="block font-medium">{t.label}</span>
                    <span className="block text-xs text-muted-foreground">{t.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>
                {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                Create tag
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ExpenseCategoryModal;
