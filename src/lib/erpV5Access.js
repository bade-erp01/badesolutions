// Who may use V5 while it is being built (server only). BADE staff always; other businesses when
// their tenant id is in V5_BUSINESSES (comma separated), or everyone with V5_BUSINESSES=all.

export function canUseV5({ user, business } = {}) {
  if (user?.isDev === true) return true;
  const listed = String(process.env.V5_BUSINESSES || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return listed.includes("all") || (Boolean(business?.tenantId) && listed.includes(String(business.tenantId).toLowerCase()));
}
