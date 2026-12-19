// Stores (V5): cards on phones, a table from tablets up. Same data and actions as V4.
import { Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import DataList from "@/components/erp/DataList";
import PageHeader from "@/components/erp/PageHeader";
import { serverApi } from "@/lib/serverApi";
import StoreMenu from "@/app/[auth]/V4/[Module]/store/StoreMenu";
import { fetchUser } from "../../../../../../Functions/useerDataRefresh";

export { metadata } from "@/app/[auth]/V4/[Module]/store/page";

export default async function StoresPage({ params }) {
  const { auth, Module } = await params;
  const base = `/${auth}/V5`;
  const [userData, res] = await Promise.all([fetchUser(), serverApi("/api/Stores")]);
  const stores = Array.isArray(res.data) ? res.data : [];

  return (
    <div className="space-y-4">
      <StoreMenu base={base} userData={userData} stores={stores} />
      <PageHeader title="Stores" description={res.ok ? `${stores.length} store${stores.length === 1 ? "" : "s"}` : undefined} />
      {!res.ok && (
        <p role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm text-destructive">
          {res.error || "Could not load your stores. Check your connection and reload the page."}
        </p>
      )}
      {res.ok && (
        <DataList
          label="Stores"
          rows={stores}
          rowKey={(s) => s._id}
          href={(s) => `${base}/${Module}/${Module}/${s._id}`}
          empty="No stores yet. An administrator can add one from the menu."
          columns={[
            { key: "name", label: "Store", role: "title", render: (s) => <span className="capitalize">{s.WHName || "Unnamed store"}</span> },
            { key: "code", label: "Code", render: (s) => s.InvoiceNo?.toUpperCase() },
            { key: "address", label: "Location", role: "subtitle", render: (s) => s.Address },
            { key: "contact", label: "Contact", render: (s) => s.Tel || s.Email },
            {
              key: "online",
              label: "Online store",
              render: (s) => (s.E_commerce ? <span className="inline-flex items-center gap-1.5"><Store className="h-4 w-4" aria-hidden="true" /> Sells online</span> : "No"),
            },
            { key: "status", label: "Status", render: (s) => <Badge variant={(s.status || "Active") === "Active" ? "default" : "secondary"}>{s.status || "Active"}</Badge> },
          ]}
        />
      )}
    </div>
  );
}
