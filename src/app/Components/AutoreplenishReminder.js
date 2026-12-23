"use client";

import React, { useState } from "react";

import { CheckCircleIcon } from "@heroicons/react/24/outline";

import api from "@/lib/api";

import {
  ErrorMessage,
  SuccessToast,
  plsWait,
} from "../../../Functions/Mics";

import { Button } from "@/components/ui/button";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { Input } from "@/components/ui/input";

import { Label } from "@/components/ui/label";

import { Badge } from "@/components/ui/badge";

// who may set stock monitoring (the backend checks the same: Functions/AutoReplenishCheck.js)
export const canSetMonitor = (user) =>
  Boolean(user && (user.isAdmin === true || user.wareHouseManager === true || user.raiseLpo === true));

export default function ReplenishFeature({
  storeProduct,
  business,
  user,
  baseUrl,
}) {
  const [open, setOpen] = useState(false);

  const [loading, setLoading] = useState(false);

  const [replenishLevel, setReplenishLevel] = useState(
    storeProduct.replenishMin || 0,
  );

  const [replenishQuantity, setReplenishQuantity] = useState(
    storeProduct.replenishQty || 0,
  );

  const [isReplenishing] = useState(
    storeProduct.autoReplenishment,
  );

  const handleSubmit = async () => {
    try {
      if (
        replenishLevel === "" ||
        replenishQuantity === ""
      ) {
        return ErrorMessage(
          "Replenish level and quantity are required.",
        );
      }

      setLoading(true);

      plsWait("");

      const response = await api.patch(
        `/api/Replenish/${storeProduct._id}`,
        {
          replenishLevel,

          replenishQuantity,
        },
      );

      const data = response.data || {};

      if (!response.ok) {
        throw new Error(
          data.error ||
            data.message ||
            response.error ||
            "Could not save the stock monitor",
        );
      }

      SuccessToast(
        data.message ||
          "Auto replenishment updated successfully",
      );

      setOpen(false);

      location.reload();
    } catch (error) {
      ErrorMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant={
            isReplenishing ? "default" : "secondary"
          }
          className={`gap-2 rounded-sm ${
            isReplenishing
              ? "bg-green-600 hover:bg-green-700 text-white"
              : "bg-gray-700 hover:bg-gray-900 text-white"
          }`}
        >
          {isReplenishing && (
            <CheckCircleIcon className="h-4 w-4" />
          )}

          {isReplenishing
            ? "Monitoring Active"
            : "Monitor Level"}
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Auto Replenishment Settings
          </DialogTitle>

          <DialogDescription>
            Checked every hour. When stock in this warehouse falls to the minimum level, the
            team gets a low-stock alert and, if a replenish quantity is set, a draft purchase
            order for it is made for the product&apos;s vendor (once until stock recovers).
            Set the level to 0 to switch monitoring off.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 bg-muted/40">
            <div className="min-w-0">
              <p className="font-medium text-sm break-words">
                {storeProduct.productName}
              </p>

              <p className="text-xs text-muted-foreground">
                Current Inventory Status
              </p>
            </div>

            <div className="flex gap-2">
              <Badge variant="outline">
                Case: {storeProduct.currentQty || 0}
              </Badge>

              <Badge variant="secondary">
                Pcs: {storeProduct.pcs || 0}
              </Badge>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="replenishLevel">
              Minimum Stock Level (Cases)
            </Label>

            <Input
              id="replenishLevel"
              type="number"
              min={0}
              value={replenishLevel}
              onChange={(e) =>
                setReplenishLevel(e.target.value)
              }
              placeholder="Enter minimum stock level"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="replenishQuantity">
              Replenish Quantity (Cases)
            </Label>

            <Input
              id="replenishQuantity"
              type="number"
              min={0}
              value={replenishQuantity}
              onChange={(e) =>
                setReplenishQuantity(e.target.value)
              }
              placeholder="Enter replenish quantity"
            />
            <p className="text-xs text-muted-foreground">
              Cases to order in the draft purchase order. 0: just alert, no draft.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>

          <Button
            onClick={handleSubmit}
            disabled={loading}
            className="bg-black hover:bg-gray-900 text-white"
          >
            {loading
              ? "Updating..."
              : "Save Configuration"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}