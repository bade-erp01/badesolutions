"use client";

import React, { useState } from "react";
import Image from "next/image";
import moment from "moment";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import {
  TrashIcon,
  KeyIcon,
  CheckBadgeIcon,
  PencilIcon,
  PaperClipIcon,
  ArrowTrendingUpIcon,
  PrinterIcon,
  ArrowUturnLeftIcon,
  DocumentDuplicateIcon,
} from "@heroicons/react/24/solid";
import { Loader2 } from "lucide-react";

import {
  ErrorMessage,
  SuccessToast,
  plsWait,
} from "../../../../../../../Functions/Mics";
import {
  totalInWords,
} from "../../../../../../../Functions/Functions";
import api from "@/lib/api";
import { askFor, closeWait, confirm, notice } from "@/lib/feedback";
import useLineSaver from "@/lib/useLineSaver";
import useIsPhone from "@/lib/useIsPhone";
import PurchasePhone from "./PurchasePhone";
import BillComments from "@/app/Components/BillComments";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { safeUrl } from "@/lib/security/safeUrl";
import { businessCurrency } from "@/lib/currency";

// ──────────────────────────────────────────────
// PDF helpers
// ──────────────────────────────────────────────
const PDF_BRAND = [15, 76, 92]; // deep teal
const PDF_INK = [33, 37, 41];
const PDF_MUTED = [108, 117, 125];
const PDF_LINE = [222, 226, 230];
const PDF_TINT = [243, 247, 248];

const money = (n) =>
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// jsPDF's built-in fonts cannot draw symbols such as ₦, so the PDF uses the
// currency code (or an ASCII symbol like $) instead.
const pdfCurrency = (currency) => {
  const c = currency || {};
  const code = c.code || c.Code || c.cc || c.currencyCode;
  if (code) return String(code).toUpperCase();
  if (c.Symbol && /^[\x20-\x7E]+$/.test(c.Symbol)) return c.Symbol;
  return "NGN";
};

const STATUS_STAMP = {
  draft: { text: "DRAFT", color: [173, 181, 189] },
  pending: { text: "PENDING", color: [173, 181, 189] },
  reversed: { text: "REVERSED", color: [220, 53, 69] },
  "declined by storekeeper": { text: "DECLINED", color: [220, 53, 69] },
};

