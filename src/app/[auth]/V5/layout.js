// V5: the ERP, mobile first. Same session, frame and permissions as V4 (its layout does the work);
// this adds who may use V5 and switches on the `v5:` classes. How V5 is built: docs/v5.md.

import { redirect } from "next/navigation";
import { fetchUser } from "../../../../Functions/useerDataRefresh";
import { canUseV5 } from "@/lib/erpV5Access";
import { switchHref } from "@/lib/erpPath";
import V5Scope from "@/components/erp/V5Scope";
import V4Layout from "@/app/[auth]/V4/layout";

export { metadata } from "@/app/[auth]/V4/layout";

export default async function V5Layout({ children, params }) {
  const { auth } = await params;
  const session = await fetchUser();
  // signed in but not on V5 yet: back to V4 (and forget V5 on this browser). Not signed in, or
  // expired: the V4 layout deals with it.
  if (session?.user && !canUseV5(session)) redirect(switchHref(`/${auth}/V5`, "V4"));
  return (
    <V5Scope>
      <V4Layout>{children}</V4Layout>
    </V5Scope>
  );
}
