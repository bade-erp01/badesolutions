"use client";

// PDF downloads for the merchant portal (jsPDF + autotable, loaded only when a download starts).
// Every report shares one layout: business + merchant header, period/filters, tables, and a
// footer with page numbers and "Powered by BADE".

const INK = [17, 24, 39];
const MUTED = [107, 114, 128];
const LINE = [229, 231, 235];
const SOFT = [249, 250, 251];

const LEVEL = { ok: "In stock", low: "Running low", critical: "Very low", out: "Out of stock" };
const DELIVERY = { not_assigned: "Awaiting delivery", assigned: "Assigned", out: "Out for delivery", delivered: "Delivered", failed: "Not delivered" };
const STATE = { awaiting_merchant: "Waiting for you", awaiting_business: "Waiting for the business", accepted: "Accepted", declined: "Declined", withdrawn: "Withdrawn" };

export const qty = ({ cartons = 0, pieces = 0 } = {}) => [cartons ? `${cartons} ctn` : "", pieces ? `${pieces} pcs` : ""].filter(Boolean).join(" + ") || "0";
const naira = (n) => `NGN ${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "");
const stamp = (d = new Date()) => d.toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const fileSafe = (s) => String(s || "").replace(/[^a-z0-9-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "report";

async function libs() {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  return { jsPDF, autoTable };
}

/** Header block; returns the y where content starts. */
function header(doc, { title, me, lines = [] }) {
  const W = doc.internal.pageSize.getWidth();
  doc.setFillColor(...INK);
  doc.rect(0, 0, W, 4, "F");
  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(...INK);
  doc.text(title, 14, 18);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...MUTED);
  doc.text(`${me?.merchant?.name || ""}  ·  supplying ${me?.business?.name || ""}`, 14, 24);
  let y = 30;
  for (const l of lines.filter(Boolean)) {
    doc.text(l, 14, y);
    y += 5;
  }
  doc.text(`Generated ${stamp()}`, W - 14, 18, { align: "right" });
  doc.setDrawColor(...LINE);
  doc.line(14, y, W - 14, y);
  return y + 6;
}

function table(doc, autoTable, { startY, head, body, columnStyles = {}, foot }) {
  autoTable(doc, {
    startY,
    head: [head],
    body,
    foot: foot ? [foot] : undefined,
    theme: "grid",
    margin: { left: 14, right: 14, bottom: 18 },
    styles: { font: "helvetica", fontSize: 8, cellPadding: 2, lineColor: LINE, lineWidth: 0.1, textColor: INK, overflow: "linebreak" },
    headStyles: { fillColor: INK, textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: SOFT, textColor: INK, fontStyle: "bold" },
    alternateRowStyles: { fillColor: SOFT },
    columnStyles,
  });
  return doc.lastAutoTable.finalY + 8;
}

function sectionTitle(doc, text, y) {
  if (y > doc.internal.pageSize.getHeight() - 40) {
    doc.addPage();
    y = 20;
  }
  doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(...INK);
  doc.text(text, 14, y);
  return y + 4;
}

function finish(doc, filename) {
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...MUTED);
    doc.text("Merchant portal · Powered by BADE (badesolutions.com.ng)", 14, H - 8);
    doc.text(`Page ${i} of ${pages}`, W - 14, H - 8, { align: "right" });
  }
  doc.save(`${fileSafe(filename)}.pdf`);
}

/** Sales dump: summary by product, then every invoice line (quantities only). */
export async function salesDumpPdf(data, me) {
  const { jsPDF, autoTable } = await libs();
  const doc = new jsPDF({ orientation: "landscape" });
  let y = header(doc, {
    title: "Sales dump",
    me,
    lines: [
      `Period: ${day(data.from)} to ${day(data.to)}${data.warehouse ? `  ·  Warehouse: ${data.warehouse.name}` : "  ·  All warehouses"}`,
      `${data.totals.invoices} invoices  ·  ${data.totals.lines} lines  ·  ${data.totals.products} products${data.capped ? "  ·  (first 10,000 invoices only: narrow the dates)" : ""}`,
    ],
  });
  y = sectionTitle(doc, "Summary by product", y);
  y = table(doc, autoTable, {
    startY: y,
    head: ["#", "Product", "Quantity sold", "Invoices"],
    body: data.products.map((p, i) => [i + 1, p.product, qty(p), p.invoices]),
    columnStyles: { 0: { cellWidth: 10 }, 2: { halign: "right" }, 3: { halign: "right", cellWidth: 22 } },
  });
  y = sectionTitle(doc, "Invoice lines", y);
  table(doc, autoTable, {
    startY: y,
    head: ["Date", "Invoice", "Warehouse", "Customer", "Product", "Quantity", "Delivery"],
    body: data.rows.map((r) => [day(r.date), r.ref, r.warehouse, r.customer, r.product, qty(r), DELIVERY[r.delivery] || r.delivery]),
    columnStyles: { 0: { cellWidth: 24 }, 5: { halign: "right" } },
  });
  finish(doc, `sales-dump-${data.from}-to-${data.to}`);
}

/** Inventory: products with total, level, last 30 days' sales, then stock per warehouse. */
export async function inventoryPdf(data, me) {
  const { jsPDF, autoTable } = await libs();
  const doc = new jsPDF();
  const filter = [data.warehouse ? `Warehouse: ${data.warehouse.name}` : "All warehouses", data.level === "low" ? "Running low only" : data.level === "out" ? "Out of stock only" : ""].filter(Boolean).join("  ·  ");
  let y = header(doc, {
    title: "Inventory",
    me,
    lines: [filter, `${data.totals.products} products  ·  ${data.totals.low} running low  ·  ${data.totals.out} out of stock`],
  });
  y = table(doc, autoTable, {
    startY: y,
    head: ["#", "Product", "In stock", "Level", "Sold (30 days)"],
    body: data.items.map((p, i) => [i + 1, `${p.name}${p.piecesPerCarton > 1 ? `\n${p.piecesPerCarton} pcs per carton` : ""}`, qty(p.total), LEVEL[p.level] || p.level, qty(p.sold30Days)]),
    columnStyles: { 0: { cellWidth: 10 }, 2: { halign: "right" }, 4: { halign: "right" } },
  });
  const perWarehouse = data.items.flatMap((p) => p.warehouses.map((w) => [p.name, w.name, qty(w), LEVEL[w.level] || w.level]));
  if (perWarehouse.length) {
    y = sectionTitle(doc, "Stock per warehouse", y);
    table(doc, autoTable, { startY: y, head: ["Product", "Warehouse", "In stock", "Level"], body: perWarehouse, columnStyles: { 2: { halign: "right" } } });
  }
  finish(doc, `inventory-${new Date().toISOString().slice(0, 10)}`);
}

/** One invoice: the merchant's lines and the delivery (with proof details). */
export async function invoicePdf(inv, me) {
  const { jsPDF, autoTable } = await libs();
  const doc = new jsPDF();
  const d = inv.delivery || {};
  let y = header(doc, {
    title: `Invoice ${inv.ref}`,
    me,
    lines: [`Date: ${day(inv.date)}  ·  Warehouse: ${inv.warehouseName}`, `Customer: ${inv.customerName}`],
  });
  y = table(doc, autoTable, {
    startY: y,
    head: ["#", "Product", "Quantity"],
    body: (inv.lines || []).map((l, i) => [i + 1, l.product, qty(l)]),
    columnStyles: { 0: { cellWidth: 10 }, 2: { halign: "right", cellWidth: 40 } },
  });
  y = sectionTitle(doc, "Delivery", y);
  const rows = [
    ["Status", DELIVERY[d.status] || d.status || "Awaiting delivery"],
    d.agentName && ["Delivery person", d.agentName],
    d.assignedAt && ["Assigned", stamp(new Date(d.assignedAt))],
    d.startedAt && ["Out for delivery", stamp(new Date(d.startedAt))],
    d.deliveredAt && ["Delivered", stamp(new Date(d.deliveredAt))],
    d.failedAt && ["Not delivered", stamp(new Date(d.failedAt))],
    d.failReason && ["Reason", d.failReason],
    d.proof?.location && ["Location", `${Number(d.proof.location.lat).toFixed(5)}, ${Number(d.proof.location.lng).toFixed(5)}${d.proof.location.accuracy ? ` (±${Math.round(d.proof.location.accuracy)} m)` : ""}`],
    d.proof?.photoUrl && ["Photo", d.proof.photoUrl],
    d.proof?.signatureUrl && ["Signature", d.proof.signatureUrl],
  ].filter(Boolean);
  table(doc, autoTable, { startY: y, head: ["", ""], body: rows, columnStyles: { 0: { cellWidth: 40, fontStyle: "bold" } } });
  finish(doc, `invoice-${inv.ref}`);
}

/** One purchase order / request between the merchant and the business. */
export async function purchaseOrderPdf(order, me) {
  const { jsPDF, autoTable } = await libs();
  const doc = new jsPDF();
  let y = header(doc, {
    title: `${order.origin === "merchant" ? "Purchase order" : "Purchase request"} ${order.ref}`,
    me,
    lines: [
      `Status: ${STATE[order.state] || order.state}  ·  Deliver to: ${order.warehouse?.name || ""}`,
      `${order.origin === "merchant" ? "Sent by you" : `Sent by ${order.sentBy || "the business"}`} on ${stamp(new Date(order.sentAt))}`,
      order.note && `Note: ${order.note}`,
      order.reply && `Your reply: ${order.reply}`,
      order.declineReason && `Decline reason: ${order.declineReason}`,
    ],
  });
  table(doc, autoTable, {
    startY: y,
    head: ["#", "Product", "Quantity", "Price per carton", "Total"],
    body: (order.lines || []).map((l, i) => [i + 1, l.name, qty(l), naira(l.price), naira(l.total)]),
    foot: ["", "Total", "", "", naira(order.total)],
    columnStyles: { 0: { cellWidth: 10 }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
  });
  finish(doc, `${order.origin === "merchant" ? "purchase-order" : "purchase-request"}-${order.ref}`);
}

/** Purchase dump: what the business bought from the merchant and posted to its warehouses. */
export async function purchaseDumpPdf(data, me) {
  const { jsPDF, autoTable } = await libs();
  const doc = new jsPDF({ orientation: "landscape" });
  let y = header(doc, {
    title: "Purchase dump",
    me,
    lines: [
      `Purchase orders posted to the warehouse · ${day(data.from)} to ${day(data.to)}${data.warehouse ? `  ·  Warehouse: ${data.warehouse.name}` : "  ·  All warehouses"}`,
      `${data.totals.orders} purchase orders  ·  ${data.totals.lines} lines  ·  total ${naira(data.totals.value)}${data.capped ? "  ·  (first 10,000 orders only: narrow the dates)" : ""}`,
    ],
  });
  y = sectionTitle(doc, "Summary by product", y);
  y = table(doc, autoTable, {
    startY: y,
    head: ["#", "Product", "Quantity", "Purchase orders", "Value"],
    body: data.products.map((p, i) => [i + 1, p.product, qty(p), p.orders, naira(p.value)]),
    foot: ["", "Total", "", data.totals.orders, naira(data.totals.value)],
    columnStyles: { 0: { cellWidth: 10 }, 2: { halign: "right" }, 3: { halign: "right", cellWidth: 32 }, 4: { halign: "right" } },
  });
  y = sectionTitle(doc, "Purchase order lines", y);
  table(doc, autoTable, {
    startY: y,
    head: ["Date", "Purchase order", "Warehouse", "Product", "Quantity", "Price per carton", "Total", "Batch", "Expiry"],
    body: data.rows.map((r) => [day(r.date), r.ref, r.warehouse, r.product, qty(r), naira(r.price), naira(r.total), r.batch, r.expiry]),
    columnStyles: { 0: { cellWidth: 24 }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
  });
  finish(doc, `purchase-dump-${data.from}-to-${data.to}`);
}
