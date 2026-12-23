"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import Image from "next/image";
import { InstallButton } from "@/portals/merchant/components/Pwa";
import { useSession } from "@/portals/merchant/lib/session";

const NAV = [
  ["/merchant", "Overview"],
  ["/merchant/products", "Products"],
  ["/merchant/invoices", "Invoices"],
  ["/merchant/purchase-orders", "Purchase orders"],
  ["/merchant/orders-to-send", "Orders to send"],
  ["/merchant/reports", "Reports"],
];

export default function AppHeader() {
  const { me, logout } = useSession();
  const pathname = usePathname();
  const active = (href) => (href === "/merchant" ? pathname === "/merchant" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-10 border-b border-p-line bg-p-surface/95 backdrop-blur" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
        <Image src="/icons/icon-192.png" priority alt="BADE" width={32} height={32} className="h-8 w-8 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{me?.merchant?.name}</p>
          <p className="truncate text-xs text-p-muted">Supplying {me?.business?.name}</p>
        </div>
        <span className="hidden text-sm text-p-muted sm:inline">{me?.user?.name}</span>
        <InstallButton compact />
        <button onClick={logout} className="rounded-lg p-2 text-p-muted hover:bg-p-bg hover:text-p-ink" aria-label="Sign out">
          <LogOut className="h-5 w-5" />
        </button>
      </div>
      <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 pb-2" aria-label="Sections">
        {NAV.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? "page" : undefined}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold ${active(href) ? "bg-p-ink text-white" : "text-p-muted hover:bg-p-bg hover:text-p-ink"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