export default function DraftPurchasePage({
  user,
  Business,
  customer,
  bill,
  products,
  Whouse,
}) {
  const [Singlebill, setsingleBill] = useState(bill);
  const [cust] = useState(customer);
  const [productList] = useState(products);
  const [updatingLineId, setUpdatingLineId] = useState(null);
  const currency = businessCurrency(Business);
  const isPhone = useIsPhone(); // phones get the Sales Portal's design (PurchasePhone.js)

  // line changes and product adds save in the background, a spinner on the line (src/lib/useLineSaver.js);
  // updatingLineId is now only a line being removed. While anything is saving, the action buttons are off.
  const lines = useLineSaver({
    doc: Singlebill,
    setDoc: setsingleBill,
    fields: { Qty: "Qty", Pcs: "pcs", BatchNo: "BatchNo", ExpDate: "ExpDate" },
    numbers: ["Qty", "Pcs"],
    save: async (lineId, changes) => {
      const res = await api.patch(`/api/PurchaseOrder/Line`, { id: Singlebill._id, lineId, changes });
      if (!res.ok) throw new Error(res.data?.error || res.error || "Update failed");
      return res.data;
    },
  });
  const isUpdatingAnyLine = lines.busy || Boolean(updatingLineId);

  closeWait();
  const router = useRouter();
  const params = useParams();

  // ──────────────────────────────────────────────
  // Upload helpers
  // ──────────────────────────────────────────────
  const processAndUploadFile = async (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const img = new window.Image();
          img.onload = async () => {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            const maxWidth = 800;
            const maxHeight = 600;
            let { width, height } = img;

            if (width > height) {
              if (width > maxWidth) {
                height *= maxWidth / width;
                width = maxWidth;
              }
            } else {
              if (height > maxHeight) {
                width *= maxHeight / height;
                height = maxHeight;
              }
            }

            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);

            const resizedImage = canvas.toDataURL("image/jpeg", 0.7);

            const request = await api.post(
              `/api/attachement?po=${bill._id}`,
              { image: resizedImage }
            );

            const response = request.data || {};
            resolve({ success: !!response.message });
          };
          img.src = e.target.result;
        } catch {
          resolve({ success: false });
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const uploadLPOFile = async () => {
    try {
      const picked = await askFor({
        title: "Select Files",
        confirmText: "OK",
        fields: [{ name: "files", type: "file", accept: "image/*", multiple: true }],
        validate: ({ files }) => {
          const maxSize = 1024 * 1024;

          for (const file of files) {
            if (file.size > maxSize) {
              return `File "${file.name}" exceeds 1MB limit.`;
            }
            if (file.type === "application/pdf") {
              return `PDF files are not allowed: "${file.name}".`;
            }
          }
          return undefined;
        },
      });
      const files = picked?.files;

      if (files && files.length > 0) {
        plsWait("Uploading...");
        const uploadPromises = Array.from(files).map((file) =>
          processAndUploadFile(file)
        );
        const results = await Promise.all(uploadPromises);

        const successfulUploads = results.filter((r) => r.success).length;
        const failedUploads = results.filter((r) => !r.success).length;

        notice({
          title: "Upload Results",
          content: (
            <>
              Successfully uploaded {successfulUploads} file(s).
              <br />
              Failed to upload {failedUploads} file(s).
            </>
          ),
          icon: successfulUploads > 0 ? "success" : "warning",
          closeText: "OK",
        });
      }
    } catch (error) {
      ErrorMessage("Error uploading file:", error);
    }
  };

  // ──────────────────────────────────────────────
  // API handlers
  // ──────────────────────────────────────────────
  const handleProductSelection = (productId) => {
    if (!productId) return;
    const cleanedProducts = productList.find(
      (product) =>
        product?.item?.ACDcode === productId || product?.item?.ADCcode === productId
    );
    if (!cleanedProducts) {
      ErrorMessage("Product not found");
      return;
    }
    lines.add({
      code: productId,
      label: cleanedProducts.item?.Name || productId,
      request: async () => {
        const res = await api.put(
          `/api/VendorProduct/lpo?product=${cleanedProducts.storeId}&po=${bill._id}&fast=1`
        );
        if (!res.ok || !res.data?.line) throw new Error(res.data?.error || res.error || "The product could not be added.");
        return res.data.line;
      },
    });
  };

  const removeLineItem = async (id) => {
    if (isUpdatingAnyLine) return;

    try {
      setUpdatingLineId(id);
      plsWait("Removing product from cart");

      const url = `/api/RemoveLinePo?po=${bill._id}&items=${encodeURIComponent(id)}`;
      const response = await api.del(url);

      const data = response.data || { error: response.error };
      if (data.message) {
        SuccessToast(data.message);
        if (data.updatedInvoice) {
          setsingleBill(data.updatedInvoice);
        } else {
          setsingleBill((prev) => ({
            ...prev,
            orders: prev.orders.filter((o) => o._id !== id),
            grandTotal: prev.orders
              .filter((o) => o._id !== id)
              .reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0),
          }));
        }
      } else {
        throw new Error(data.error || "Unknown error occurred");
      }
    } catch (error) {
      ErrorMessage(error.message || "Network error");
    } finally {
      setUpdatingLineId(null);
    }
  };

  const DeleteDraftPo = async (id) => {
    if (isUpdatingAnyLine) return;

    try {
      const ok = await confirm({
        title: "Are you sure?",
        text: "You won't be able to revert this!",
        icon: "warning",
        confirmText: "Yes, delete it!",
        danger: true,
      });

      if (!ok) return;

      plsWait("");
      const url = `/api/Vendor/Bill/${encodeURIComponent(id)}`;
      const response = await api.del(url);

      const data = response.data || { error: response.error };
      if (data.message) {
        SuccessToast(data.message);
        setTimeout(() => {
          router.push(`/${params.auth}/V4/vendor/vendor`);
        }, 2000);
      } else {
        throw new Error(data.error || "Something went wrong");
      }
    } catch (error) {
      ErrorMessage(error.message || "Network error");
    }
  };

  // ──────────────────────────────────────────────
  // LINE ITEM UPDATE – loader + live UI update
  // ──────────────────────────────────────────────
  const handleQtyChange = (newQty, lineId, field) => {
    if (updatingLineId === lineId) return; // being removed
    lines.change(lineId, field, newQty);
  };

  const updateRFP = async (status) => {
    if (isUpdatingAnyLine) return;

    try {
      const ok = await confirm({
        title: "Are you sure?",
        text: "Do you want to proceed with updating this Request for Purchase?",
        icon: "question",
        confirmText: "Yes, update it!",
        cancelText: "Cancel",
      });

      if (!ok) return;

      plsWait("Updating Request for Purchase");
      const url = `/api/VendorBillPost?po=${Singlebill._id}&user=${encodeURIComponent(
        `${user.firstName} ${user.lastName}`
      )}`;

      const response = await api.patch(url, { status }, {
        headers: {
          "idempotency-key": `${status}-${Singlebill._id}`,
        },
      });

      const data = response.data || { error: response.error };
      if (data.message) {
        SuccessToast(data.message);
        if (data.updatedInvoice) {
          setsingleBill(data.updatedInvoice);
        } else {
          window.location.reload();
        }
      } else {
        throw new Error(data.error || "Update failed");
      }
    } catch (error) {
      ErrorMessage(error.message || "Network error");
    }
  };

  const LockRFP = async (payload) => {
    if (isUpdatingAnyLine) return;

    try {
      const ok = await confirm({
        title: "Are you sure?",
        text: "Do you want to proceed with updating this Request for Purchase?",
        icon: "question",
        confirmText: "Yes, update it!",
        cancelText: "Cancel",
      });

      if (!ok) return;

      plsWait("Updating Request for Purchase");
      const url = `/api/VendorBillPost?po=${Singlebill._id}&user=${encodeURIComponent(
        `${user.firstName} ${user.lastName}`
      )}`;

      const response = await api.patch(url, payload);

      const data = response.data || { error: response.error };
      if (data.message) {
        SuccessToast(data.message);
        if (data.updatedInvoice) {
          setsingleBill(data.updatedInvoice);
        } else {
          window.location.reload();
        }
      } else {
        throw new Error(data.error || "Update failed");
      }
    } catch (error) {
      ErrorMessage(error.message || "Network error");
    }
  };

  // Admin only: undo a purchase posted to the warehouse (stock, vendor balance, journal)
  const reversePO = async () => {
    if (isUpdatingAnyLine || !user.isAdmin) return;

    const answer = await askFor({
      title: "Reverse this purchase?",
      content: (
        <>
          This removes every product on <b>{Singlebill.billReferenceNo}</b> from the warehouse, reduces the vendor&apos;s balance by{" "}
          <b>
            {currency.Symbol}
            {money(Singlebill.grandTotal)}
          </b>{" "}
          and reverses the purchase journal.
          <br />
          <br />
          It cannot be posted again afterwards.
        </>
      ),
      icon: "warning",
      fields: [
        {
          name: "reason",
          type: "textarea",
          label: "Reason for reversal",
          placeholder: "e.g. wrong quantities received",
        },
      ],
      validate: (values) => (!values.reason ? "Please give a reason" : undefined),
      danger: true,
      confirmText: "Yes, reverse it",
      cancelText: "Cancel",
    });

    if (!answer) return;
    const reason = answer.reason;

    try {
      plsWait("Reversing purchase");
      const response = await api.patch(
        `/api/purchase/${encodeURIComponent(Singlebill._id)}/reverse`,
        { reason: reason.trim() },
        {
          headers: {
            "idempotency-key": `reverse-${Singlebill._id}-${crypto.randomUUID()}`,
          },
        }
      );

      const data = response.data || { error: response.error };
      if (response.ok && data.message) {
        SuccessToast(`${Singlebill.billReferenceNo} reversed`);
        setTimeout(() => window.location.reload(), 1500);
      } else {
        throw new Error(data.error || "Reversal failed");
      }
    } catch (error) {
      ErrorMessage(error.message || "Network error");
    }
  };

  // Only a reversed purchase can be duplicated: a new Draft with the same vendor,
  // warehouse and lines, under its own reference number.
  const canDuplicate = Boolean(user.isAdmin || user.raiseLpo);
  const duplicatePO = async () => {
    if (isUpdatingAnyLine || !canDuplicate || Singlebill.status !== "Reversed") return;

    const answer = await askFor({
      title: "Duplicate this purchase?",
      content: (
        <p>
          A new draft is made from <b>{Singlebill.billReferenceNo}</b> with the same vendor, warehouse and products, at today&apos;s buying prices. Nothing is posted until it is approved.
        </p>
      ),
      icon: "question",
      fields: [
        { name: "refNo", label: "New reference number", maxLength: 60, placeholder: "e.g. 1024" },
        { name: "recievedDate", label: "Date", type: "date", value: moment().format("YYYY-MM-DD") },
      ],
      validate: ({ refNo, recievedDate }) => {
        if (!refNo) return "Please give the new reference number";
        if (!recievedDate) return "Please choose a date";
        return undefined;
      },
      confirmText: "Duplicate",
      cancelText: "Cancel",
    });

    if (!answer) return;
    const form = { refNo: answer.refNo, recievedDate: answer.recievedDate };

    try {
      plsWait("Duplicating purchase");
      const response = await api.post(
        `/api/purchase/${encodeURIComponent(Singlebill._id)}/duplicate`,
        form,
        {
          headers: {
            "idempotency-key": `duplicate-${Singlebill._id}-${crypto.randomUUID()}`,
          },
        }
      );

      const data = response.data || { error: response.error };
      if (!response.ok || !data.newPurchase) {
        throw new Error(data.error || "The purchase could not be duplicated");
      }

      const target = `/${params.auth}/V4/purchase/purchase/${data.newPurchase}`;
      if (Array.isArray(data.skipped) && data.skipped.length) {
        await notice({
          title: `${data.billReferenceNo} created`,
          content: (
            <>
              These products were left out:
              <br />
              <br />
              {data.skipped.map((s, i) => (
                <React.Fragment key={i}>
                  {i > 0 ? <br /> : null}
                  {String(s ?? "")}
                </React.Fragment>
              ))}
            </>
          ),
          icon: "warning",
          closeText: "Open the draft",
        });
      } else {
        SuccessToast(`${data.billReferenceNo} created as a draft`);
      }
      // a full load: this page keeps the order it was opened with in state
      window.location.assign(target);
    } catch (error) {
      ErrorMessage(error.message || "Network error");
    }
  };

  // ──────────────────────────────────────────────
  // PDF generation
  // ──────────────────────────────────────────────

  // Loads an image and returns it as a PNG data URL with its natural size,
  // so the logo can be scaled without distortion.
  const loadImageAsDataURL = (src) =>
    new Promise((resolve, reject) => {
      const img = new window.Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        canvas.getContext("2d").drawImage(img, 0, 0);
        resolve({ dataUrl: canvas.toDataURL("image/png"), width: img.width, height: img.height });
      };
      img.onerror = () => reject(new Error("Image loading failed"));
      img.src = src;
    });

  const generatePdf = async ({ business = Business, bill = Singlebill } = {}) => {
    if (isUpdatingAnyLine) return;

    try {
      plsWait("Preparing your purchase order ⌛...");

      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 14;
      const contentWidth = pageWidth - margin * 2;
      const cur = pdfCurrency(businessCurrency(business));
      const vendor = cust || (typeof bill.Vendor === "object" ? bill.Vendor : {}) || {};
      const statusKey = String(bill.status || "").toLowerCase();
      const stamp = STATUS_STAMP[statusKey];
      const generatedBy = `${user.firstName || ""} ${user.lastName || ""}`.trim();

      // ── Header band ───────────────────────────
      doc.setFillColor(...PDF_BRAND);
      doc.rect(0, 0, pageWidth, 4, "F");

      let logoBottom = 12;
      if (business.companyLogo) {
        try {
          const logo = await loadImageAsDataURL(business.companyLogo);
          const maxW = 32;
          const maxH = 22;
          const scale = Math.min(maxW / logo.width, maxH / logo.height);
          const w = logo.width * scale;
          const h = logo.height * scale;
          doc.addImage(logo.dataUrl, "PNG", margin, 10, w, h);
          logoBottom = 10 + h;
        } catch {
          console.warn("Logo failed to load");
        }
      }

      // Company details (right)
      doc.setTextColor(...PDF_INK).setFont("helvetica", "bold").setFontSize(14);
      doc.text(business.companyName || "", pageWidth - margin, 14, { align: "right" });
      doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...PDF_MUTED);
      const companyLines = [
        [business.shopAddress || business.Address, business.companyCity || business.CompanyCity, business.companyState]
          .filter(Boolean)
          .join(", "),
        [business.Tel && `Tel: ${business.Tel}`, business.email].filter(Boolean).join("   |   "),
      ].filter(Boolean);
      companyLines.forEach((line, i) => {
        doc.text(line, pageWidth - margin, 19.5 + i * 4.5, { align: "right" });
      });

      // Title
      let y = Math.max(logoBottom, 19.5 + companyLines.length * 4.5) + 8;
      doc.setDrawColor(...PDF_LINE).setLineWidth(0.3);
      doc.line(margin, y - 4, pageWidth - margin, y - 4);
      doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(...PDF_BRAND);
      doc.text("PURCHASE ORDER", margin, y + 5);

      // Document meta (right of title)
      autoTable(doc, {
        startY: y - 1,
        margin: { left: pageWidth - margin - 72 },
        tableWidth: 72,
        theme: "plain",
        body: [
          ["PO Number", bill.billReferenceNo || "—"],
          ["Date", bill.recievedDate ? moment(bill.recievedDate).format("DD MMM YYYY") : "—"],
          ["Status", String(bill.status || "—").toUpperCase()],
        ],
        styles: { fontSize: 8.5, cellPadding: { top: 0.8, bottom: 0.8, left: 2, right: 0 }, textColor: PDF_INK },
        columnStyles: {
          0: { fontStyle: "bold", textColor: PDF_MUTED, cellWidth: 26 },
          1: { halign: "right", fontStyle: "bold" },
        },
      });
      y = Math.max(doc.lastAutoTable.finalY, y + 8) + 6;

      // ── Supplier / Deliver-to boxes ───────────
      const boxGap = 6;
      const boxW = (contentWidth - boxGap) / 2;
      const boxes = [
        {
          title: "SUPPLIER",
          lines: [
            [String(vendor.Name || vendor.NAME || "—").toUpperCase(), true],
            [vendor.Address || vendor.address, false],
            [vendor.vendor_tel && `Tel: ${vendor.vendor_tel}`, false],
            [vendor.email && `Email: ${vendor.email}`, false],
          ],
        },
        {
          title: "DELIVER TO",
          lines: [
            [String(Whouse?.WHName || "—").toUpperCase(), true],
            [business.companyName, false],
            [[Whouse?.Address || Whouse?.address, Whouse?.City].filter(Boolean).join(", "), false],
            [business.Tel && `Tel: ${business.Tel}`, false],
          ],
        },
      ];
      const boxH = 30;
      boxes.forEach((box, i) => {
        const x = margin + i * (boxW + boxGap);
        doc.setFillColor(...PDF_TINT).setDrawColor(...PDF_LINE);
        doc.roundedRect(x, y, boxW, boxH, 1.5, 1.5, "FD");
        doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...PDF_BRAND);
        doc.text(box.title, x + 4, y + 6);
        let ly = y + 12;
        box.lines
          .filter(([text]) => text)
          .forEach(([text, bold]) => {
            doc.setFont("helvetica", bold ? "bold" : "normal")
              .setFontSize(bold ? 10 : 8.5)
              .setTextColor(...(bold ? PDF_INK : PDF_MUTED));
            const wrapped = doc.splitTextToSize(String(text), boxW - 8).slice(0, 2);
            doc.text(wrapped, x + 4, ly);
            ly += wrapped.length * (bold ? 5 : 4.2);
          });
      });
      y += boxH + 8;

      // ── Line items ────────────────────────────
      const orders = bill.orders || [];
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin, top: 18, bottom: 22 },
        head: [["#", "Description", "Code", "Batch", "Expiry", "Case", "Pcs", `Unit Price (${cur})`, `Amount (${cur})`]],
        body: orders.map((ord, i) => [
          i + 1,
          String(ord.item?.productName || "").trim(),
          ord.item?.ADCcode || ord.item?.ACDcode || "—",
          ord.BatchNo || "—",
          ord.ExpDate ? moment(ord.ExpDate).format("DD/MM/YYYY") : "—",
          Number(ord.Qty || 0).toLocaleString(),
          Number(ord.pcs || 0).toLocaleString(),
          money(ord.buyingPrice),
          money(ord.total),
        ]),
        foot: [[
          "",
          `${orders.length} item${orders.length === 1 ? "" : "s"}`,
          "",
          "",
          "",
          orders.reduce((s, o) => s + Number(o.Qty || 0), 0).toLocaleString(),
          orders.reduce((s, o) => s + Number(o.pcs || 0), 0).toLocaleString(),
          "",
          money(orders.reduce((s, o) => s + Number(o.total || 0), 0)),
        ]],
        theme: "striped",
        showFoot: "lastPage",
        styles: { fontSize: 8, cellPadding: 2, textColor: PDF_INK, lineColor: PDF_LINE, lineWidth: 0.1, valign: "middle" },
        headStyles: { fillColor: PDF_BRAND, textColor: 255, fontStyle: "bold", fontSize: 7.5 },
        footStyles: { fillColor: [233, 236, 239], textColor: PDF_INK, fontStyle: "bold" },
        alternateRowStyles: { fillColor: [250, 251, 252] },
        columnStyles: {
          0: { halign: "center", cellWidth: 8 },
          1: { cellWidth: "auto" },
          2: { cellWidth: 20 },
          3: { cellWidth: 18 },
          4: { halign: "center", cellWidth: 19 },
          5: { halign: "right", cellWidth: 12 },
          6: { halign: "right", cellWidth: 10 },
          7: { halign: "right", cellWidth: 24 },
          8: { halign: "right", cellWidth: 27 },
        },
        didParseCell: (data) => {
          if (data.section === "head" && data.column.index >= 5) data.cell.styles.halign = "right";
          if (data.section === "head" && data.column.index === 4) data.cell.styles.halign = "center";
        },
      });
      y = doc.lastAutoTable.finalY + 6;

      // keep the totals + words + remarks block together
      const ensureSpace = (needed) => {
        if (y + needed > pageHeight - 24) {
          doc.addPage();
          y = 20;
        }
      };

      // ── Totals ────────────────────────────────
      ensureSpace(40);
      const discount = Number(bill.discount || 0);
      const shipping = Number(bill.shippingFee || 0);
      const lineTotal = orders.reduce((s, o) => s + Number(o.total || 0), 0);
      const totalsRows = [
        ["Subtotal", money(bill.subTotal || lineTotal)],
        ...(discount ? [["Discount", `- ${money(discount)}`]] : []),
        ...(Number(bill.taxRate) > 0 ? [[`VAT${Number(bill.vatRate) ? ` (${Number(bill.vatRate)}%)` : ""}`, money(bill.taxRate)]] : []),
        ["Shipping & Offloading", money(shipping)],
      ];
      autoTable(doc, {
        startY: y,
        margin: { left: pageWidth - margin - 80 },
        tableWidth: 80,
        theme: "plain",
        body: totalsRows,
        foot: [[`TOTAL (${cur})`, money(bill.grandTotal)]],
        styles: { fontSize: 9, cellPadding: { top: 1.5, bottom: 1.5, left: 3, right: 3 }, textColor: PDF_INK },
        columnStyles: { 0: { textColor: PDF_MUTED }, 1: { halign: "right" } },
        footStyles: { fillColor: PDF_BRAND, textColor: 255, fontStyle: "bold", fontSize: 10.5 },
        didParseCell: (data) => {
          if (data.section === "foot" && data.column.index === 1) data.cell.styles.halign = "right";
        },
      });
      const totalsBottom = doc.lastAutoTable.finalY;

      // Amount in words (left of totals)
      doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...PDF_BRAND);
      doc.text("AMOUNT IN WORDS", margin, y + 4);
      doc.setFont("helvetica", "italic").setFontSize(9).setTextColor(...PDF_INK);
      const words = doc.splitTextToSize(
        String(totalInWords(bill.grandTotal, businessCurrency(business)) || ""),
        contentWidth - 90
      );
      doc.text(words, margin, y + 9.5);
      y = Math.max(totalsBottom, y + 9.5 + words.length * 4.2) + 8;

      // ── Remarks / reversal note ───────────────
      const notes = [];
      if (bill.Remarks) notes.push(["REMARKS", bill.Remarks]);
      if (statusKey === "reversed") {
        notes.push([
          "REVERSAL",
          `Reversed${bill.reversedAt ? ` on ${moment(bill.reversedAt).format("DD MMM YYYY, HH:mm")}` : ""}.${bill.reversalReason ? ` Reason: ${bill.reversalReason}` : ""} Stock, vendor balance and the purchase journal have been reversed.`,
        ]);
      }
      notes.forEach(([label, text]) => {
        const lines = doc.splitTextToSize(String(text), contentWidth - 8);
        const h = 9 + lines.length * 4.2;
        ensureSpace(h + 4);
        const danger = label === "REVERSAL";
        doc.setFillColor(...(danger ? [253, 236, 238] : PDF_TINT)).setDrawColor(...(danger ? [245, 194, 199] : PDF_LINE));
        doc.roundedRect(margin, y, contentWidth, h, 1.5, 1.5, "FD");
        doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...(danger ? [176, 42, 55] : PDF_BRAND));
        doc.text(label, margin + 4, y + 5);
        doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...PDF_INK);
        doc.text(lines, margin + 4, y + 10);
        y += h + 5;
      });

      // ── Signatures ────────────────────────────
      ensureSpace(30);
      y = Math.max(y + 6, 0);
      const sigW = (contentWidth - 2 * 10) / 3;
      ["Prepared by", "Approved by", "Received by (Store)"].forEach((label, i) => {
        const x = margin + i * (sigW + 10);
        doc.setDrawColor(...PDF_MUTED).setLineWidth(0.3);
        doc.line(x, y + 12, x + sigW, y + 12);
        doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...PDF_INK);
        doc.text(label, x, y + 17);
        doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...PDF_MUTED);
        doc.text("Name, signature & date", x, y + 21);
      });

      // ── Every page: stamp, running header, footer ──
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);

        if (stamp) {
          doc.saveGraphicsState();
          doc.setGState(new doc.GState({ opacity: 0.12 }));
          doc.setFont("helvetica", "bold").setFontSize(80).setTextColor(...stamp.color);
          doc.text(stamp.text, pageWidth / 2, pageHeight / 2, { align: "center", angle: 35 });
          doc.restoreGraphicsState();
        }

        if (i > 1) {
          doc.setFillColor(...PDF_BRAND);
          doc.rect(0, 0, pageWidth, 4, "F");
          doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(...PDF_INK);
          doc.text(`Purchase Order ${bill.billReferenceNo || ""}`, margin, 12);
          doc.setFont("helvetica", "normal").setTextColor(...PDF_MUTED);
          doc.text(business.companyName || "", pageWidth - margin, 12, { align: "right" });
        }

        doc.setDrawColor(...PDF_LINE).setLineWidth(0.3);
        doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
        doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...PDF_MUTED);
        doc.text(
          `${bill.billReferenceNo || ""}  ·  Generated ${moment().format("DD MMM YYYY, HH:mm")}${generatedBy ? ` by ${generatedBy}` : ""}`,
          margin,
          pageHeight - 9
        );
        doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 9, { align: "right" });
      }

      // ── Output ────────────────────────────────
      doc.setProperties({
        title: `Purchase Order ${bill.billReferenceNo || ""}`,
        subject: "Purchase Order",
        author: business.companyName || "",
        creator: "B.A.D.E",
      });

      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      const win = window.open(url, "_blank");

      if (win) {
        win.onload = () => {
          closeWait();
          win.print();
        };
        closeWait();
      } else {
        doc.save(`PO-${bill.billReferenceNo || "purchase"}.pdf`);
        closeWait();
      }
    } catch (error) {
      closeWait();
      console.error("Error generating PDF:", error);
      ErrorMessage("Could not generate the PDF");
    }
  };

  const isDraft = Singlebill.status?.toLowerCase() === "draft";
  const isPending = Singlebill.status?.toLowerCase() === "pending";
  const isApproved = Singlebill.status?.toLowerCase() === "approved";
  const isPosted = Singlebill.status === "POSTED TO WAREHOUSE";
  const isReversed = Singlebill.status === "Reversed";

  // Totals on screen. A draft is worked out here as it will be saved when it is sent for approval
  // (goods − discount, plus the vendor's VAT on that); afterwards the saved figures are shown.
  const poLines = (Singlebill.orders || []).reduce((s, o) => s + (parseFloat(o.total) || 0), 0);
  const poVatRate = Math.min(Math.max(Number(Singlebill.vatRate) || 0, 0), 100);
  const poNet = poLines - (Number(Singlebill.discount) || 0);
  const poDraftVat = poNet > 0 ? Math.round(poNet * poVatRate) / 100 : 0;
  const shownSubTotal = isDraft ? poLines : Number(Singlebill.subTotal) || 0;
  const shownVat = isDraft ? poDraftVat : Number(Singlebill.taxRate) || 0;
  const shownTotal = isDraft ? Math.round((poNet + poDraftVat) * 100) / 100 : Number(Singlebill.grandTotal) || 0;

  if (isPhone) {
    // the same handlers and rules as the layout below
    const toAmount = (v) => {
      const val = parseFloat(v);
      return isNaN(val) || val < 0 ? 0 : val;
    };
    return (
      <PurchasePhone
        auth={params.auth}
        user={user}
        Business={Business}
        vendor={cust}
        Whouse={Whouse}
        Singlebill={Singlebill}
        products={productList}
        totalWords={totalInWords(shownTotal, currency)}
        shownSubTotal={shownSubTotal}
        shownVat={shownVat}
        shownTotal={shownTotal}
        vatRate={poVatRate}
        onVat={(v) => setsingleBill({ ...Singlebill, vatRate: Math.min(toAmount(v), 100) })}
        isDraft={isDraft}
        isPending={isPending}
        isApproved={isApproved}
        isPosted={isPosted}
        isReversed={isReversed}
        canDuplicate={canDuplicate}
        savingLines={lines.savingLines}
        adding={lines.adding}
        removingId={updatingLineId}
        busy={isUpdatingAnyLine}
        onAddProduct={handleProductSelection}
        onLineChange={handleQtyChange}
        onRemoveLine={removeLineItem}
        onDiscount={(v) => setsingleBill({ ...Singlebill, discount: toAmount(v) })}
        onShipping={(v) => setsingleBill({ ...Singlebill, shippingFee: toAmount(v) })}
        onRemarks={(v) => setsingleBill({ ...Singlebill, Remarks: v })}
        onLock={() =>
          LockRFP({
            status: "Pending",
            Remarks: Singlebill.Remarks,
            discount: Singlebill.discount,
            shippingFee: Singlebill.shippingFee,
            vatRate: Singlebill.vatRate,
          })
        }
        onUpload={uploadLPOFile}
        onDelete={() => DeleteDraftPo(Singlebill._id)}
        onSetDraft={() => updateRFP("Draft")}
        onApprove={() => updateRFP("approved")}
        onPost={() => updateRFP("POSTED TO WAREHOUSE")}
        onReverse={reversePO}
        onDuplicate={duplicatePO}
        onPrint={() => generatePdf({})}
        onBack={() => router.back()}
      />
    );
  }

  return (
    <div className="w-full sm:px-6 sm:py-10">
      <Card className="border-border shadow-lg bg-card text-card-foreground animate-in fade-in duration-300">
        <CardContent className="p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8">
          {/* Status Badge */}
          <div className="flex items-center justify-between">
            <Badge
              variant={
                isDraft
                  ? "secondary"
                  : isPending
                  ? "outline"
                  : isApproved
                  ? "default"
                  : isReversed
                  ? "destructive"
                  : "secondary"
              }
              className="text-sm px-3 py-1"
            >
              {Singlebill.status}
            </Badge>
          </div>

          {/* Reversal notice */}
          {isReversed && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              This purchase was reversed
              {Singlebill.reversedAt ? ` on ${moment(Singlebill.reversedAt).format("DD MMM YYYY, HH:mm")}` : ""}.
              {Singlebill.reversalReason ? ` Reason: ${Singlebill.reversalReason}` : ""}
            </div>
          )}

          {/* Company + Vendor Info */}
          <div className="flex flex-col lg:flex-row justify-between gap-6 lg:gap-10 border-y border-border py-6">
            <div className="flex items-start gap-4 sm:gap-6">
              {Business.companyLogo && (
                <Image
                  src={Business.companyLogo}
                  width={80}
                  height={80}
                  alt="logo"
                  priority
                  className="rounded-md object-contain shrink-0"
                />
              )}
              <div className="space-y-1 text-sm min-w-0 break-words">
                <h3 className="text-base sm:text-lg font-bold tracking-tight">
                  {Business.companyName}
                </h3>
                <p className="text-muted-foreground font-medium">{Whouse.WHName}</p>
                <p className="text-muted-foreground">{Business.Tel}</p>
                <p className="text-muted-foreground">{Business.Address}</p>
                <p className="text-muted-foreground">{Business.CompanyCity}</p>
                <p className="mt-2 font-semibold text-foreground">
                  {Singlebill.status} / {Singlebill.billReferenceNo}
                </p>
              </div>
            </div>

            <div className="text-left lg:text-right space-y-1 text-sm min-w-0">
              <h3 className="text-lg sm:text-xl font-bold tracking-tight">
                {cust?.Name?.toUpperCase()}
              </h3>
              <p>
                <a
                  href={`tel:${cust.vendor_tel}`}
                  className="text-primary hover:underline"
                >
                  {cust.vendor_tel || "N/A"}
                </a>
              </p>
              <p>
                <a
                  href={`mailto:${cust.email}`}
                  className="text-primary hover:underline"
                >
                  {cust.email || "N/A"}
                </a>
              </p>
              <p className="text-muted-foreground">
                🗓️ {new Date(Singlebill.recievedDate).toLocaleDateString()}
              </p>
            </div>
          </div>

          {/* Action Buttons – all disabled while any line is saving */}
          {lines.busy && (
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" /> Saving changes…
            </p>
          )}
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {user.raiseLpo && isDraft && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isUpdatingAnyLine}
                    onClick={() =>
                      LockRFP({
                        status: "Pending",
                        Remarks: Singlebill.Remarks,
                        discount: Singlebill.discount,
                        shippingFee: Singlebill.shippingFee,
                        vatRate: Singlebill.vatRate,
                      })
                    }
                    className="gap-2"
                  >
                    <KeyIcon className="h-4 w-4" />
                    Lock Request
                  </Button>

                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isUpdatingAnyLine}
                    onClick={uploadLPOFile}
                    className="gap-2"
                  >
                    <PaperClipIcon className="h-4 w-4" />
                    Upload Attachment
                  </Button>

                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={isUpdatingAnyLine}
                    onClick={() => DeleteDraftPo(Singlebill._id)}
                    className="gap-2"
                  >
                    <TrashIcon className="h-4 w-4" />
                    Delete
                  </Button>
                </>
              )}

              {user.allowInternalTransfers && isPending && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isUpdatingAnyLine}
                    onClick={() => updateRFP("Draft")}
                    className="gap-2"
                  >
                    <PencilIcon className="h-4 w-4" />
                    Set to Draft
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    disabled={isUpdatingAnyLine}
                    onClick={() => updateRFP("approved")}
                    className="gap-2"
                  >
                    <CheckBadgeIcon className="h-4 w-4" />
                    Approve
                  </Button>
                </>
              )}

              {user.allowInternalTransfers && isApproved && (
                <Button
                  size="sm"
                  disabled={isUpdatingAnyLine}
                  onClick={() => updateRFP("POSTED TO WAREHOUSE")}
                  className="gap-2 bg-teal-600 hover:bg-teal-500 text-white"
                >
                  <ArrowTrendingUpIcon className="h-4 w-4" />
                  Update Inventory
                </Button>
              )}

              {user.isAdmin && isPosted && (
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={isUpdatingAnyLine}
                  onClick={reversePO}
                  className="gap-2"
                >
                  <ArrowUturnLeftIcon className="h-4 w-4" />
                  Reverse Purchase
                </Button>
              )}

              {canDuplicate && isReversed && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isUpdatingAnyLine}
                  onClick={duplicatePO}
                  className="gap-2"
                >
                  <DocumentDuplicateIcon className="h-4 w-4" />
                  Duplicate
                </Button>
              )}
            </div>

            {!isDraft && (
              <Button
                variant="secondary"
                size="sm"
                disabled={isUpdatingAnyLine}
                onClick={() => generatePdf({})}
                className="gap-2 w-full sm:w-auto"
              >
                <PrinterIcon className="h-4 w-4" />
                Print
              </Button>
            )}
          </div>

          {/* Products Table */}
          <div className="rounded-lg border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="text-center whitespace-nowrap">Product</TableHead>
                    <TableHead className="text-center">Photo</TableHead>
                    <TableHead className="text-center">Code</TableHead>
                    <TableHead className="text-center">Case</TableHead>
                    <TableHead className="text-center">Pcs</TableHead>
                    <TableHead className="text-center">Batch</TableHead>
                    <TableHead className="text-center whitespace-nowrap">Expiry</TableHead>
                    <TableHead className="text-center">Price</TableHead>
                    <TableHead className="text-right whitespace-nowrap">
                      Total ({currency.Symbol})
                    </TableHead>
                    {user.raiseInvoice && isDraft && (
                      <TableHead className="w-10" />
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Singlebill.orders.map((line) => {
                    const isUpdating = updatingLineId === line._id; // being removed
                    const lineSaving = isUpdating || lines.savingLines.has(String(line._id));

                    return (
                      <TableRow
                        key={line._id}
                        className={`hover:bg-muted/40 transition-opacity ${
                          isUpdating ? "opacity-60 pointer-events-none" : ""
                        }`}
                      >
                        <TableCell className="text-center font-medium whitespace-normal break-words min-w-[9rem]">
                          <Link
                            href={`/${params.auth}/V4/inventory/inventory/${line.item._id}`}
                            className="text-primary hover:underline text-xs sm:text-sm"
                          >
                            {line.item.productName}
                          </Link>
                        </TableCell>

                        <TableCell className="text-center">
                          <Image
                            src={line.item.image || line.item.QrCode || "/preview.png"}
                            width={36}
                            height={36}
                            alt="preview"
                            className="rounded-md mx-auto object-cover"
                          />
                        </TableCell>

                        <TableCell className="text-center text-xs">
                          {line?.item?.ADCcode || line?.item?.ACDcode}
                        </TableCell>

                        {/* Case Qty */}
                        <TableCell className="text-center">
                          {isDraft ? (
                            <div className="relative inline-flex items-center justify-center">
                              <Input
                                key={`${line._id}-Qty-${line.Qty}`}
                                type="number"
                                defaultValue={line.Qty}
                                disabled={isUpdating}
                                className="w-16 h-8 text-center text-base md:text-xs"
                                onBlur={(e) => {
                                  const val = parseFloat(e.target.value);
                                  handleQtyChange(
                                    isNaN(val) || val < 0 ? 0 : val,
                                    line._id,
                                    "Qty"
                                  );
                                }}
                              />
                              {isUpdating && (
                                <Loader2 className="absolute h-3.5 w-3.5 animate-spin text-muted-foreground" />
                              )}
                            </div>
                          ) : (
                            <span className="text-xs">{line.Qty}</span>
                          )}
                        </TableCell>

                        {/* Pcs */}
                        <TableCell className="text-center">
                          {Business.subscriptionplan === "Standard" ? (
                            isDraft ? (
                              <div className="relative inline-flex items-center justify-center">
                                <Input
                                  key={`${line._id}-Pcs-${line.pcs || 0}`}
                                  type="number"
                                  defaultValue={line.pcs || 0}
                                  disabled={isUpdating}
                                  className="w-16 h-8 text-center text-base md:text-xs"
                                  onBlur={(e) => {
                                    const val = parseFloat(e.target.value);
                                    handleQtyChange(
                                      isNaN(val) || val < 0 ? 0 : val,
                                      line._id,
                                      "Pcs"
                                    );
                                  }}
                                />
                                {isUpdating && (
                                  <Loader2 className="absolute h-3.5 w-3.5 animate-spin text-muted-foreground" />
                                )}
                              </div>
                            ) : (
                              <span className="text-xs">{line.pcs || 0}</span>
                            )
                          ) : (
                            <span className="text-xs">0</span>
                          )}
                        </TableCell>

                        {/* Batch */}
                        <TableCell className="text-center">
                          {isDraft ? (
                            <Input
                              key={`${line._id}-Batch-${line.BatchNo}`}
                              type="text"
                              defaultValue={line.BatchNo}
                              disabled={isUpdating}
                              className="w-24 h-8 text-center text-base md:text-xs mx-auto"
                              onBlur={(e) =>
                                handleQtyChange(e.target.value.trim(), line._id, "BatchNo")
                              }
                            />
                          ) : (
                            <span className="text-xs">{line.BatchNo}</span>
                          )}
                        </TableCell>

                        {/* Expiry */}
                        <TableCell className="text-center">
                          {isDraft ? (
                            <Input
                              key={`${line._id}-Exp-${line.ExpDate}`}
                              type="date"
                              defaultValue={line.ExpDate}
                              disabled={isUpdating}
                              className="w-32 h-8 text-center text-base md:text-xs mx-auto"
                              onBlur={(e) =>
                                handleQtyChange(e.target.value, line._id, "ExpDate")
                              }
                            />
                          ) : (
                            <span className="text-xs">{line.ExpDate}</span>
                          )}
                        </TableCell>

                        <TableCell className="text-center text-xs">
                          {line.buyingPrice}
                        </TableCell>

                        <TableCell className="text-right font-semibold text-xs">
                          {lineSaving ? (
                            <Loader2 className="h-4 w-4 animate-spin ml-auto text-muted-foreground" />
                          ) : (
                            <>
                              {currency.Symbol}
                              {Number(line.total || 0).toFixed(2)}
                            </>
                          )}
                        </TableCell>

                        {user.raiseInvoice && isDraft && (
                          <TableCell className="text-center">
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={isUpdating || isUpdatingAnyLine}
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={() => removeLineItem(line._id)}
                            >
                              {isUpdating ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <TrashIcon className="h-4 w-4" />
                              )}
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                  {lines.adding.map((a) => (
                    <TableRow key={a.key}>
                      <TableCell colSpan={12} className="text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-2" role="status">
                          <Loader2 className="h-4 w-4 animate-spin" /> Adding {a.name}…
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Add Product (Draft only) */}
          {isDraft && (
            <div className="space-y-2">
              <div className="block md:hidden">
                <label className="text-sm font-medium text-muted-foreground mb-1.5 block">
                  Select from {productList.length} Products
                </label>
                <Select value="" onValueChange={handleProductSelection}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Choose a product..." />
                  </SelectTrigger>
                  <SelectContent>
                    {productList.map((product) => (
                      <SelectItem
                        key={product.storeId}
                        value={product?.item?.ADCcode || product?.item?.ACDcode}
                      >
                        {product?.item?.Name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="hidden md:block">
                <label className="text-sm font-medium text-muted-foreground mb-1.5 block">
                  Search from {productList.length} Products
                </label>
                <Input
                  type="text"
                  list="productsList"
                  placeholder="Type to search products..."
                  className="max-w-md"
                  // disabled={isUpdatingAnyLine}
                  onBlur={(e) => {
                    if (e.target.value.trim()) {
                      handleProductSelection(e.target.value);
                    }
                    e.target.value = "";
                  }}
                />
                <datalist id="productsList">
                  {productList.map((product) => (
                    <option
                      key={product.storeId}
                      value={product?.item?.ACDcode || product?.item?.ADCcode}
                    >
                      {product?.item?.Name}
                    </option>
                  ))}
                </datalist>
              </div>
            </div>
          )}

          {/* Summary + Words */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bg-muted/30 border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <strong>
                    {currency.Symbol}
                    {shownSubTotal.toFixed(2)}
                  </strong>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-muted-foreground">Discount Received</span>
                  {isDraft ? (
                    <Input
                      type="number"
                      defaultValue={Singlebill.discount || 0}
                      disabled={isUpdatingAnyLine}
                      className="w-24 h-8 text-center"
                      onBlur={(e) => {
                        const val = parseFloat(e.target.value);
                        setsingleBill({
                          ...Singlebill,
                          discount: isNaN(val) || val < 0 ? 0 : val,
                        });
                      }}
                    />
                  ) : (
                    <strong>
                      {currency.Symbol}
                      {Number(Singlebill.discount || 0).toFixed(2)}
                    </strong>
                  )}
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-muted-foreground">
                    VAT charged by vendor{isDraft ? " (%)" : poVatRate ? ` (${poVatRate}%)` : ""}
                  </span>
                  {isDraft ? (
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        defaultValue={Singlebill.vatRate || 0}
                        disabled={isUpdatingAnyLine}
                        className="w-24 h-8 text-center"
                        aria-label="VAT percent charged by the vendor"
                        onBlur={(e) => {
                          const val = parseFloat(e.target.value);
                          setsingleBill({
                            ...Singlebill,
                            vatRate: isNaN(val) || val < 0 ? 0 : Math.min(val, 100),
                          });
                        }}
                      />
                      <span className="tabular-nums text-muted-foreground">
                        {currency.Symbol}
                        {shownVat.toFixed(2)}
                      </span>
                    </div>
                  ) : (
                    <strong>
                      {currency.Symbol}
                      {shownVat.toFixed(2)}
                    </strong>
                  )}
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-muted-foreground">Shipping & Offloading</span>
                  {isDraft ? (
                    <Input
                      type="number"
                      defaultValue={Singlebill.shippingFee || 0}
                      disabled={isUpdatingAnyLine}
                      className="w-24 h-8 text-center"
                      onBlur={(e) => {
                        const val = parseFloat(e.target.value);
                        setsingleBill({
                          ...Singlebill,
                          shippingFee: isNaN(val) || val < 0 ? 0 : val,
                        });
                      }}
                    />
                  ) : (
                    <strong>
                      {currency.Symbol}
                      {Number(Singlebill.shippingFee || 0).toFixed(2)}
                    </strong>
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="text-muted-foreground">Remark</span>
                  {isDraft ? (
                    <Textarea
                      defaultValue={Singlebill.Remarks || ""}
                      disabled={isUpdatingAnyLine}
                      className="min-h-[60px] text-base md:text-sm"
                      onBlur={(e) =>
                        setsingleBill({ ...Singlebill, Remarks: e.target.value })
                      }
                    />
                  ) : (
                    <p className="text-xs text-foreground">{Singlebill.Remarks || "—"}</p>
                  )}
                </div>

                <Separator />

                <div className="flex justify-between text-base font-bold pt-1">
                  <span>Grand Total</span>
                  <span>
                    {currency.Symbol}
                    {shownTotal.toFixed(2)}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Total In Words</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="italic text-sm sm:text-base text-primary">
                  {totalInWords(shownTotal, currency)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Attachments + Reference */}
          <div className="flex flex-col md:flex-row justify-between gap-8 pt-4">
            <div className="space-y-3 max-w-md">
              <h4 className="font-semibold text-sm">Attachments</h4>
              <p className="text-xs text-muted-foreground">
                Please ensure all documents are attached before finalizing the purchase request.
              </p>
              <div className="space-y-2">
                {Singlebill.Attachment?.filter(Boolean).map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-2 p-2 rounded-md bg-muted/50 hover:bg-muted transition-colors"
                  >
                    <PaperClipIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                    <Link
                      href={safeUrl(file)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline truncate"
                    >
                      Attachment {index + 1}
                    </Link>
                  </div>
                ))}
                {(!Singlebill.Attachment || Singlebill.Attachment.filter(Boolean).length === 0) && (
                  <p className="text-xs text-muted-foreground">No attachments yet.</p>
                )}
              </div>
            </div>

            <div className="text-left md:text-right">
              <h4 className="font-semibold text-sm">{Singlebill.billReferenceNo}</h4>
            </div>
          </div>

          {/* comments: the team only (not printed) */}
          <BillComments billId={Singlebill._id} vendor />

          {/* Footer */}
          <div className="pt-6 border-t border-border text-center text-xs text-muted-foreground tracking-wide">
            {Singlebill.billReferenceNo}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
