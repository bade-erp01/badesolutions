"use client";

import { useParams, usePathname } from "next/navigation";
import { erpBase } from "./erpPath";

/** "/<business>/V5" on a V5 page, "/<business>/V4" on a V4 one: start ERP links with it. */
export function useErpBase() {
  const { auth } = useParams() || {};
  return erpBase(usePathname(), auth);
}
