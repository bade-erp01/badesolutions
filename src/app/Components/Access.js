"use client";
import api from "@/lib/api";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ErrorMessage, plsWait, SuccessToast } from "../../../Functions/Mics";
import { Encrypt } from "../../../Functions/Functions";
import { Combobox } from "@headlessui/react";
import { confirm } from "@/lib/feedback";
import { Switch } from "@/components/ui/switch";
import AccessLabel from "./AccessLabel";

export default function AccessControl({
  TenantData,
  userInfo,
  businessInfo,
  data,
}) {
  const [businessModules] = useState([...businessInfo.modules]);
  const [formData, setFormData] = useState({ ...data });
  const router = useRouter();

  const buisnessFinder = (id) => {
    const biz = TenantData.find((item) => item._id === id);
    return biz?.companyName || "N/A";
  };

  // backend: admins only, apps from this business's own modules (src/lib/api.js session).
  // The switch shows formData.Apps, so it is updated from the answer ({ granted }) at once:
  // no page reload needed.
  const [appBusy, setAppBusy] = useState("");
  const UpdateEmployeeModules = async (id, object) => {
    if (appBusy) return;
    setAppBusy(object.Name);
    try {
      plsWait("Attempting remote access on user Work space");
      const r = await api.patch(`/api/users/${id}/apps`, { appId: object._id });
      if (!r.ok) throw new Error(r.error);
      const granted = r.data?.granted;
      setFormData((prev) => {
        const apps = (prev.Apps || []).filter((a) => a.Name !== object.Name);
        const add = granted === undefined ? !(prev.Apps || []).some((a) => a.Name === object.Name) : granted;
        return { ...prev, Apps: add ? [...apps, { Name: object.Name, url: object.url, icon: object.icon, _id: object._id }] : apps };
      });
      SuccessToast(r.data.message);
      router.refresh();
    } catch (error) {
      ErrorMessage(error.message);
    } finally {
      setAppBusy("");
    }
  };

  const handleChange = async (e) => {
    const { name,  checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: checked,
    }));
   
    plsWait("Updating user access...")
    // the id stays Encrypt()-ed until the backend takes plain ids
    const r = await api.patch(`/api/updateUser/${Encrypt(formData._id)}`, { [name]: checked });
    const response = r.data || { error: r.error };

    if (response.message) {
      SuccessToast(response.message);
      router.refresh();
    } else {
      ErrorMessage(response.error || "Failed to update user access");
    }
  };

  const handleChange2 = async (e) => {
    const { name } = e.target;
    const selectedAppName = name;
    const selectedModule = businessModules.find(
      (mod) => mod.Name === selectedAppName,
    );

    if (selectedModule) {
      UpdateEmployeeModules(formData._id, selectedModule);
    }
  };

  return (
    <form>
      <fieldset className="grid grid-cols-1">
        <legend className="text-sm/6 font-semibold">
          Assign Operational Access
        </legend>
        <div className="flex flex-wrap gap-4 p-4">
          {/* Individual permission toggles using shadcn Switch */}
          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="createCustomer">Create Customer</AccessLabel>
            <Switch
              checked={formData.createCustomer || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "createCustomer", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="createProduct">Create Product</AccessLabel>
            <Switch
              checked={formData.createProduct || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "createProduct", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="createVendor">Create Vendor</AccessLabel>
            <Switch
              checked={formData.createVendor || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "createVendor", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="editCustomer">Update Customer</AccessLabel>
            <Switch
              checked={formData.editCustomer || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "editCustomer", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="editProduct">Update Products</AccessLabel>
            <Switch
              checked={formData.editProduct || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "editProduct", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="editPurchasePrice">Update Buying Price</AccessLabel>
            <Switch
              checked={formData.editPurchasePrice || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "editPurchasePrice", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="isCFO">Chief Financial Officer</AccessLabel>
            <Switch
              checked={formData.isCFO || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "isCFO", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="editVendor">Update Vendor</AccessLabel>
            <Switch
              checked={formData.editVendor || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "editVendor", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="raiseInvoice">Raise Invoice</AccessLabel>
            <Switch
              checked={formData.raiseInvoice || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "raiseInvoice", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="raiseLpo">Raise Purchase Order</AccessLabel>
            <Switch
              checked={formData.raiseLpo || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "raiseLpo", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="creditOfficer">Credit Officer</AccessLabel>
            <Switch
              checked={formData.creditOfficer || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "creditOfficer", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="AssetManager">Asset Manager</AccessLabel>
            <Switch
              checked={formData.AssetManager || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "AssetManager", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="expenseUser">Create Expense</AccessLabel>
            <Switch
              checked={formData.expenseUser || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "expenseUser", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="expenseApprover">Expense Approver</AccessLabel>
            <Switch
              checked={formData.expenseApprover || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "expenseApprover", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="expenseManager">Expense Manager</AccessLabel>
            <Switch
              checked={formData.expenseManager || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "expenseManager", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="notifySalesOrder">Notify Sales Order</AccessLabel>
            <Switch
              checked={formData.notifySalesOrder || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "notifySalesOrder", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="postVendorPayment">Register Vendor Payment</AccessLabel>
            <Switch
              checked={formData.postVendorPayment || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "postVendorPayment", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="postPayment">Register Customer Payment</AccessLabel>
            <Switch
              checked={formData.postPayment || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "postPayment", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="EditCreditLimit">Edit Credit Limit</AccessLabel>
            <Switch
              checked={formData.EditCreditLimit || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "EditCreditLimit", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="notifyPricelistChange">Notify pricelist update</AccessLabel>
            <Switch
              checked={formData.notifyPricelistChange || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "notifyPricelistChange", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="notifyPriceChange">Notify Buying Price Change</AccessLabel>
            <Switch
              checked={formData.notifyPriceChange || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "notifyPriceChange", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          {/* Events & Ticketing app: manage events and tickets / check tickets in at the door (administrators set these) */}
          {(businessInfo?.modules || []).some((m) => String(m?.url || "").toLowerCase() === "events") && (
            <>
              <div className="flex items-center justify-between w-full max-w-md">
                <AccessLabel user={formData} field="eventManager">Event Manager</AccessLabel>
                <Switch
                  checked={formData.eventManager || false}
                  onCheckedChange={(checked) => handleChange({ target: { name: "eventManager", checked } })}
                />
              </div>
              <div className="flex items-center justify-between w-full max-w-md">
                <AccessLabel user={formData} field="eventCheckIn">Event Check-in (door)</AccessLabel>
                <Switch
                  checked={formData.eventCheckIn || false}
                  onCheckedChange={(checked) => handleChange({ target: { name: "eventCheckIn", checked } })}
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="isHRM">Human Resource Manager</AccessLabel>
            <Switch
              checked={formData.isHRM || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "isHRM", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="allowInternalTransfers">Approve Transfers / Purchase</AccessLabel>
            <Switch
              checked={formData.allowInternalTransfers || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "allowInternalTransfers", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="isHelpDeskOfficer">Help-Desk Officer</AccessLabel>
            <Switch
              checked={formData.isHelpDeskOfficer || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "isHelpDeskOfficer", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="cancelInvoice">Cancel Invoice</AccessLabel>
            <Switch
              checked={formData.cancelInvoice || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "cancelInvoice", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="requestLeave">Request Leave</AccessLabel>
            <Switch
              checked={formData.requestLeave || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "requestLeave", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="approveLeave">Approve Leave</AccessLabel>
            <Switch
              checked={formData.approveLeave || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "approveLeave", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="isAccountant">Accountant</AccessLabel>
            <Switch
              checked={formData.isAccountant || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "isAccountant", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="c_levelDash">C-level Dashboard</AccessLabel>
            <Switch
              checked={formData.c_levelDash || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "c_levelDash", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          <div className="flex items-center justify-between w-full max-w-md">
            <AccessLabel user={formData} field="ReportUser">Report User</AccessLabel>
            <Switch
              checked={formData.ReportUser || false}
              onCheckedChange={(checked) => {
                const fakeEvent = { target: { name: "ReportUser", checked } };
                handleChange(fakeEvent);
              }}
            />
          </div>

          {userInfo?.isDev === true && (
            <SalesPortalAccess
              user={formData}
              onChanged={(checked) => setFormData((prev) => ({ ...prev, isSalesRep: checked }))}
            />
          )}
        </div>
      </fieldset>

      {/* Modular Application Access */}
      <hr />
      {businessInfo?.subscriptionplan?.trim() !== "Basic" && (
        <div className="mt-10 space-y-10">
          <fieldset className="grid grid-cols-4">
            <legend className="text-sm/6 font-semibold col-span-4">
              Push Modular Application Access
            </legend>
            <div className="mt-6 col-span-4 space-y-1">
              {businessInfo?.modules && Array.isArray(businessInfo.modules) && businessInfo.modules.length > 0 ? (
                businessInfo.modules.filter((app) => app.url !== "employee").map((app, index) => {
                  const isChecked = formData.Apps?.some((a) => a.Name === app.Name) || false;

                  return (
                    <div key={index} className="flex items-center justify-between py-3 border-b last:border-b-0 px-2 hover:rounded-lg">
                      <AccessLabel user={formData} help={{ can: `will have ${app?.Name || "this app"} in the menu and can open it.`, note: "What they can do inside it depends on the accesses above." }}>
                        {app?.Name || ""}
                      </AccessLabel>
                      <Switch
                        checked={isChecked}
                        disabled={Boolean(appBusy)}
                        onCheckedChange={(checked) => {
                          const fakeEvent = { target: { name: app.Name, checked } };
                          handleChange2(fakeEvent);
                        }}
                      />
                    </div>
                  );
                })
              ) : (
                <p className="text-gray-500">No business apps available.</p>
              )}
            </div>
          </fieldset>
        </div>
      )}

      <hr />

      {userInfo?.isDev && (
        <>
          <AssignTenantDropdown businessData={TenantData} businessInfo={businessInfo} userInfo={userInfo} data={data}/>

          <div className="mt-10">
            <h3 className="text-sm font-semibold mb-3">
              Assigned Tenants
            </h3>
            <div className="flex flex-wrap gap-2">
              {data?.toogledTenants?.filter((tenant) => tenant.tenantIds !== data.tenantId).map((tenant) => (
                <span
                  key={tenant._id}
                  className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium  border border-blue-200 hover:transition-colors duration-200"
                >
                  {buisnessFinder(tenant.tenantIds)}
                  <button
                    onClick={() => handleRemoveTenant(tenant._id)}
                    className="ml-2 text-red-500 hover:text-red-700 focus:outline-none"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          </div>
        </>
      )}
    </form>
  );
}

import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

// Sales Portal access uses a Field sales seat (backend lib/fieldSales.js). A user with access is
// a portal-only account. Only BADE staff (isDev) give or take it away (owner, 2026-12-01: an admin
// ticking it locked a chairman out of the ERP); the seats come from
// GET /api/field-sales/seats and the backend refuses access when every seat is taken.
function SalesPortalAccess({ user, onChanged }) {
  const router = useRouter();
  const [seats, setSeats] = useState(null);
  const [busy, setBusy] = useState(false);
  const has = user.isSalesRep === true;

  const load = async () => {
    const r = await api.get("/api/field-sales/seats");
    if (r.ok) setSeats(r.data);
  };
  useEffect(() => {
    load();
  }, []);

  const full = seats?.mode === "paid" && seats.used >= seats.limit;
  const closed = seats?.mode === "closed";
  const blocked = !has && (full || closed);

  const toggle = async (checked) => {
    if (busy) return;
    if (checked) {
      const ok = await confirm({
        icon: "question",
        title: "Give Sales Portal access?",
        text: `${user.firstName || "This user"} will use the Sales Portal only (no ERP sign-in) and takes one Field sales seat.`,
        confirmText: "Give access",
      });
      if (!ok) return;
    }
    setBusy(true);
    const r = await api.patch(`/api/updateUser/${Encrypt(user._id)}`, { isSalesRep: checked });
    setBusy(false);
    if (r.ok && r.data?.message) {
      onChanged(checked);
      SuccessToast(checked ? "Sales Portal access given" : "Sales Portal access removed");
      load();
      router.refresh();
    } else {
      ErrorMessage(r.data?.error || r.error || "Couldn't change Sales Portal access");
    }
  };

  let note = "";
  if (seats?.mode === "paid") note = `${seats.used} of ${seats.limit} Field sales seat${seats.limit === 1 ? "" : "s"} in use.${full && !has ? " Add seats under Settings → Billing." : ""}`;
  else if (seats?.mode === "free") note = `Free until ${new Date(`${seats.freeUntil}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}; after that each user needs a Field sales seat (₦3,000/month). ${seats.used} user${seats.used === 1 ? " has" : "s have"} access.`;
  else if (closed) note = seats.message || "The Sales Portal needs Field sales. Buy seats under Settings → Billing.";

  return (
    <div className="w-full max-w-md space-y-1">
      <div className="flex items-center justify-between">
        <AccessLabel user={user} field="isSalesRep">Access sales portal</AccessLabel>
        <Switch checked={has} disabled={busy || blocked} onCheckedChange={toggle} aria-label="Access sales portal" />
      </div>
      {note && <p className={`text-xs ${blocked ? "text-red-600" : "text-muted-foreground"}`}>{note}</p>}
    </div>
  );
}

export function AssignTenantDropdown({
  businessInfo,
  businessData = [],
  userInfo,
  data,
}) {
  const [open, setOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [isAssigning, setIsAssigning] = useState(false);

  const handleTenantAssign = async (tenant) => {
    if (!tenant?._id) return;

    try {
      const ok = await confirm({
        title: "Assign Tenant?",
        text: `Are you sure you want to assign "${tenant.companyName}"?`,
        icon: "question",
        confirmText: "Yes, assign it",
        cancelText: "Cancel",
      });

      if (!ok) {
        setSelectedTenant(null);
        return;
      }

      setIsAssigning(true);
      plsWait("Assigning tenant...");

      const r = await api.post(`/api/assign-tenant/${Encrypt(data._id)}`, { tenantId: Encrypt(tenant._id) });
      const resData = r.data || {};

      if (!r.ok) {
        throw new Error(resData?.error || resData?.message || r.error || "Failed to assign tenant.");
      }

      SuccessToast(resData.message || "Tenant assigned successfully.");
      setSelectedTenant(null);
      setOpen(false);
      window.location.reload();
    } catch (error) {
      setSelectedTenant(null);
      ErrorMessage(error.message || "Something went wrong");
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <div className="mt-10 space-y-6">
      <div>
        <h3 className="text-sm font-semibold mb-3">Assign Tenant</h3>

        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="w-full justify-between"
              disabled={isAssigning}
            >
              {selectedTenant
                ? selectedTenant.companyName
                : "Search and select tenant..."}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>

          <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
            <Command>
              <CommandInput placeholder="Search tenant..." />
              <CommandList>
                <CommandEmpty>No tenants found.</CommandEmpty>
                <CommandGroup>
                  {businessData.map((tenant) => (
                    <CommandItem
                      key={tenant._id || tenant.tenantId}
                      value={tenant.companyName}
                      onSelect={() => {
                        setSelectedTenant(tenant);
                        setOpen(false);
                        handleTenantAssign(tenant); // ← fixed here
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          selectedTenant?._id === tenant._id
                            ? "opacity-100"
                            : "opacity-0"
                        )}
                      />
                      {tenant.companyName || "Unnamed Tenant"}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}