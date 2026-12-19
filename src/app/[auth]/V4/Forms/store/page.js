"use client"

import React from 'react'
const NaijaStates = require("naija-state-local-government");
import {PhotoIcon,UserCircleIcon,ChevronDownIcon,} from "@heroicons/react/24/outline";
import { useEffect, useState } from "react";
import { ErrorMessage,SuccessToast,plsWait } from "../../../../../../Functions/Mics";
import api from "@/lib/api";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Loader2, Warehouse } from "lucide-react";

// Warehouses beyond the plan's quota cost ₦2,000 each (backend lib/warehouseQuota.js):
//   GET /api/warehouses/quota · POST /api/warehouses/slot/pay → Paystack → back here (?slot=1)
// The form is kept in sessionStorage across the payment, so nothing has to be typed again.
const DRAFT_KEY = "bade-new-warehouse";
const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG")}`;
const emptyForm = () => ({ WHName: '', Tel: '', Email: '', Address: '', Region: '', InvRefNo: Math.random().toString(36).slice(-4) });

export default function StoreForm({business, user}) {
    const states = NaijaStates.states();
    const router = useRouter()
    const params = useSearchParams()
    const [formData, setFormData] = useState(emptyForm)
    const [quota, setQuota] = useState(null)
    const [blocked, setBlocked] = useState(null) // the 402 answer: { error, quota }
    const [paying, setPaying] = useState(false)

    const loadQuota = async () => {
      const r = await api.get("/api/warehouses/quota");
      if (r.ok) setQuota(r.data);
    };

    useEffect(() => {
      loadQuota();
      // back from paying for an extra warehouse: put the form back
      if (params.get("slot") === "1") {
        try {
          const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
          if (saved) setFormData({ ...emptyForm(), ...saved });
        } catch (_) { /* nothing saved */ }
        const p = params.get("payment");
        if (p === "applied" || p === "already-applied") SuccessToast("Paid: you can now create the warehouse.");
        else if (p === "failed") ErrorMessage("The payment didn't go through. Nothing was charged.");
        else if (p === "rejected") ErrorMessage("The payment couldn't be applied. BADE support has been told.");
      }
    }, [params]);

   const handleSubmit = async (e) => {
      e.preventDefault();
      plsWait('Creating New Store...⌛');
      setBlocked(null);

      const response = await api.post("/api/warehouse/create-new", formData);
      const data = response.data || {};

      if (data.success) {
        SuccessToast(data.success);
        sessionStorage.removeItem(DRAFT_KEY);
        setFormData(emptyForm());
        loadQuota();
        router.refresh();
        return;
      }
      if (response.status === 402 && data.code === "WAREHOUSE_QUOTA") {
        ErrorMessage("You've used all the warehouses your plan includes.");
        setBlocked(data);
        setQuota(data.quota);
        return;
      }
      ErrorMessage(data.error || response.error || 'Something went wrong');
    };

    // ₦2,000 for one more warehouse: keep the form, go to Paystack
    const payForSlot = async () => {
      setPaying(true);
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(formData));
      const r = await api.post("/api/warehouses/slot/pay", {});
      if (!r.ok || !r.data?.url) {
        setPaying(false);
        return ErrorMessage(r.data?.error || r.error || "Could not start the payment");
      }
      window.location.assign(r.data.url);
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    

  return (
    <>
        <div className="p-4 rounded border">
        <form className="space-y-5 mx-auto text-xs" onSubmit={handleSubmit}>
          <div className=" pb-2 ">
            <h2 className="text-base/7 font-semibold ">
              NEW STORE
            </h2>
            
          </div>

          <div className="">
            <h2 className="text-base/7 font-semibold ">
              Store Information
            </h2>
            <p className="mt-1 text-sm/6 ">
              Ensure to provide correct Information.
            </p>
            {quota && (
              <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Warehouse className="h-4 w-4" />
                Warehouses: {quota.used} of {quota.limit} used ({quota.included} in your {quota.plan || "current"} plan{quota.extra ? ` + ${quota.extra} paid` : ""}).
                {quota.left <= 0 && ` More cost ${naira(quota.slotPrice)} each.`}
              </p>
            )}
            {blocked && (
              <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                <p>{blocked.error}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" onClick={payForSlot} disabled={paying}>
                    {paying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Pay {naira(blocked.quota?.slotPrice || 2000)} for one more warehouse
                  </Button>
                  {blocked.quota?.upgradeTo && (
                    <Button type="button" variant="outline" onClick={() => router.push(`/${window.location.pathname.split("/")[1]}/V4/Settings`)}>
                      Upgrade to {blocked.quota.upgradeTo} instead
                    </Button>
                  )}
                </div>
                <p className="mt-2 text-xs opacity-80">What you typed is kept: after paying you come back here to create it.</p>
              </div>
            )}

            <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-6">
              <div className="sm:col-span-3">
                <label
                  htmlFor="WHName"
                  className="block text-sm/6 font-medium "
                >
                  Name
                </label>
                <div className="mt-2">
                  <input
                    id="WHName"
                    name="WHName"
                    type="text"
                    required
                    value={formData.WHName}
                    onChange={handleChange}
                    autoComplete="Name"
                    className="block w-full rounded-md  px-3 py-1.5 text-base  outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm/6"
                  />
                </div>
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="Tel"
                  className="block text-sm/6 font-medium "
                >
                 Telephone 
                </label>
                <div className="mt-2">
                  <input
                    id="Tel"
                    name="Tel"
                    type="tel"
                    value={formData.Tel}
                    onChange={handleChange}
                    autoComplete="Tel"
                    className="block w-full rounded-md  px-3 py-1.5 text-base  outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm/6"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 sm:col-start-1">
                <label
                  htmlFor="Email"
                  className="block text-sm/6 font-medium "
                >
                  Email
                </label>
                <div className="mt-2">
                  <input
                    id="Email"
                    name="Email"
                    type="email"
                    value={formData.Email}
                    onChange={handleChange}
                    autoComplete="Email"
                    className="block w-full rounded-md  px-3 py-1.5 text-base  outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm/6"
                  />
                </div>
              </div>

              
              <div className="sm:col-span-2">
                <label
                  htmlFor="Region"
                  className="block text-sm/6 font-medium "
                >
                 State
                </label>
                <div className="mt-2 grid grid-cols-1">
                  <select
                    id="Region"
                    name="Region"
                    value={formData.Region}
                     onChange={handleChange}
                    autoComplete="Region"
                    className="col-start-1 w-full row-start-1 appearance-none rounded-md  py-1.5 pr-8 pl-3 text-base  outline-1 -outline-offset-1 outline-gray-300 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm/6"
                  >
                    <option value="">Choose...</option>
                    {states.map((state, index) => (
                      <option value={state} key={index}>
                        {state}
                      </option>
                    ))}
                  </select>
                  <ChevronDownIcon
                    aria-hidden="true"
                    className="pointer-events-none col-start-1 row-start-1 mr-2 size-5 self-center justify-self-end text-gray-500 sm:size-4"
                  />
                </div>
              </div>
             
              <div className="col-span-full">
                <label
                  htmlFor="Address"
                  className="block text-sm/6 font-medium "
                >
                  Store Address
                </label>
                <div className="mt-2">
                  <input
                    onChange={handleChange}
                    value={formData.Address}
                    required
                    id="Address"
                    name="Address"
                    type="text"
                    autoComplete="Address"
                    className="block w-full rounded-md  px-3 py-1.5 text-base  outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm/6"
                  />
                </div>
              </div>
             
            </div>
          </div>

              <div className="mt-6 flex items-center justify-end gap-x-6">
              <Button type="submit" variant='default' className="erp-save">
                  Create new Store
              </Button>
              </div>
        </form>
      </div>
    </>
  )
}
