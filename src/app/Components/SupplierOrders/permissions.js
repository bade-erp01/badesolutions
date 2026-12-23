// Who sees and who changes supplier orders (as backend controllers/supplierOrders.js).
// No "use client": server layouts use these too.

/** Admins, staff who raise purchase orders or invoices, accountants, the CFO. */
export const canSeeSupplierOrders = (u) => Boolean(u && (u.isAdmin || u.raiseLpo || u.raiseInvoice || u.isAccountant || u.isCFO));

/** The menu link: only where products supplied to order are switched on (business.features.productKinds). */
export const showSupplierOrdersMenu = (u, business) => canSeeSupplierOrders(u) && business?.features?.productKinds === true;

/** Admins and staff who raise purchase orders. */
export const canActSupplierOrders = (u) => Boolean(u && (u.isAdmin || u.raiseLpo));
