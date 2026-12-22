"use client";

import { htmlDialog, notice } from "@/lib/feedback";
import { useState } from "react";
import { CreditCardIcon } from "@heroicons/react/24/outline";
import {
    plsWait,
    ErrorMessage,
    SuccessToast,
} from "../../../../Functions/Mics";
import api from "@/lib/api";
import { useRouter, useParams } from "next/navigation";
import { escapeHtml } from "@/lib/security/escapeHtml";

const VendorCreditNoteModal = ({
    customersList,
    baseUrl,
    userData,
    BankAccounts,
}) => {
    const [customers] = useState(customersList);
    const Router = useRouter();
    const Path = useParams();

    const openModal = () => {
        const customerOptions = customers
            .map(
                (c) =>
                    `<option value="${escapeHtml(c._id)}" class="py-2 px-3">${escapeHtml(c.Name)}</option>`
            )
            .join("");

        // const BankOptions = BankAccounts
        //     .map(
        //         (c) =>
        //             `<option value="${c._id}" class="py-2 px-3">${c.NAME}</option>`
        //     )
        //     .join("");

        htmlDialog({
            title: "Create Vendor Credit Note",
            html: `
                <div class="space-y-5">
                    <div><span class="bg-blue-100 text-blue-700 rounded-full px-2 py-1 text-xs font-bold">Credit Note</span></div>
                    <div class="flex flex-col">
                        <label class="text-xs font-semibold text-gray-700 mb-1">Date</label>
                        <input type="date" id="creditDate" class="w-full px-4 py-2 border border-gray-300 rounded-lg shadow focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-base sm:text-sm transition" />
                    </div>
                    <div class="flex flex-col">
                        <label class="text-xs font-semibold text-gray-700 mb-1">Amount</label>
                        <input type="number" min=1 id="creditAmount" class="w-full px-4 py-2 border border-gray-300 rounded-lg shadow focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-base sm:text-sm transition" placeholder="Enter amount" />
                    </div>
                    <div class="flex flex-col">
                        <label class="text-xs font-semibold text-gray-700 mb-1">Vendor</label>
                        <input type="text" id="customerSearch" class="w-full px-4 py-2 border border-gray-300 rounded-lg shadow focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-base sm:text-sm mb-2 transition" placeholder="Search vendors" />
                        <select id="customerDropdown" class="w-full px-4 py-2 border border-gray-300 rounded-lg shadow focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-base sm:text-sm transition">
                            ${customerOptions}
                        </select>
                    </div>
                    <div class="flex flex-col">
                        <label class="text-xs font-semibold text-gray-700 mb-1">Remarks</label>
                        <textarea id="creditRemarks" class="w-full px-4 py-2 border border-gray-300 rounded-lg shadow focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-base sm:text-sm transition" rows="3" placeholder="Enter remarks"></textarea>
                    </div>
                </div>
            `,
            showClose: true,
            onOpen: (root) => {
                // the vendor search narrows the list below it
                const filterCustomers = (searchTerm) => {
                    const dropdown = root.querySelector("#customerDropdown");
                    if (dropdown) {
                        // eslint-disable-next-line no-unsanitized/property -- every interpolated value is escaped with escapeHtml
                        dropdown.innerHTML = customers
                            .filter((c) =>
                                c.Name.toLowerCase().includes(searchTerm.toLowerCase())
                            )
                            .map(
                                (c) =>
                                    `<option value="${escapeHtml(c._id)}" class="py-2 px-3">${escapeHtml(c.Name)}</option>`
                            )
                            .join("");
                    }
                };
                const search = root.querySelector("#customerSearch");
                if (search) search.addEventListener("input", (e) => filterCustomers(e.target.value));
            },
            preConfirm: (root, { showError }) => {
                const Date = root.querySelector("#creditDate").value;
                const Total = root.querySelector("#creditAmount").value;
                const reference = root.querySelector("#creditRemarks").value;
                const customerId = root.querySelector("#customerDropdown").value;
                // const bankID = document.getElementById("bankDropdown").value;

                if (!Date || !Total || !customerId || !reference ) {
                    showError("Please fill in all required fields");
                    return false;
                }

                return { Date, Total, reference, VendorId:customerId };
            },
            confirmText: "Create",
            showCancel: true,
            cancelText: "Cancel",
        }).then(async (result) => {
            if (result.isConfirmed) {
                plsWait("Working on things..please wait.");
                const r = await api.post("/api/VendorCredit", result.value);

                const response = r.data || {};
                if (r.ok) {
                    notice({
                        icon: "success",
                        title: "Success!",
                        text: "Credit note has been created successfully. Awaiting Approval",
                        closeText: "OK",
                    });
                    Router.push(
                        `/${Path.auth}/V4/${Path.Module}/${Path.Module}/Vendor-CreditNote/Vendor-CreditNote/${response.data}`
                    );
                } else {
                    ErrorMessage(response.error || r.error);
                }
            }
        });
    };

    return (
        <button
            onClick={openModal}
           className=" hover:bg-gray-700 text-white p-4 rounded-md flex items-center gap-2 transition-colors duration-200 shadow-sm w-full text-xs"
        >
            <CreditCardIcon className="h-5 w-5 text-white" />
            Create Credit Note
        </button>
    );
};

export default VendorCreditNoteModal;
