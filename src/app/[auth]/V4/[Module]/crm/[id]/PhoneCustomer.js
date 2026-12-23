"use client";

// The single customer page on phones (below 768px), in the Sales Portal's phone design
// (src/app/SalesPortal/Customers/[id]/page.js): balance card, contact buttons, big action
// tiles, sections as cards and a fixed bar at the bottom with the main action and "More".
// page.js renders this instead of the desktop layout on phones and passes in its own state
// and handlers, so the business logic, API calls and permissions stay in one place.

import { useState } from "react";
import Link from "next/link";
import moment from "moment";
import {
  CalendarDays,
  FileText,
  History,
  LifeBuoy,
  Mail,
  MapPin,
  MoreHorizontal,
  Navigation,
  Phone,
  Plus,
  PrinterIcon,
  Save,
  ShieldCheck,
  SquarePen,
  TrendingUp,
  Truck,
  WalletIcon,
} from "lucide-react";
import TextToSpeechPlayer from "@/app/Components/TextToSpeech";
import CustomerSalesLoader from "@/app/Components/CustomerSalesLoader";
import InvoicePaymentForm from "@/app/Components/PaymentWithInv";
import AgingReportDownloader from "@/app/Components/Reports/SingleAging";
import GenerealSalesMargin from "@/app/Components/GenerealSalesMargin";
import ExcelDownloadBtn from "@/app/Components/ExcelDownloadBtn";
import DaySelector from "@/app/Components/Datepicker";
import { Alert, Avatar, Badge, BottomBar, Button, Card, CardTitle, Field, Input, Pager, Row, Section, Select, Sheet } from "@/app/SalesPortal/_ui/ui";
import { currencyOf, day, mapEmbed, mapsLink, money, money2, whatsappLink } from "@/app/SalesPortal/_ui/format";
import { WhatsAppLogo } from "@/app/SalesPortal/_ui/icons";
import { pricelistSetter, EXPRESS_PRIVATE_URL } from "../../../../../../../Functions/Functions";
import { ErrorMessage } from "../../../../../../../Functions/Mics";
import LoyaltyCard from "./LoyaltyCard";

const LEDGER_PAGE = 10;

