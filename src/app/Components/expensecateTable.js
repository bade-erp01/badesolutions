"use client";

// The business's expense tags (categories): name, Direct / Indirect, and a switch to turn a tag
// on or off (PATCH /api/expenseCategory/update/:id). A switched-off tag can't be chosen on new
// expenses.

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TagIcon } from "@heroicons/react/24/outline";
import { Search } from "lucide-react";
import api from "@/lib/api";
import { Dencrypt } from "../../../Functions/Functions";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorMessage, SuccessToast } from "../../../Functions/Mics";

const idOf = (cat) => String(cat?._id?.$oid || cat?._id || "");

export default function ExpenseCategoriesModal({ data }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState(data || []);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(""); // id being switched

  // the page reloads its list after a change (router.refresh): keep in step
  useEffect(() => { setCategories(data || []); }, [data]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? categories.filter((c) => String(c.NAME || "").toLowerCase().includes(q)) : categories;
    return [...list].sort((a, b) => String(a.NAME || "").localeCompare(String(b.NAME || "")));
  }, [categories, query]);

  const toggle = async (cat, status) => {
    const id = idOf(cat);
    setSaving(id);
    setCategories((list) => list.map((c) => (idOf(c) === id ? { ...c, status } : c))); // show it at once
    const r = await api.patch(`/api/expenseCategory/update/${id}`, { status });
    setSaving("");
    if (!r.ok) {
      setCategories((list) => list.map((c) => (idOf(c) === id ? { ...c, status: !status } : c)));
      return ErrorMessage((r.data && r.data.error) || r.error || `Couldn't update "${cat.NAME}"`);
    }
    try {
      const fresh = r.data && r.data.data ? Dencrypt(r.data.data) : null;
      if (Array.isArray(fresh)) setCategories(fresh);
    } catch { /* keep the list as shown */ }
    SuccessToast(`"${cat.NAME}" ${status ? "switched on" : "switched off"}`);
    router.refresh();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-3 p-3 rounded-md hover:bg-gray-700 transition text-xs w-full"
      >
        <TagIcon className="w-4 h-4 inline-block" />
        Expense Tags
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Expense tags</DialogTitle>
            <DialogDescription>
              {categories.length} tag{categories.length === 1 ? "" : "s"} · {categories.filter((c) => c.status).length} on. Switch a tag off to stop it being used on new expenses.
            </DialogDescription>
          </DialogHeader>

          {categories.length > 6 && (
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Search tags" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          )}

          <div className="max-h-[60vh] overflow-y-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Grouped as</TableHead>
                  <TableHead className="text-right">On</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                      {categories.length ? "No tag matches your search" : "No expense tags yet. Use Create Tag to add one."}
                    </TableCell>
                  </TableRow>
                )}
                {shown.map((cat) => {
                  const id = idOf(cat);
                  return (
                    <TableRow key={id}>
                      <TableCell className="font-medium">{cat.NAME}</TableCell>
                      <TableCell>
                        <Badge variant={cat.type === "Direct" ? "default" : "secondary"}>{cat.type || "—"} expense</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Switch
                          checked={Boolean(cat.status)}
                          disabled={saving === id}
                          onCheckedChange={(v) => toggle(cat, v)}
                          aria-label={`${cat.NAME} on or off`}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
