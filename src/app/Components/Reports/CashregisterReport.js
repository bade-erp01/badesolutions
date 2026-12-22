"use client";
import { htmlDialog } from "@/lib/feedback";
import moment from "moment";
import { useState } from "react";
import {downloadExcel} from "../../../../Functions/Functions"
import { ArrowTrendingUpIcon } from "@heroicons/react/24/outline";
import { escapeHtml } from "@/lib/security/escapeHtml";

export default function PaymentTableModal({ dataArray, banks, customers, Employees }) {

  const data = dataArray;
  const [filteredData, setFilteredData] = useState(
      data.filter(item => item.status?.toLowerCase() !== "pending")
    );
  const [bankList] = useState(banks || []);
  const [customersList] = useState(customers.sort((a, b) => a.Username.trim().localeCompare(b.Username.trim())));
  const [employeeList] = useState(Employees)
  const getCustomer = (id) => {
    const selectedCustomer = customersList.find((cust) => cust._id === id);
    return selectedCustomer?.Username || "";
  };

  // get employee name
   const FilterSaLePerson = (id) => {
        try {
          const SP = employeeList.find((user) => user._id === id);
          return `${SP.firstName} ${SP.lastName}` || "N/A";
        } catch (err) {
          return "N/A";
        }
      };

  // returns full customer acc
  const getCustomerAcc = (id) => {
    const selectedCustomer = customersList.find((cust) => cust._id === id);
    return selectedCustomer|| {};
  };

  const getBankAccount = (id) => {
    const selectedBank = bankList.find((bank) => bank._id === id);
    return selectedBank?.bankName || "";
  };

  const generateTableRows = (data) => {
    return data
      .map(
        (item, index) => `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 4px;">${escapeHtml(index + 1)}</td>
        <td style="padding: 4px; text-align: left;">${escapeHtml(item.paymentReferenceNo.trim())}</td>
        <td style="padding: 4px;">${escapeHtml(getCustomer(item.customer))}</td>
        <td style="padding: 4px;">${escapeHtml(item.type)}</td>
        <td style="padding: 4px;">${escapeHtml(getBankAccount(item.bankAccount))}</td>
        <td style="padding: 4px;">${escapeHtml(item.Accountant)}</td>
        <td style="padding: 4px;">${escapeHtml(moment(item.PaymentDate).format("YYYY-MM-DD"))}</td>
        <td style="padding: 4px;">${escapeHtml(item.crAmount.toLocaleString())}</td>
        <td style="padding: 4px;">
          <span style="padding: 2px 8px; border-radius: 10px; font-size: 11px;">
            ${escapeHtml(item.status.toUpperCase())}
          </span>
        </td>
      </tr>
    `
      )
      .join("");
  };

  const showModal = () => {
    htmlDialog({
      title: "Payment Report",
      html: `
        <style> .feedback-html tbody tr:hover { background-color: #f7fafc; } @media (max-width: 639px) { .feedback-html input, .feedback-html select, .feedback-html textarea { font-size: 16px !important; min-height: 36px; } } </style>
        <div style="margin-bottom: 8px; display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px;">
          <div>
            <label style="font-weight: 600; font-size: 12px;">Start Date</label><br/>
            <input type="date" id="startDate" style="padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px; width: 100%;" />
          </div>
          <div>
            <label style="font-weight: 600; font-size: 12px;">End Date</label><br/>
            <input type="date" id="endDate" style="padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px; width: 100%;" />
          </div>
          <div>
            <label style="font-weight: 600; font-size: 12px;">Type</label><br/>
            <select id="typeFilter" style="padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px; width: 100%;">
              <option value="">All</option>
              <option value="Cash">CASH</option>
              <option value="Transfer">TRANSFER</option>
            </select>
          </div>
          <div>
            <label style="font-weight: 600; font-size: 12px;">Customer</label><br/>
            <select id="customerFilter" style="padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px; width: 100%;">
              <option value="">All</option>
              ${customersList
                .map((c) => `<option value="${escapeHtml(c._id)}">${escapeHtml(c.Username)}</option>`)
                .join("")}
            </select>
          </div>
          <div>
            <label style="font-weight: 600; font-size: 12px;">Bank</label><br/>
            <select id="bankFilter" style="padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px; width: 100%;">
              <option value="">All</option>
              ${bankList
                .map((b) => `<option value="${escapeHtml(b._id)}">${escapeHtml(b.bankName)}</option>`)
                .join("")}
            </select>
          </div>
        </div>
        <div id="excelBtnContainer" style="margin-bottom: 10px;"></div>
        <div style="overflow: auto; max-height: max(280px, calc(100vh - 480px));">
          <table style="width:100%; min-width: 720px; border-collapse: collapse; font-size: 12px;">
            <thead style="background-color: #edf2f7; position: sticky; top: 0; z-index: 1;">
              <tr>
                <th style="padding: 4px;">#</th>
                <th style="padding: 4px;">Ref</th>
                <th style="padding: 4px;">Customer</th>
                <th style="padding: 4px;">Gateway</th>
                <th style="padding: 4px;">Bank</th>
                <th style="padding: 4px;">Accountant</th>
                <th style="padding: 4px;">Payment Date</th>
                <th style="padding: 4px;">Amount</th>
                <th style="padding: 4px;">Status</th>
              </tr>
            </thead>
            <tbody id="paymentTableBody">
              ${generateTableRows(filteredData)}
            </tbody>
          </table>
        </div>
        <div id="tableDownloadBtn" style="margin-top: 12px; text-align: right;"></div>
      `,
      width: "max(75%, min(95vw, 640px))",
      showConfirm: false,
      onOpen: (root) => {
        const tableBody = root.querySelector("#paymentTableBody");

        const applyFilters = () => {
          const startDate = root.querySelector("#startDate").value;
          const endDate = root.querySelector("#endDate").value;
          const type = root.querySelector("#typeFilter").value;
          const customer = root.querySelector("#customerFilter").value;
          const bank = root.querySelector("#bankFilter").value;

          const filtered = data.filter((item) => {
            const itemDate = moment(item.PaymentDate);
            const start = startDate ? moment(startDate) : null;
            const end = endDate ? moment(endDate) : null;

            const dateMatch =
              (!start || itemDate.isSameOrAfter(start, "day")) &&
              (!end || itemDate.isSameOrBefore(end, "day"));
            const typeMatch =
              !type || item.type?.toLowerCase() === type.toLowerCase();
            const customerMatch =
              !customer || item.customer?.toLowerCase() === customer.toLowerCase();
            const bankMatch =
              !bank || item.bankAccount?.toLowerCase() === bank.toLowerCase();

            return dateMatch && typeMatch && customerMatch && bankMatch;
          });

          setFilteredData(filtered);
          updateTable(filtered);
        };

        const updateTable = (filtered) => {
          // eslint-disable-next-line no-unsanitized/property -- every interpolated value is escaped with escapeHtml
          tableBody.innerHTML = generateTableRows(filtered);

          const downloadContainer = root.querySelector("#tableDownloadBtn");
          if (downloadContainer) {
            downloadContainer.innerHTML = "";

            if (filtered.length > 0) {
              const button = document.createElement("button");
              button.innerHTML = `
                <span style="
                  display: inline-flex;
                  align-items: center;
                  gap: 6px;
                  font-size: 13px;
                  background-color: #2b6cb0;
                  color: white;
                  padding: 6px 12px;
                  border-radius: 6px;
                  border: none;
                  cursor: pointer;
                ">
                  <svg data-slot="icon" height="16" width="16" fill="none" stroke-width="1.5" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3"></path>
                  </svg>
                  Download Excel
                </span>
              `;
              button.onclick = () => {
                const clean = []
                filtered.forEach(entry =>{
                  const customerAcc = getCustomerAcc(entry.customer)
                  clean.push({
                    "Ref":entry.paymentReferenceNo,
                    "Accountant":entry.Accountant,
                    "Customer":getCustomer(entry.customer),
                    "Rep": FilterSaLePerson(customerAcc.salesPerson),
                    "Manager": FilterSaLePerson(customerAcc.Manager || customerAcc.accountManager),
                    "state": customerAcc.State,
                    "status":entry.status,
                    "Date":entry.PaymentDate,
                    "Journal":getBankAccount(entry.bankAccount),
                    "Gateway":entry.type,
                    "Amount":entry.crAmount > 0 ? entry.crAmount : entry.drAmount
                  })
                })
                const excelBtn = downloadExcel( clean,"Paymnt Register");
                if (excelBtn instanceof HTMLElement) {
                  excelBtn.click();
                }
              };
              downloadContainer.appendChild(button);
            }
          }
        };

        ["startDate", "endDate", "typeFilter", "customerFilter", "bankFilter"].forEach((id) => {
          const el = root.querySelector(`#${id}`);
                    if (el) {
            el.addEventListener("input", applyFilters);
            el.addEventListener("change", applyFilters);
          }
        });

        // Initial render
        updateTable(filteredData);
      },
    });
  };

  return (
    <button
      onClick={showModal}
      className="flex items-center gap-3 p-3 rounded-md hover:bg-gray-700 transition text-xs w-full"
    >
      <ArrowTrendingUpIcon className="w-4 h-4 inline-block" />
      Generate Payment Report
    </button>
  );
}