export default function PhoneCustomer({
  userInfo,
  data,
  cust,
  salesPerson,
  PriceList,
  auth,
  customerParamId,
  formData,
  handleChange,
  handleSubmit,
  BalanceData,
  setBalanceData,
  setcreditLimit,
  creditLimit,
  UpdateCustomerBalance,
  GenerateSummary,
  handleCreateInvoice,
  updateServiceLocation,
  registerDownPayment,
  summaryText,
  config,
  Sales,
  repName,
  NewTicket,
  helpdesk,
}) {
  const user = userInfo.user;
  const business = userInfo.business;
  const currency = currencyOf(business) || "₦";
  const standard = business.subscriptionplan === "Standard";

  const [open, setOpen] = useState({});
  const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const [more, setMore] = useState(false);

  const debt = Number(cust.Debt) || 0;
  const address = cust.billingAddress || cust.deliveryAddress || cust.street || "";
  const totalSales = Sales.filter((b) => b.billStatus !== "Cancelled").reduce((acc, item) => acc + Number(item.grandTotal || 0), 0);
  const canInvoice = user.raiseInvoice && !cust.blocked && cust.location && cust.priceList;
  const canPay = user.postPayment && !cust.blocked && cust.BankJournal;
  const wa = whatsappLink(cust.phone);
  const directions = mapsLink({ latitude: cust.latitude, longitude: cust.longitude, address: address || cust.state });
  const owingDays = cust.lastPayDate && debt > 0 && moment(cust.lastPayDate).isValid() ? moment().diff(moment(cust.lastPayDate), "days") : null;
  const canSave = user.editCustomer || user.raiseInvoice;

  // run one of the page's handlers after the More sheet has closed (its dialogs open under the sheet)
  const fromMore = (fn) => () => {
    setMore(false);
    fn();
  };
  // open a section and bring it into view
  const openSection = (key) => () => {
    setMore(false);
    setOpen((o) => ({ ...o, [key]: true }));
    setTimeout(() => document.getElementById(`cust-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const save = () => (user.editCustomer ? document.getElementById("cust-phone-form")?.requestSubmit() : updateServiceLocation());

  const actions = [
    canInvoice && { key: "invoice", icon: Plus, label: "Create invoice", onClick: handleCreateInvoice },
    { key: "statement", icon: PrinterIcon, label: "Print statement", onClick: () => GenerateSummary(cust._id) },
    canPay && { key: "payment", icon: WalletIcon, label: "Register down payment", onClick: registerDownPayment },
    { key: "details", icon: SquarePen, label: "Edit details", onClick: openSection("details") },
  ].filter(Boolean);

  const txt = (label, name, props = {}) => (
    <Field label={label}>
      <Input name={name} value={formData[name] ?? ""} onChange={handleChange} {...props} />
    </Field>
  );

  const plans = new Map((data?.Subscription || []).map((p) => [String(p._id), p]));
  const planRows = (cust.subscriptions || []).filter((e) => e.status !== "cancelled");

  return (
    <form id="cust-phone-form" onSubmit={handleSubmit} className="sales-app erp-sp min-h-full space-y-4 bg-sp-bg px-3 pb-28 pt-3 text-sp-ink">
      {/* Who */}
      <Card className="flex items-center gap-3 p-4">
        <Avatar src={cust.image} name={cust.Username} size={52} />
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-lg font-bold leading-tight">{cust.Username || "Customer"}</h1>
          <p className="truncate text-xs text-sp-muted">
            {[cust.CustomerCode, cust.CompanyName].filter(Boolean).join(" · ") || "Customer"}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {cust.blocked && <Badge tone="bad">Blocked</Badge>}
            {cust.isVerified && <Badge tone="ok">Verified</Badge>}
            {cust.stage && <Badge tone="info">{cust.stage}</Badge>}
          </div>
        </div>
      </Card>

      {/* Balance */}
      <Card className="space-y-3 p-4">
        <div>
          <p className="text-sm text-sp-muted">{debt > 0 ? "Owes you" : debt < 0 ? `${business.companyName} owes them` : "Balance"}</p>
          <p className={`text-3xl font-bold tabular-nums tracking-tight ${debt > 0 ? "text-sp-bad" : debt < 0 ? "text-sp-accent" : ""}`}>
            {money2(Math.abs(debt), currency)}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-sp-bg px-3 py-2">
            <p className="text-xs text-sp-muted">Credit limit</p>
            <p className="font-semibold tabular-nums">{money(cust.creditLimit, currency)}</p>
          </div>
          <div className="rounded-xl bg-sp-bg px-3 py-2">
            <p className="text-xs text-sp-muted">{owingDays != null ? "Owing for" : "Payment terms"}</p>
            <p className="truncate font-semibold">{owingDays != null ? `${owingDays} day(s)` : cust.paymentTerms || "—"}</p>
          </div>
          <div className="rounded-xl bg-sp-bg px-3 py-2">
            <p className="text-xs text-sp-muted">Total sales</p>
            <p className="font-semibold tabular-nums">{money(totalSales, currency)}</p>
          </div>
          <div className="rounded-xl bg-sp-bg px-3 py-2">
            <p className="text-xs text-sp-muted">Last payment</p>
            <p className="truncate font-semibold">{cust.lastPayDate ? day(cust.lastPayDate) : "—"}</p>
          </div>
        </div>
        <div className="-mx-1 flex items-center text-sp-muted">
          <TextToSpeechPlayer text={summaryText} customerId={cust._id} />
        </div>
      </Card>

      {/* Contact */}
      <Card className="divide-y divide-sp-line">
        <div className="flex items-start gap-3 p-4">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-sp-muted" />
          <div className="min-w-0 flex-1 space-y-1 text-[15px]">
            <p>{address || "No address on file."}</p>
            {cust.contactPerson && <p className="text-sm text-sp-muted">Contact: {cust.contactPerson}</p>}
            {cust.Email && (
              <a href={`mailto:${cust.Email}`} className="flex items-center gap-1.5 text-sm text-sp-info">
                <Mail className="h-4 w-4" /> <span className="truncate">{cust.Email}</span>
              </a>
            )}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 p-3">
          {cust.phone ? (
            <a href={`tel:${cust.phone}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-sp-line text-sm font-semibold hover:bg-sp-bg">
              <Phone className="h-4 w-4" /> Call
            </a>
          ) : (
            <span className="inline-flex h-11 items-center justify-center rounded-xl border border-sp-line text-sm text-sp-muted">No phone</span>
          )}
          {wa ? (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-sp-line text-sm font-semibold hover:bg-sp-bg">
              <WhatsAppLogo className="h-5 w-5" /> Chat
            </a>
          ) : (
            <span className="inline-flex h-11 items-center justify-center rounded-xl border border-sp-line text-sm text-sp-muted">—</span>
          )}
          {directions ? (
            <a href={directions} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-sp-line text-sm font-semibold hover:bg-sp-bg">
              <Navigation className="h-4 w-4" /> Go
            </a>
          ) : (
            <span className="inline-flex h-11 items-center justify-center rounded-xl border border-sp-line text-sm text-sp-muted">No map</span>
          )}
        </div>
      </Card>

      {/* Actions */}
      <div className="grid grid-cols-2 gap-3">
        {actions.map(({ key, icon: Icon, label, onClick }) => (
          <button
            key={key}
            type="button"
            onClick={onClick}
            className="flex min-h-20 flex-col items-start justify-between gap-2 rounded-2xl border border-sp-line bg-sp-surface p-4 text-left text-sm font-semibold transition hover:border-sp-ink/30"
          >
            <Icon className="h-5 w-5 text-sp-muted" />
            {label}
          </button>
        ))}
      </div>

      {/* online-store loyalty points (shows only when the store runs loyalty or the customer has points) */}
      <LoyaltyCard customerId={String(cust._id)} />

      <Card>
        <CardTitle>Sales insight</CardTitle>
        <div className="p-2">
          <GenerealSalesMargin yearlysales={Sales} warehouses={[]} />
        </div>
      </Card>

      {/* Details: the same fields as the desktop form */}
      <div id="cust-details" className="scroll-mt-20">
        <Section title="Details" icon={SquarePen} open={open.details} onToggle={() => toggle("details")}>
          <div className="space-y-6 p-4">
            <fieldset className="space-y-4">
              <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-sp-muted">Identity</legend>
              <Field label="Profile image">
                <input type="file" name="Image" accept="image/*" onChange={handleChange} className="block w-full text-sm file:mr-3 file:h-10 file:rounded-xl file:border-0 file:bg-sp-bg file:px-4 file:font-semibold" />
              </Field>
              {txt("Business name", "Username")}
              {txt("Customer code", "CustomerCode", { disabled: true, readOnly: true })}
              {txt("Tax ID (TIN)", "TIN")}
              {txt("Industry", "industryType")}
              <Field label="Customer type">
                <Select name="customerType" value={formData.customerType || ""} onChange={handleChange}>
                  <option value="">Select type</option>
                  <option value="Business">Business</option>
                  <option value="Individual">Individual</option>
                </Select>
              </Field>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-sp-muted">Contact</legend>
              {txt("Email", "Email", { type: "email", inputMode: "email" })}
              {txt("Phone", "phone", { type: "tel", inputMode: "tel" })}
              {txt("Contact person", "contactPerson")}
              <Field label="Date of birth (optional)" hint={cust.birthdayWishedOn ? `Last birthday email: ${cust.birthdayWishedOn}` : undefined}>
                <Input name="dateOfBirth" type="date" max={new Date().toISOString().slice(0, 10)} value={formData.dateOfBirth || ""} onChange={handleChange} />
              </Field>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-sp-muted">Location</legend>
              {txt("Country", "country")}
              <Field label="State">
                <Select name="state" value={formData.state || formData.State || ""} onChange={handleChange}>
                  <option value="">Select state</option>
                  {(data.AllStates || []).map((s, i) => (
                    <option key={i} value={s.value || s}>
                      {s.label || s}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Address">
                <Input name="billingAddress" value={formData.billingAddress || formData.street || ""} onChange={handleChange} />
              </Field>
              {txt("Region", "Region")}
              {txt("Merchandiser", "merchandiser")}
              <div className="grid grid-cols-2 gap-3">
                {txt("Latitude", "latitude", { inputMode: "decimal" })}
                {txt("Longitude", "longitude", { inputMode: "decimal" })}
              </div>
            </fieldset>
          </div>
        </Section>
      </div>

      {/* Money: balance, credit, price list, terms, journal */}
      <div id="cust-money" className="scroll-mt-20">
        <Section title="Money and terms" icon={WalletIcon} open={open.money} onToggle={() => toggle("money")}>
          <div className="space-y-4 p-4">
            <Field label={owingDays != null ? `Debt incurred: ${owingDays} day(s) ago` : "Not in debt"}>
              {user.isAdmin ? (
                <div className="space-y-2">
                  <Input
                    type="number"
                    step="any"
                    inputMode="decimal"
                    value={BalanceData.Debt}
                    onChange={(e) => {
                      const parsed = parseFloat(e.target.value) || 0;
                      setBalanceData((prev) => ({ ...prev, Debt: parsed }));
                    }}
                  />
                  <Button variant="danger" className="w-full" onClick={() => UpdateCustomerBalance(BalanceData.Debt, "Debt")}>
                    Update balance
                  </Button>
                </div>
              ) : (
                <p className="rounded-xl bg-sp-bg px-4 py-3 font-semibold tabular-nums">{formData.Debt?.toLocaleString()}</p>
              )}
            </Field>

            {cust.isVerified && (
              <>
                <Field label="Credit limit">
                  {user.EditCreditLimit ? (
                    <div className="space-y-2">
                      <Input
                        type="number"
                        step="any"
                        min={0}
                        inputMode="decimal"
                        defaultValue={formData.creditLimit}
                        onBlur={(e) => {
                          const parsed = parseFloat(e.target.value) || 0;
                          if (parsed < 0) {
                            ErrorMessage("Value less than 0 is not allowed");
                            e.target.value = 0;
                            return;
                          }
                          setcreditLimit(parsed);
                        }}
                      />
                      <Button variant="success" className="w-full" onClick={() => UpdateCustomerBalance(creditLimit, "creditLimit")}>
                        Update credit limit
                      </Button>
                    </div>
                  ) : (
                    <p className="rounded-xl bg-sp-bg px-4 py-3 font-semibold tabular-nums">{formData.creditLimit?.toLocaleString()}</p>
                  )}
                </Field>
                <Field label="Credit rating (0 to 5)">
                  <Input name="creditRating" type="number" min={0} max={5} inputMode="numeric" value={formData.creditRating || 0} onChange={handleChange} />
                </Field>
              </>
            )}

            <Field label="Price list">
              <Select name="priceList" value={formData.priceList || ""} onChange={handleChange}>
                <option value="">Select price list</option>
                <option value={cust.priceList}>{pricelistSetter(cust.priceList, business)}</option>
                {PriceList?.data?.map((pl) => (
                  <option key={pl._id} value={pl.Name}>
                    {pricelistSetter(pl.Name, business)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Payment terms">
              <Select name="paymentTerms" value={formData.paymentTerms || ""} onChange={handleChange}>
                <option value="">Select terms</option>
                <option value="Cash on Delivery">Cash on Delivery</option>
                <option value="Credit customer">Credit customer</option>
                <option value="Payment before delivery">Payment before delivery</option>
              </Select>
            </Field>
            <Field label="Journal">
              <Select name="BankJournal" value={formData.BankJournal || ""} onChange={handleChange}>
                <option value="">Select journal</option>
                {data.Accounts?.map((acc) => (
                  <option key={acc._id} value={acc._id}>
                    {acc.NAME}
                    {acc._id === cust.BankJournal ? " [CURRENT]" : ""}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Section>
      </div>

      {/* Status flags */}
      <Section title="Status" icon={ShieldCheck} open={open.status} onToggle={() => toggle("status")}>
        <div className="space-y-2 p-4">
          {cust.Email && (
            <label className="flex items-center gap-3 rounded-xl border border-sp-line px-4 py-3 text-[15px]">
              <input type="checkbox" name="NewsFeedSubscription" checked={!!formData.NewsFeedSubscription} onChange={handleChange} className="h-5 w-5 accent-sp-ink" />
              Send quarterly statement
            </label>
          )}
          <label className="flex items-center gap-3 rounded-xl border border-sp-line px-4 py-3 text-[15px]">
            <input type="checkbox" name="isVerified" checked={!!formData.isVerified} onChange={handleChange} className="h-5 w-5 accent-sp-ink" />
            Verified
          </label>
          <label className="flex items-center gap-3 rounded-xl border border-sp-line px-4 py-3 text-[15px]">
            <input type="checkbox" name="blocked" checked={!!formData.blocked} onChange={handleChange} className="h-5 w-5 accent-sp-ink" />
            {formData.blocked ? "Unblock customer" : "Block customer"}
          </label>
        </div>
      </Section>

      {/* Service: people, warehouse, shipping, route days, plans */}
      <div id="cust-service" className="scroll-mt-20">
        <Section title="Service" icon={Truck} open={open.service} onToggle={() => toggle("service")} meta={repName}>
          <div className="space-y-4 p-4">
            <Field label="Sales person">
              <Select name="salesPerson" value={formData.salesPerson || ""} onChange={handleChange}>
                <option value="">Select sales person</option>
                {salesPerson.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.firstName} {p.lastName}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Manager">
              <Select name="accountManager" value={formData.accountManager || ""} onChange={handleChange}>
                <option value="">Select manager</option>
                {salesPerson.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.firstName} {p.lastName}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Service warehouse">
              <Select name="location" value={formData.location || ""} onChange={handleChange}>
                <option value="">Select warehouse</option>
                {data.wh?.map((w) => (
                  <option key={w._id} value={w._id}>
                    {w.WHName}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Preferred shipping method">
              <Select name="preferredShippingMethod" value={formData.preferredShippingMethod || ""} onChange={handleChange}>
                <option value="">Select method</option>
                <option value="Air">Air</option>
                <option value="Sea">Sea</option>
                <option value="Land">Land</option>
              </Select>
            </Field>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Subscription plans</p>
              {!planRows.length ? (
                <p className="text-sm text-sp-muted">Not on any plan. Add customers from a plan&apos;s page in Subscriptions.</p>
              ) : (
                <ul className="divide-y divide-sp-line rounded-xl border border-sp-line">
                  {planRows.map((e) => (
                    <li key={e._id}>
                      <Row
                        href={`/${auth}/V4/subscription/subscription/${e.plan}`}
                        title={plans.get(String(e.plan))?.title || "Plan"}
                        meta={`${e.status}${e.nextBillDate && e.status !== "paused" ? ` · next bill ${e.nextBillDate}` : ""}`}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Section>
      </div>

      {user._id === cust.accountManager && standard && (
        <div id="cust-route" className="scroll-mt-20">
          <Section title="Route days" icon={CalendarDays} open={open.route} onToggle={() => toggle("route")}>
            <div className="p-4">
              <p className="mb-3 text-sm text-sp-muted">The days a sales rep should visit.</p>
              <DaySelector useCase="RouteDays" userData={userInfo} baseUrl={EXPRESS_PRIVATE_URL} id={cust._id} />
            </div>
          </Section>
        </div>
      )}

      <div id="cust-ledger" className="scroll-mt-20">
        <Section title="Ledger" icon={FileText} open={open.ledger} onToggle={() => toggle("ledger")} meta={`${data.transcations?.length || 0}`}>
          <Ledger rows={data.transcations || []} cust={cust} business={business} currency={currency} />
        </Section>
      </div>

      <Section title="Location" icon={MapPin} open={open.location} onToggle={() => toggle("location")}>
        <div className="p-3">
          {mapEmbed({ latitude: cust.latitude, longitude: cust.longitude, address: cust.state }) ? (
            <iframe
              title="Customer location"
              src={mapEmbed({ latitude: cust.latitude, longitude: cust.longitude, address: cust.state })}
              className="h-64 w-full rounded-xl border border-sp-line"
              loading="lazy"
            />
          ) : (
            <p className="py-6 text-center text-sm text-sp-muted">No location saved yet.</p>
          )}
        </div>
      </Section>

      <Section title="Sales pipeline" icon={History} open={open.pipeline} onToggle={() => toggle("pipeline")}>
        <div className="p-3">{open.pipeline && <CustomerSalesLoader customerParamId={customerParamId} customer={cust} business={business} Rep={salesPerson} />}</div>
      </Section>

      {helpdesk && (
        <div id="cust-tickets" className="scroll-mt-20">
          <Section title="Support tickets" icon={LifeBuoy} open={open.tickets} onToggle={() => toggle("tickets")} meta={`${data.SupportTicket?.length || 0}`}>
            <div className="space-y-3 p-3">
              <NewTicket customerId={cust?._id} />
              {data.SupportTicket?.length > 0 ? (
                <ul className="divide-y divide-sp-line rounded-xl border border-sp-line">
                  {data.SupportTicket.map((ticket, index) => (
                    <li key={ticket._id || index} className="space-y-1 px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-sp-muted">
                          {ticket.TicketId} · {ticket.SLA} · {day(ticket.createdAt)}
                        </p>
                        <Badge tone="muted">{ticket.status}</Badge>
                      </div>
                      {ticket.subject && <p className="text-sm font-semibold">{ticket.subject}</p>}
                      <p className="whitespace-pre-line text-sm">{ticket.comment}</p>
                      {(user.isAdmin || user.isHelpDeskOfficer) && (
                        <Link href={`/${auth}/V4/Helpdesk/Helpdesk?ticket=${ticket._id}`} className="inline-block text-xs font-semibold text-sp-info">
                          Open in Help Desk
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-sp-muted">No support tickets.</p>
              )}
            </div>
          </Section>
        </div>
      )}

      {canSave && (
        <Button variant="success" className="w-full" onClick={save}>
          <Save className="h-5 w-5" /> Save changes
        </Button>
      )}

      <p className="pb-2 text-center text-xs text-sp-muted">
        Registered {day(cust.createdAt)} · Updated {day(cust.updatedAt)}
      </p>

      <BottomBar aboveTabs>
        {canInvoice ? (
          <Button className="flex-1" onClick={handleCreateInvoice}>
            <Plus className="h-5 w-5" /> Create invoice
          </Button>
        ) : (
          <Button className="flex-1" onClick={() => GenerateSummary(cust._id)}>
            <PrinterIcon className="h-5 w-5" /> Print statement
          </Button>
        )}
        <Button variant="outline" onClick={() => setMore(true)} aria-label="More actions">
          <MoreHorizontal className="h-5 w-5" /> More
        </Button>
      </BottomBar>

      <Sheet open={more} onClose={() => setMore(false)} title="More actions">
        <Card className="divide-y divide-sp-line overflow-hidden">
          {canInvoice && <Row onClick={fromMore(() => GenerateSummary(cust._id))} leading={<PrinterIcon className="h-5 w-5 text-sp-muted" />} title="Print statement" meta="A PDF for a period you pick" />}
          {canPay && <Row onClick={fromMore(registerDownPayment)} leading={<WalletIcon className="h-5 w-5 text-sp-muted" />} title="Register down payment" />}
          {canSave && <Row onClick={fromMore(save)} leading={<Save className="h-5 w-5 text-sp-muted" />} title="Save changes" meta="Saves the details, money, status and service sections" />}
          <Row onClick={openSection("money")} leading={<WalletIcon className="h-5 w-5 text-sp-muted" />} title={user.isAdmin || user.EditCreditLimit ? "Balance and credit limit" : "Money and terms"} />
          <Row onClick={openSection("service")} leading={<Truck className="h-5 w-5 text-sp-muted" />} title="Sales person, manager and warehouse" />
          {user._id === cust.accountManager && standard && <Row onClick={openSection("route")} leading={<CalendarDays className="h-5 w-5 text-sp-muted" />} title="Route days" />}
          <Row onClick={openSection("ledger")} leading={<TrendingUp className="h-5 w-5 text-sp-muted" />} title="Ledger and Excel download" />
          {helpdesk && <Row onClick={openSection("tickets")} leading={<LifeBuoy className="h-5 w-5 text-sp-muted" />} title="New support ticket" />}
        </Card>

        {/* these two buttons run on their own; the sheet closes as they start (their dialogs open under it) */}
        {standard ? (
          <div className="flex flex-wrap gap-2" onClickCapture={() => setMore(false)}>
            {canPay && standard && (
              <InvoicePaymentForm
                customerId={cust._id}
                user={`${user.firstName} ${user.lastName}`}
                config={config}
                invoices={Sales.filter((inv) => inv.billStatus !== "Cancelled" && inv.paymentMethod < inv.grandTotal)}
                baseUrl={EXPRESS_PRIVATE_URL}
              />
            )}
            {standard && <AgingReportDownloader customer={cust} invoices={Sales} payments={data.transcations} Rep={repName} />}
          </div>
        ) : null}
      </Sheet>
    </form>
  );
}

function Ledger({ rows, cust, business, currency }) {
  const [page, setPage] = useState(1);
  const pages = Math.ceil(rows.length / LEDGER_PAGE);
  const current = rows.slice((page - 1) * LEDGER_PAGE, page * LEDGER_PAGE);
  const debt = Number(cust.Debt) || 0;

  if (!rows.length) return <p className="px-4 py-8 text-center text-sm text-sp-muted">No recent transactions found.</p>;

  return (
    <div>
      <ul className="divide-y divide-sp-line">
        {current.map((tx, i) => (
          <li key={i} className="flex items-start gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-medium" title={tx.ReferenceNo}>
                {tx.ReferenceNo}
              </p>
              <p className="text-xs text-sp-muted">
                {day(tx.Date)}
                {tx.CreditAmount > 0 && <span className="text-sp-accent"> · CR {money(tx.CreditAmount, currency)}</span>}
                {tx.DebitAmount > 0 && <span className="text-sp-bad"> · DR {money(tx.DebitAmount, currency)}</span>}
              </p>
            </div>
            <span className={`shrink-0 text-sm font-semibold tabular-nums ${tx.Balance < 0 ? "text-sp-accent" : ""}`}>{money(tx.Balance, currency)}</span>
          </li>
        ))}
      </ul>
      <div className="space-y-3 border-t border-sp-line p-3">
        <Pager page={page} pages={pages} onChange={setPage} />
        <Alert kind={debt < 0 ? "ok" : debt > 0 ? "warn" : "info"}>
          {debt < 0
            ? `${business.companyName} owes ${cust.Username} ${money2(Math.abs(debt), currency)}.`
            : debt > 0
              ? `${cust.Username} owes ${business.companyName} ${money2(debt, currency)}.`
              : "The account is settled."}
        </Alert>
        <ExcelDownloadBtn data={rows} page={`${String(cust.Username || "").substring(0, 8)} transaction`} />
      </div>
    </div>
  );
}
