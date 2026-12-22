"use client"

import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ChartBarIcon } from "@heroicons/react/24/outline"
import { htmlDialog } from "@/lib/feedback";
import api from "@/lib/api"
import { plsWait, ErrorMessage } from "../../../Functions/Mics"
import { escapeHtml } from "@/lib/security/escapeHtml"

export default function ExpenseReportModal({ userData, baseUrl }) {
    const [dateModalOpen, setDateModalOpen] = useState(false)
    const [Startdate, setStartDate] = useState("")
    const [Enddate, setEndDate] = useState("")

    const handleSubmit = async () => {
        plsWait("Generating report...")
        const request = await api.get(
            `/api/ExpenseReport?Startdate=${Startdate}&Enddate=${Enddate}`
        )
        const response = request.data || {}

        // if respons has an error, show error message
        if (response.error || !request.ok || !response.ExpensesList || response.ExpensesList.length === 0) {
           ErrorMessage(response.error || (request.status === 401 ? request.error : null) || "No  expenses found for the selected dates")
           return
        }
        setDateModalOpen(false)
        showExpenseReport(response)
    }

    return (
        <>
            <Button className="flex items-center gap-3 p-3 rounded-md hover:bg-gray-700 transition text-xs w-full" onClick={() => setDateModalOpen(true)}>
                <ChartBarIcon className="h-5 w-5 mr-2" />
                Generate Expense Report
            </Button>

            <Dialog open={dateModalOpen} onOpenChange={setDateModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Select Report Dates</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <Input
                            type="date"
                            value={Startdate}
                            onChange={(e) => setStartDate(e.target.value)}
                            placeholder="Start Date"
                        />
                        <Input
                            type="date"
                            value={Enddate}
                            onChange={(e) => setEndDate(e.target.value)}
                            placeholder="End Date"
                        />
                        <Button onClick={handleSubmit}>Generate Report</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    )
}

function showExpenseReport(data) {
    const filters = {
        store: "",
        category: "",
        account: "",
        payee: "",
    }

    const categories = [...new Set(data.ExpensesList.map((item) => item.category.type))]
    const payees = [...new Set(data.ExpensesList.map((item) => item.payee))]
    const AccountList = data.AccountList;
    const StoreList = data.Stores; 

    // function that finds and return store Name based on WHID
    const getStoreName = (WHID) => {
        const store = StoreList.find((s) => s._id === WHID)
        return store ? store.WHName : "Unknown Store"
    }

    //get bank account name based on account number
    const getAccountName = (accountNumber) => {
        const account = AccountList.find((a) => a._id === accountNumber)
        return account ? account.NAME : "Unknown Account"
    }

    const downloadCSV = (filtered) => {
        const headers = ["Ref No","Tag", "Store", "Acc. posted", "Payee","Payee Acc", "Category", "Date", "Status","Amount"]
        const rows = filtered.map((item) => [
            item.refNo,
            item.category.NAME,
            getStoreName(item.WHID),
            getAccountName(item.BankAccount),
            item.payee,
            item.payeebankAccount,
            item.category.type,
            item.Date,
            item.status,
            item.Amount,
        ])
        const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n")
        const blob = new Blob([csv], { type: "text/csv" })
        const link = document.createElement("a")
        link.href = URL.createObjectURL(blob)
        link.download = `expense_report.csv`
        link.click()
    }

    const renderTable = () => {
        const filtered = data.ExpensesList.filter((item) => {
            const storeMatch = filters.store ? item.WHID === filters.store : true
            const categoryMatch = filters.category ? item.category.type === filters.category : true
            const accountMatch = filters.account ? item.BankAccount === filters.account : true
            const payeeMatch = filters.payee ? item.payee === filters.payee : true
            return storeMatch && categoryMatch && accountMatch && payeeMatch
        })

        const rows = filtered
            .map(
                (item) => `
                <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 4px;">${escapeHtml(item.refNo)}</td>
                    <td style="padding: 4px;">${escapeHtml(item.category.NAME)}</td>
                    <td style="padding: 4px;">${escapeHtml(getStoreName(item.WHID))}</td>
                    <td style="padding: 4px;">${escapeHtml(getAccountName(item.BankAccount))}</td>
                    <td style="padding: 4px;">${escapeHtml(item.payee)}</td>
                    <td style="padding: 4px;">${escapeHtml(item.payeebankAccount)}</td>
                    <td style="padding: 4px;">${escapeHtml(item.category.type)}</td>
                    <td style="padding: 4px;">${escapeHtml(item.Date)}</td>
                    <td style="padding: 4px;">${escapeHtml(item.status)}</td>
                    <td style="padding: 4px;">${escapeHtml(item.Amount)}</td>
                </tr>
            `
            )
            .join("")

        return { html: rows, filtered }
    }

    htmlDialog({
        title: "Expense Report",
        width: "90%",
        html: `
            <style> @media (max-width: 639px) { .feedback-html input, .feedback-html select, .feedback-html textarea { font-size: 16px !important; min-height: 36px; } } </style>
            <div style="margin-bottom: 8px; display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px;">
                <div>
                    <label style="font-weight: 600; font-size: 12px;">Filter by Store</label><br/>
                    <select id="storeFilter" style="padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px; width: 100%;">
                        <option value="">All Stores</option>
                        ${StoreList.map((s) => `<option value="${escapeHtml(s._id)}">${escapeHtml(s.WHName)}</option>`).join("")}
                    </select>
                </div>
                <div>
                    <label style="font-weight: 600; font-size: 12px;">Filter by Category</label><br/>
                    <select id="categoryFilter" style="padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px; width: 100%;">
                        <option value="">All Categories</option>
                        ${categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}
                    </select>
                </div>
            
                <div>
                    <label style="font-weight: 600; font-size: 12px;">Filter by Account</label><br/>
                    <select id="accountFilter" style="padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px; width: 100%;">
                        <option value="">All Accounts</option>
                        ${AccountList.map((a) => `<option value="${escapeHtml(a._id)}">${escapeHtml(a.NAME)}</option>`).join("")}
                    </select>
                </div>
                <div>
                    <label style="font-weight: 600; font-size: 12px;">Filter by Payee</label><br/>
                    <select id="payeeFilter" style="padding: 4px; font-size: 12px; border: 1px solid #cbd5e0; border-radius: 4px; width: 100%;">
                        <option value="">All Payees</option>
                        ${payees.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("")}
                    </select>
                </div>
            </div>
            <button id="downloadBtn" style="margin-bottom: 8px; padding: 6px 12px; background: #2e7d32; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 600;">Download CSV</button>
            <div style="overflow: auto; max-height: max(280px, calc(100vh - 480px));">
                <table style="width:100%; min-width: 760px; border-collapse: collapse; font-size: 12px;">
                    <thead style="background:#f0f0f0; font-weight:bold; position: sticky; top: 0; z-index: 1;">
                        <tr>
                            <th style="padding: 4px; white-space: nowrap;">Ref No</th>
                            <th style="padding: 4px; white-space: nowrap;">Tag</th>
                            <th style="padding: 4px; white-space: nowrap;">Store</th>
                            <th style="padding: 4px; white-space: nowrap;">Acc. Posted</th>
                            <th style="padding: 4px; white-space: nowrap;">Payee</th>
                            <th style="padding: 4px; white-space: nowrap;">Account</th>
                            <th style="padding: 4px; white-space: nowrap;">Category</th>
                            <th style="padding: 4px; white-space: nowrap;">Date</th>
                            <th style="padding: 4px; white-space: nowrap;">Status</th>
                            <th style="padding: 4px; white-space: nowrap;">Amount</th>
                        </tr>
                    </thead>
                    <tbody id="tableBody">
                        ${renderTable().html}
                    </tbody>
                </table>
            </div>
        `,
        showClose: true,
        showConfirm: false,
        onOpen: (root) => {
            const updateTable = () => {
                const { html, filtered } = renderTable()
                // eslint-disable-next-line no-unsanitized/property -- every interpolated value is escaped with escapeHtml
                root.querySelector("#tableBody").innerHTML = html
                root.querySelector("#downloadBtn").onclick = () => downloadCSV(filtered)
            }

            root.querySelector("#storeFilter").addEventListener("change", (e) => {
                filters.store = e.target.value
                updateTable()
            })
            root.querySelector("#categoryFilter").addEventListener("change", (e) => {
                filters.category = e.target.value
                updateTable()
            })
            root.querySelector("#accountFilter").addEventListener("change", (e) => {
                filters.account = e.target.value
                updateTable()
            })
            root.querySelector("#payeeFilter").addEventListener("change", (e) => {
                filters.payee = e.target.value
                updateTable()
            })

            root.querySelector("#downloadBtn").onclick = () => downloadCSV(renderTable().filtered)
        },
    })
}
