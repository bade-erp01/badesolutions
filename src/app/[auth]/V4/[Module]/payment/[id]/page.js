"use client"

import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { useRouter } from "next/navigation"
import Image from "next/image"
import moment from "moment"
import { confirm, askFor } from "@/lib/feedback"
import { plsWait, ErrorMessage, SuccessToast } from "../../../../../../../Functions/Mics"
import api from "@/lib/api"
import { useEffect, useState } from "react"

export default function SinglePaymentPage({ userInfo, payment, cust, bank }) {
  const router = useRouter()
  // paid with a pay link: what Paystack says (posting is refused unless it confirms the payment)
  const isPayLink = payment?.online?.provider === "paystack"
  const [paystack, setPaystack] = useState(null)
  const [paystackError, setPaystackError] = useState("")
  const loadPaystack = async () => {
    setPaystackError("")
    const r = await api.get(`/api/payment/${payment._id}/paystack`)
    if (r.ok) setPaystack(r.data)
    else setPaystackError(r.data?.error || r.error || "Could not reach Paystack")
  }
  useEffect(() => {
    if (isPayLink && payment.status === "pending") loadPaystack()
  }, [payment?._id])

  // refunds (backend lib/payments/refunds.js): a Paystack payment, pending or posted, refunded in full
  const user = userInfo?.user || {}
  const canRefund = user.isAccountant === true || user.isCFO === true || user.isAdmin === true
  const refund = payment?.online?.refund || null
  const refundable = isPayLink && payment.collectionRef === "PMNT" && ["pending", "posted"].includes(payment.status) && refund?.status !== "refunded"
  const refundPayment = async () => {
    const values = await askFor({
      title: "Refund this payment with Paystack?",
      content: (
        <p>
          Paystack returns <b>everything the customer paid</b> to their card or account.
          {payment.status === "posted" ? " The payment is reversed in the books: the customer owes it again." : " It was never posted, so nothing changes in the books except Paystack's charge."} Paystack keeps its charge; it is booked to Bank Charges.
        </p>
      ),
      fields: [{ name: "reason", label: "Reason (shown to the customer by Paystack)", type: "text", placeholder: "e.g. order cancelled" }],
      icon: "warning",
      confirmText: "Refund",
      danger: true,
    })
    if (!values) return
    plsWait("Asking Paystack to refund…")
    const r = await api.post(`/api/payments/${payment._id}/refund`, { reason: values.reason || "" }, { headers: { "idempotency-key": `refund-${payment._id}-${Date.now()}` } })
    if (r.ok && r.data?.message) {
      SuccessToast(r.data.message)
      router.refresh()
    } else {
      ErrorMessage(r.data?.error || r.error || "The refund could not be completed.")
      router.refresh()
    }
  }

  const paymentAction = async (id, action) => {
    const ok = await confirm({
      title: `Set payment status to ${action}?`,
      text: isPayLink && action === "posted"
        ? "Paystack is checked first: it is posted only if Paystack confirms this payment for the same amount. This will also reflect in the customer's transaction ledger."
        : isPayLink && action === "Reject"
          ? "Cancelling this entry doesn't move any money. To give the customer their money back, use Refund with Paystack instead."
          : isPayLink && action === "Reversed"
            ? "This only undoes the posting in your books: it does NOT return the customer's money. To refund the customer, use Refund with Paystack instead."
          : "This will also reflect in the customer's transaction ledger.",
      icon: "warning",
      confirmText: "Yes, proceed",
    })

    if (!ok) return

    try {
      plsWait("Processing...")
      await new Promise((resolve) => setTimeout(resolve, 2000))

      const res = await api.patch(
        `/api/payment/revoke/${id}?action=${action}`,
        { date: moment().format("L") },
        {
          headers: {
            "idempotency-key": `payment-${action}-${id}`,
          },
        }
      )

      const data = res.data || {}
      if (data.message) {
        SuccessToast(data.message)
        router.refresh()
      } else {
        throw new Error(data.error || "Unknown error")
      }
    } catch (error) {
      ErrorMessage(error.message)
    }
  }

  const statusColors = {
    pending: "bg-yellow-100 text-yellow-800",
    posted: "bg-green-100 text-green-800",
    Reversed: "bg-red-100 text-red-800",
    Reject: "bg-gray-100 text-gray-800",
  }
  const activityLog = Array.isArray(payment.ActitvityLog)
    ? payment.ActitvityLog
    : Array.isArray(payment.ActivityLog)
      ? payment.ActivityLog
      : [];

  return (
    <div className="container max-w-full py-2 sm:py-8">
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Image
              src={payment.image || "https://img.icons8.com/hands/100/card-in-use.png"}
              alt="Payment"
              width={48}
              height={48}
              className="rounded"
            />
            <div>
              <CardTitle>{cust?.Username?.toUpperCase() || "Customer"}</CardTitle>
              <p className="text-sm text-muted-foreground">
                Created on {moment(payment.createdAt).format("dddd, DD MMM YYYY [at] hh:mm A")}
              </p>
            </div>
          </div>
          <Badge className={statusColors[payment.status] || "bg-gray-200 text-gray-700"}>
            {payment.status}
          </Badge>
        </CardHeader>

        <Separator />

        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
          <Detail label="Collection Ref" value={payment.collectionRef} />
          <Detail label="Payment Ref" value={payment.paymentReferenceNo?.toUpperCase()} />
          <Detail label="Bank" value={bank?.NAME || "—"} />
          <Detail label="Amount" value={payment?.crAmount || payment?.drAmount} />
          <Detail label="Payment Date" value={payment?.PaymentDate} />
          <Detail label="Registered By" value={payment?.Accountant} />
          <Detail label="Gateway" value={payment?.type} />
        </CardContent>

        {payment?.bills?.length > 0 && (
          <CardContent className="space-y-2 border-t pt-5">
            <h2 className="font-semibold">Paid for {payment.bills.length} invoices</h2>
            <ul className="divide-y text-sm">
              {payment.bills.map((b) => (
                <li key={String(b.billId)} className="flex justify-between gap-3 py-2">
                  <span className="min-w-0 break-words">{b.invoice || "Invoice"}</span>
                  <span className="tabular-nums">₦{Number(b.amount || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        )}

        {isPayLink && (
          <CardContent className="space-y-2 border-t pt-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">Paid with a payment link (Paystack)</h2>
              {payment.status === "pending" && (
                <Button variant="outline" size="sm" onClick={loadPaystack}>Check again</Button>
              )}
            </div>
            {payment.status !== "pending" ? (
              <p className="text-sm text-muted-foreground">
                {payment.online?.verifiedAt
                  ? `Confirmed with Paystack on ${moment(payment.online.verifiedAt).format("DD MMM YYYY, hh:mm A")}.`
                  : "Reference " + payment.paymentReferenceNo}
              </p>
            ) : paystackError ? (
              <p className="text-sm text-destructive">{paystackError}</p>
            ) : !paystack ? (
              <p className="text-sm text-muted-foreground">Checking with Paystack…</p>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Detail label="Paystack status" value={paystack.paystack?.status} />
                  <Detail label="Amount received" value={paystack.paystack?.amount != null ? `₦${Number(paystack.paystack.amount).toLocaleString("en-NG", { minimumFractionDigits: 2 })}` : null} />
                  <Detail label="Channel" value={paystack.paystack?.channel} />
                  <Detail label="Paystack fee" value={paystack.paystack?.fees != null ? `₦${Number(paystack.paystack.fees).toLocaleString("en-NG", { minimumFractionDigits: 2 })}` : null} />
                </div>
                {paystack.ok ? (
                  <p className="rounded-md bg-green-50 text-green-800 p-2 text-sm">Paystack confirms this payment. It can be posted.</p>
                ) : (
                  <p className="rounded-md bg-red-50 text-red-800 p-2 text-sm">It can't be posted: {paystack.problems?.join("; ")}.</p>
                )}
              </>
            )}
            {refund && (
              <p className={`rounded-md p-2 text-sm ${refund.status === "refunded" ? "bg-blue-50 text-blue-800" : refund.status === "failed" ? "bg-red-50 text-red-800" : "bg-yellow-50 text-yellow-800"}`}>
                {refund.status === "refunded"
                  ? `Refunded with Paystack${refund.by ? ` by ${refund.by}` : ""}${refund.refundedAt ? ` on ${moment(refund.refundedAt).format("DD MMM YYYY, hh:mm A")}` : ""}${refund.reason ? `: ${refund.reason}` : ""}.${Number(refund.chargeBooked) > 0 ? ` Paystack kept ₦${Number(refund.chargeBooked).toLocaleString("en-NG", { minimumFractionDigits: 2 })} (Bank Charges).` : ""}`
                  : refund.status === "failed"
                    ? `The last refund attempt failed: ${refund.error || "Paystack error"}. Nothing was refunded.`
                    : refund.status === "sent"
                      ? `Paystack refunded the customer, but the books weren't updated. Click Refund to finish.`
                      : refund.status === "unknown"
                        ? "Paystack didn't answer the last refund request. Click Refund again: Paystack is checked first, so the customer can't be refunded twice."
                        : "A refund is in progress…"}
              </p>
            )}
            {payment.online?.checks?.length > 0 && (
              <p className="rounded-md bg-yellow-50 text-yellow-800 p-2 text-sm">Check before posting: {payment.online.checks.join("; ")}.</p>
            )}
          </CardContent>
        )}

        {activityLog.length > 0 && (
          <CardContent className="space-y-3 border-t pt-5">
            <h2 className="font-semibold">Payment activity</h2>
            <ol className="divide-y rounded-md border">
              {activityLog.slice().reverse().map((entry, index) => (
                <li key={entry._id || `${entry.logMsg || entry.message}-${index}`} className="p-3 text-sm">
                  <p>{entry.logMsg || entry.message || "Payment updated"}</p>
                  {entry.at || entry.createdAt || entry.date ? (
                    <time className="mt-1 block text-xs text-muted-foreground">
                      {moment(entry.at || entry.createdAt || entry.date).format("DD MMM YYYY, hh:mm A")}
                    </time>
                  ) : null}
                </li>
              ))}
            </ol>
          </CardContent>
        )}

        <CardFooter className="flex flex-col gap-4">
          {payment.status === "pending" && userInfo?.user?.isAccountant && (
            <div className="flex gap-3">
              <Button
                variant="default"
                className="flex-1"
                onClick={() => paymentAction(payment._id, "posted")}
                disabled={isPayLink && paystack && !paystack.ok}
              >
                {isPayLink ? "Confirm with Paystack & post" : "Confirm Payment"}
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={() => paymentAction(payment._id, "Reject")}
              >
                Cancel Entry
              </Button>
            </div>
          )}

          {refundable && canRefund && (
            <Button variant="outline" className="w-full border-red-300 text-red-700 hover:bg-red-50" onClick={refundPayment}>
              {refund && ["sent", "unknown", "failed"].includes(refund.status) ? "Refund (finish / try again)" : "Refund with Paystack"}
            </Button>
          )}

          {payment.status === "posted" && userInfo?.user?.isAccountant && (
            <Button
              variant="destructive"
              className="w-full"
              onClick={() => paymentAction(payment._id, "Reversed")}
            >
              Reverse Payment
            </Button>
          )}
          <Separator />
          <p className="text-xs text-muted-foreground">
            Last edited {moment(payment.updatedAt).format("dddd, DD MMM YYYY [at] hh:mm A")}
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}

function Detail({ label, value }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground uppercase">{label}</p>
      <p className="text-sm font-semibold break-words">{value || "—"}</p>
    </div>
  )
}
