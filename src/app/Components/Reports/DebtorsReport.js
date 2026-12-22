"use client";
import { htmlDialog } from "@/lib/feedback";
import moment from "moment";
import { useState } from "react";
import { downloadExcel } from "../../../../Functions/Functions";
import { ArrowTrendingUpIcon } from "@heroicons/react/24/outline";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { escapeHtml } from "@/lib/security/escapeHtml";

export default function DebtorsReportModal({ data, business, users }) {
  const [debtorsList] = useState(
    (data || []).filter((customer) => customer.Debt > 0)
  );

  // Group customers by salesPerson and calculate total debt
  const debtByRep = users.sort((a, b) => a.firstName.trim().localeCompare(b.firstName.trim()))
  .map((user) => {
    const repId = user._id;

    // Find customers belonging to this rep
    const repCustomers = debtorsList.filter(
      (cust) => cust.salesPerson === repId
    );

    // Sum their debts
    const totalDebt = repCustomers.reduce(
      (sum, cust) => sum + (cust.Debt || 0),
      0
    );

    return {
      Name: `${user.firstName} ${user.lastName}`,
      totalDebt,
    };
  });

  // a user's name from their id (sales rep or account manager)
  const FilterSaLePerson = (id) => {
    const SP = id && users.find((user) => String(user._id) === String(id));
    return SP ? `${SP.firstName || ""} ${SP.lastName || ""}`.trim() || "N/A" : "N/A";
  };

  // customers store their state as "state" (older imports may have "State")
  const stateOf = (c) => c.state || c.State || "";

  // get pricelist
  const FilterPriceList = (pricelist) => {
    try {
      switch (pricelist) {
        case "Pricelist1":
          return business.priceList1;
        case "Pricelist2":
          return business.priceList2;
        case "Pricelist3":
          return business.priceList3;
        case "Pricelist4":
          return business.priceList4;
        case "Pricelist5":
          return business.priceList5;
        case "Pricelist6":
          return business.priceList6;
        case "Pricelist7":
          return business.priceList7;
        default:
          return "N/A";
      }
    } catch (err) {
      return "N/A";
    }
  };

  function normalizeDate(value) {
    if (!value) return null;
    const isSerial = typeof value === "number" || /^\d+(\.\d+)?$/.test(value);
    if (isSerial) {
      const serial = parseFloat(value);
      const baseDate = moment("1899-12-30");
      const days = Math.floor(serial);
      const timeFraction = serial - days;
      const date = baseDate.clone().add(days, "days");
      const time = moment.duration(timeFraction * 24, "hours");
      return date.add(time).format("YYYY-MM-DD HH:mm:ss");
    }
    return moment(value).isValid()
      ? moment(value).format("YYYY-MM-DD HH:mm:ss")
      : "Invalid date";
  }

  const calculateDebtDays = (lastPayDate) => {
    if (!lastPayDate) return "N/A";
    const today = moment();
    const normalized = normalizeDate(lastPayDate);
    const lastPayment = moment(normalized);
    return today.diff(lastPayment, "days");
  };

  const generateTableRows = (list) => {
    return list
      .sort((a, b) => a.Username.trim().localeCompare(b.Username.trim()))
      .map(
        (item, index) => `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 4px;">${escapeHtml(index + 1)}</td>
          <td style="padding: 4px;">${escapeHtml(item.Username)}</td>
          <td style="padding: 4px;">${escapeHtml(FilterPriceList(item.priceList))}</td>
          <td style="padding: 4px;">${escapeHtml(item.CustomerCode || "")}</td>
          <td style="padding: 4px;">${escapeHtml(FilterSaLePerson(item.salesPerson))}</td>
          <td style="padding: 4px;">${escapeHtml(FilterSaLePerson(item.accountManager))}</td>
          <td style="padding: 4px;">${escapeHtml(stateOf(item))}</td>
          <td style="padding: 4px;">${escapeHtml(item.phone)}</td>
          <td style="padding: 4px;">${escapeHtml((item.Debt || 0).toLocaleString())}</td>
          <td style="padding: 4px;">${escapeHtml(item.creditLimit)}</td>
          <td style="padding: 4px;">${escapeHtml(normalizeDate(item.lastPayDate))}</td>
          <td style="padding: 4px;">${escapeHtml(calculateDebtDays(item.lastPayDate))}</td>
        </tr>
      `
      )
      .join("");
  };

  const showModal = () => {
    htmlDialog({
      title: "Debtors Report",
      html: `
        <style> @media (max-width: 639px) { .feedback-html input, .feedback-html select, .feedback-html textarea { font-size: 16px !important; min-height: 36px; } } </style>
        <div style="margin-bottom: 10px; display: flex; flex-wrap: wrap; gap: 10px;">
          <div style="flex: 1 1 140px;">
            <label style="font-size: 12px; font-weight: 600;">Debtors</label><br/>
            <select id="customerFilter" style="width: 100%; padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px;">
              <option value="">All</option>
              ${debtorsList
                .sort((a, b) =>
                  a.Username.trim().localeCompare(b.Username.trim())
                )
                .map(
                  (cust) =>
                    `<option value="${escapeHtml(cust._id)}">${escapeHtml(cust.Username)}</option>`
                )
                .join("")}
            </select>
          </div>
           <div style="flex: 1 1 140px;">
            <label style="font-size: 12px; font-weight: 600;">Rep</label><br/>
            <select id="salePersonFilter" style="width: 100%; padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px;">
              <option value="">All</option>
              ${users
                .sort((a, b) =>
                  a.firstName.trim().localeCompare(b.firstName.trim())
                )
                .map(
                  (user) =>
                    `<option value="${escapeHtml(user._id)}">${escapeHtml(user.firstName)} ${escapeHtml(user.lastName)}</option>`
                )
                .join("")}
            </select>
          </div>
          <div style="flex: 1 1 140px;">
            <label style="font-size: 12px; font-weight: 600;">Debt Days</label><br/>
            <select id="debtDaysFilter" style="width: 100%; padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px;">
              <option value="">All</option>
              <option value="0-30">Current (0–30 days)</option>
              <option value="31-60">31–60 Days</option>
              <option value="61-90">61–90 Days</option>
              <option value="90+">Over 90 Days</option>
            </select>
          </div>
           <div style="flex: 1 1 140px;">
            <label style="font-weight: 600; font-size: 12px;">PriceList</label><br/>
            <select id="PriceList" style="padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px; width: 100%;">
             <option value="">All</option>
             <option value="Pricelist1">${escapeHtml(business.priceList1)}</option>
             <option value="Pricelist2">${escapeHtml(business.priceList2)}</option>
             <option value="Pricelist3">${escapeHtml(business.priceList3)}</option>
             <option value="Pricelist4">${escapeHtml(business.priceList4)}</option>
             <option value="Pricelist5">${escapeHtml(business.priceList5)}</option>
             <option value="Pricelist6">${escapeHtml(business.priceList6)}</option>
             <option value="Pricelist7">${escapeHtml(business.priceList7)}</option>
            </select>
          </div>
        </div>
        <div style="overflow: auto; max-height: max(280px, calc(100vh - 480px));">
          <table style="width:100%; min-width: 900px; border-collapse: collapse; font-size: 12px;">
            <thead style="background-color: #edf2f7; position: sticky; top: 0; z-index: 1;">
              <tr>
                <th style="padding: 4px;">#</th>
                <th style="padding: 4px;">Customer</th>
                <th style="padding: 4px;">PriceList</th>
                <th style="padding: 4px;">Code</th>
                <th style="padding: 4px;">Rep</th>
                <th style="padding: 4px;">Manager</th>
                <th style="padding: 4px;">State</th>
                <th style="padding: 4px;">Phone</th>
                <th style="padding: 4px;">Debt</th>
                <th style="padding: 4px;">Credit Limit</th>
                <th style="padding: 4px;">Last Payment</th>
                <th style="padding: 4px;">Debt Days</th>
              </tr>
            </thead>
            <tbody id="debtorsTableBody"></tbody>
            <tfoot style="position: sticky; bottom: 0; z-index: 1;">
              <tr style="background-color: #f0f0f0; font-weight: bold;">
                <td colspan="8">Total Debt</td>
                <td id="totalDebtCell"></td>
                <td colspan="3"></td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div style="margin-top: 12px; text-align: right; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px;">
          <button
            id="downloadRepExcel"
            style="background-color: #000000; color: white; padding: 8px 16px; border-radius: 6px; border: none; cursor: pointer; font-size: 14px; font-weight: 500; box-shadow: 0 2px 4px rgba(0,0,0,0.1); transition: background-color 0.2s ease;"
            onmouseover="this.style.backgroundColor='#333333'"
            onmouseout="this.style.backgroundColor='#000000'"
          >
            Download sales Rep. Debt Report
          </button>

          <button
            id="downloadDebtorsExcel"
            style="background-color: #000000; color: white; padding: 8px 16px; border-radius: 6px; border: none; cursor: pointer; font-size: 14px; font-weight: 500; box-shadow: 0 2px 4px rgba(0,0,0,0.1); transition: background-color 0.2s ease;"
            onmouseover="this.style.backgroundColor='#333333'"
            onmouseout="this.style.backgroundColor='#000000'"
          >
            Download Excel
          </button>

          <button
            id="downloadDebtorsPDF"
            style="background-color: #000000; color: white; padding: 8px 16px; border-radius: 6px; border: none; cursor: pointer; font-size: 14px; font-weight: 500; box-shadow: 0 2px 4px rgba(0,0,0,0.1); transition: background-color 0.2s ease;"
            onmouseover="this.style.backgroundColor='#333333'"
            onmouseout="this.style.backgroundColor='#000000'"
          >
            Download PDF
          </button>
        </div>
      `,
      width: "max(80%, min(95vw, 640px))",
      showConfirm: false,
      onOpen: (root) => {
        const tableBody = root.querySelector("#debtorsTableBody");
        const totalDebtCell = root.querySelector("#totalDebtCell");

        const applyFilters = () => {
          const selectedCustomer =
            root.querySelector("#customerFilter").value;
          const selectedDebtRange =
            root.querySelector("#debtDaysFilter").value;
          const selectedSalePerson =
            root.querySelector("#salePersonFilter").value;
          const selectedPriceList = root.querySelector("#PriceList").value;

          const filtered = debtorsList.filter((cust) => {
            const debtDays = calculateDebtDays(cust.lastPayDate);

            const matchCustomer =
              !selectedCustomer || cust._id === selectedCustomer;
            const matchSalePerson =
              !selectedSalePerson || cust.salesPerson === selectedSalePerson;
            const matchPriceList =
              !selectedPriceList || cust.priceList === selectedPriceList;

            const debtRanges = {
              "0-30": (days) => days >= 0 && days <= 30,
              "31-60": (days) => days > 30 && days <= 60,
              "61-90": (days) => days > 60 && days <= 90,
              "90+": (days) => days > 90,
            };

            const matchDebtDays = selectedDebtRange
              ? debtRanges[selectedDebtRange]?.(debtDays) ?? true
              : true;

            return (
              matchCustomer &&
              matchSalePerson &&
              matchDebtDays &&
              matchPriceList
            );
          });

          // eslint-disable-next-line no-unsanitized/property -- every interpolated value is escaped with escapeHtml
          tableBody.innerHTML = generateTableRows(filtered);

          const totalDebt = filtered.reduce(
            (sum, cust) => sum + parseFloat(cust.Debt || 0),
            0
          );
          totalDebtCell.textContent = Number(
            totalDebt.toFixed(2)
          ).toLocaleString();

          // Excel download uses the current filtered list
          root.querySelector("#downloadDebtorsExcel").onclick = () => {
            const clean = filtered.map((entry) => ({
              Customer: entry.Username,
              PriceList: FilterPriceList(entry.priceList),
              Rep: FilterSaLePerson(entry.salesPerson),
              Manager: FilterSaLePerson(entry.accountManager),
              Code: entry.CustomerCode,
              Phone: entry.phone,
              State: stateOf(entry),
              Email: entry.Email,
              Debt: entry.Debt?.toLocaleString(),
              "Credit Limit": entry.creditLimit,
              "Last Payment": normalizeDate(entry.lastPayDate),
              "Debt Days": calculateDebtDays(entry.lastPayDate),
              "Contact Person": entry.ContactPerson,
            }));
            clean.push({ Customer: "TOTAL", Debt: totalDebt.toFixed(2) });

            const excelBtn = downloadExcel(clean, `Debtors Report`);
            if (excelBtn instanceof HTMLElement) {
              excelBtn.click();
            }
          };

          // PDF download uses the current filtered list (create new doc each time)
          root.querySelector("#downloadDebtorsPDF").onclick = () => {
            // create landscape A4 PDF for better table width
            const doc = new jsPDF("landscape", "pt", "a4");
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = { top: 70, left: 40, right: 40, bottom: 40 };
            const usableWidth = pageWidth - margin.left - margin.right;
            const centerX = pageWidth / 2;

            // header: business name, title, timestamp, optional logo
            doc.setFontSize(16);
            doc.setTextColor("#2c3e50");
            const businessName = business?.companyName || "Business";
            // center business name
            doc.text(businessName, centerX, 36, { align: "center" });

            doc.setFontSize(12);
            doc.setTextColor("#34495e");
            doc.text(
              `Debtors Report Generated: ${moment().format(
                "YYYY-MM-DD HH:mm:ss"
              )}`,
              centerX,
              54,
              { align: "center" }
            );

            doc.setFontSize(10);
            doc.setTextColor("#6b7280");
            const genText = ``; //write any additional generation info here

            // right aligned timestamp within margins
            doc.text(genText, pageWidth - margin.right, 30, { align: "right" });

            // try to draw logo if provided as data URL (place it within top-right margin but inside usable area)
            try {
              const logoData = business?.companyLogo;
              if (
                logoData &&
                typeof logoData === "string" &&
                logoData.startsWith("data:image")
              ) {
                const imgTypeMatch = logoData.match(
                  /^data:image\/(png|jpeg|jpg)/i
                );
                const imgType = imgTypeMatch
                  ? imgTypeMatch[1].toUpperCase()
                  : "PNG";
                const logoW = 60;
                const logoH = 60;
                const logoX = pageWidth - margin.right - logoW;
                const logoY = 8;
                doc.addImage(logoData, imgType, logoX, logoY, logoW, logoH);
              }
            } catch (err) {
              // ignore logo errors
            }

            // Prepare table data
            const tableData = filtered
              .sort((a, b) =>
                a.Username.trim().localeCompare(b.Username.trim())
              )
              .map((entry, index) => [
                index + 1,
                entry.Username,
                FilterPriceList(entry.priceList),
                FilterSaLePerson(entry.salesPerson),
                FilterSaLePerson(entry.accountManager),
                entry.CustomerCode || "",
                entry.phone || "",
                stateOf(entry),
                Number(parseFloat(entry.Debt || 0)).toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }),
                Number(entry.creditLimit || 0).toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }),
                moment(normalizeDate(entry.lastPayDate) || "").isValid()
                  ? moment(normalizeDate(entry.lastPayDate)).format(
                      "DD-MM-YYYY"
                    )
                  : "",
                calculateDebtDays(entry.lastPayDate),
              ]);

            // column headers
            const head = [
              [
                "#",
                "Customer",
                "PriceList",
                "Rep",
                "Manager",
                "Code",
                "Phone",
                "State",
                "Debt",
                "Credit Limit",
                "Last Payment",
                "Days",
              ],
            ];

            // generate a formatted total string
            const totalDebtFormatted = Number(
              totalDebt.toFixed(2)
            ).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            });

            // draw table with better styling and margins so it stays inside page
            autoTable(doc, {
              startY: margin.top,
              margin: {
                left: margin.left,
                right: margin.right,
                top: margin.top,
                bottom: margin.bottom,
              },
              head,
              body: tableData,
              styles: {
                fontSize: 9,
                cellPadding: 6,
                overflow: "linebreak",
                valign: "middle",
              },
              headStyles: {
                fillColor: [41, 128, 185],
                textColor: 255,
                halign: "center",
              },
              alternateRowStyles: { fillColor: [245, 247, 250] },
              columnStyles: {
                0: { cellWidth: 22, halign: "center" }, // #
                1: { cellWidth: 95 }, // Customer
                2: { cellWidth: 45 }, // PriceList
                3: { cellWidth: 80 }, // Rep
                4: { cellWidth: 80 }, // Manager
                5: { cellWidth: 45 }, // Code
                6: { cellWidth: 65 }, // Phone
                7: { cellWidth: 50 }, // State
                8: { cellWidth: 75, halign: "right" }, // Debt
                9: { cellWidth: 70, halign: "right" }, // Credit Limit
                10: { cellWidth: 60, halign: "center" }, // Last Payment
                11: { cellWidth: 35, halign: "center" }, // Days
              },
              // ensure table width does not exceed usable area
              tableWidth: usableWidth,
              theme: "striped",
              didDrawPage: (dataArg) => {
                // footer with page number
                const pageCount = doc.internal.getNumberOfPages();
                const pageNumber = dataArg.pageNumber || pageCount;
                const pageStr = "Page " + pageNumber + " / " + pageCount;
                doc.setFontSize(9);
                doc.setTextColor("#7f8c8d");
                doc.text(pageStr, pageWidth - margin.right, pageHeight - 10, {
                  align: "right",
                });

                // if last page, place total debt below the table (inside margins)
                const isLastPage = pageNumber === pageCount;
                if (isLastPage) {
                  const finalY = doc.lastAutoTable
                    ? doc.lastAutoTable.finalY
                    : dataArg.cursor?.y || dataArg.startY;
                  const yPos = Math.min(
                    finalY + 10,
                    pageHeight - margin.bottom - 5
                  );
                  doc.setFontSize(11);
                  doc.setTextColor("#2c3e50");
                  doc.text(
                    `Total Debt: ${totalDebtFormatted}`,
                    margin.left,
                    yPos
                  );
                }
              },
            });

            // save PDF
            doc.save(
              `Debtors_Report_${moment().format("YYYYMMDD_HHmmss")}.pdf`
            );
          };

          // download downloadRepExcel
          root.querySelector("#downloadRepExcel").onclick = () => {
            // create portrait A4 PDF
            const doc = new jsPDF("portrait", "pt", "a4");
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = { top: 70, left: 40, right: 40, bottom: 40 };
            const centerX = pageWidth / 2;

            // header
            doc.setFontSize(16);
            doc.setTextColor("#2c3e50");
            const businessName = business?.companyName || "Business";
            doc.text(businessName, centerX, 36, { align: "center" });

            doc.setFontSize(12);
            doc.setTextColor("#34495e");
            doc.text(
              `Sales Rep. Debt Report Generated: ${moment().format(
                "YYYY-MM-DD HH:mm:ss"
              )}`,
              centerX,
              54,
              { align: "center" }
            );

            // optional logo
            try {
              const logoData = business?.companyLogo;
              if (
                logoData &&
                typeof logoData === "string" &&
                logoData.startsWith("data:image")
              ) {
                const imgTypeMatch = logoData.match(
                  /^data:image\/(png|jpeg|jpg)/i
                );
                const imgType = imgTypeMatch
                  ? imgTypeMatch[1].toUpperCase()
                  : "PNG";
                const logoW = 60;
                const logoH = 60;
                const logoX = pageWidth - margin.right - logoW;
                const logoY = 8;
                doc.addImage(logoData, imgType, logoX, logoY, logoW, logoH);
              }
            } catch (err) {
              // ignore logo errors
            }

            // Prepare table data
            const tableData = debtByRep
              .filter((entry) => entry.totalDebt >= 1) // filter out debts less than 1
              .sort((a, b) => a.totalDebt - b.totalDebt)
              .map((entry, index) => [
                index + 1,
                entry.firstName || entry.Name || "Unknown",
                Number(entry.totalDebt).toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }),
              ]);

            // column headers
            const head = [["#", "Sales Rep.", "Total Debt"]];

            // grand total of all reps
            const grandTotalDebt = debtByRep.reduce(
              (sum, e) => sum + (e.totalDebt || 0),
              0
            );
            const totalDebtFormatted = Number(
              grandTotalDebt.toFixed(2)
            ).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            });

            // draw table
            autoTable(doc, {
              startY: margin.top,
              margin: {
                left: margin.left,
                right: margin.right,
                top: margin.top,
                bottom: margin.bottom,
              },
              head,
              body: tableData,
              styles: {
                fontSize: 9,
                cellPadding: 6,
                overflow: "linebreak",
                valign: "middle",
              },
              headStyles: {
                fillColor: [41, 128, 185],
                textColor: 255,
                halign: "center",
              },
              alternateRowStyles: { fillColor: [245, 247, 250] },
              columnStyles: {
                0: { halign: "center" }, // #
                1: { halign: "left" }, // Sales Rep
                2: { halign: "right" }, // Total Debt
              },
              tableWidth: "full", // ✅ ensures table fills available width
              theme: "striped",
              didDrawPage: (dataArg) => {
                // footer with page number
                const pageCount = doc.internal.getNumberOfPages();
                const pageNumber = dataArg.pageNumber || pageCount;
                const pageStr = "Page " + pageNumber + " / " + pageCount;
                doc.setFontSize(9);
                doc.setTextColor("#7f8c8d");
                doc.text(pageStr, pageWidth - margin.right, pageHeight - 10, {
                  align: "right",
                });

                // if last page, place total debt below the table
                if (pageNumber === pageCount) {
                  const finalY = doc.lastAutoTable
                    ? doc.lastAutoTable.finalY
                    : dataArg.cursor?.y || dataArg.startY;
                  const yPos = Math.min(
                    finalY + 10,
                    pageHeight - margin.bottom - 5
                  );
                  doc.setFontSize(11);
                  doc.setTextColor("#2c3e50");
                  doc.text(
                    `Grand Total Debt: ${totalDebtFormatted}`,
                    margin.left,
                    yPos
                  );
                }
              },
            });

            // save PDF
            doc.save(
              `Debtors_Report_${moment().format("YYYYMMDD_HHmmss")}.pdf`
            );
          };
        };

        // Attach filter listeners for all filters so table updates whenever any filter changes
        [
          "customerFilter",
          "debtDaysFilter",
          "salePersonFilter",
          "PriceList",
        ].forEach((id) => {
          const el = root.querySelector(`#${id}`);
          if (el) el.addEventListener("change", applyFilters);
        });

        // Initial render
        applyFilters();
      },
    });
  };

  return (
    <button
      onClick={showModal}
      className="flex items-center gap-3 p-3 rounded-md hover:bg-gray-700 transition text-xs w-full"
    >
      <ArrowTrendingUpIcon className="w-4 h-4 inline-block" />
      Generate Debtors Report
    </button>
  );
}
