"use client";
import Fold from "@/components/erp/Fold";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import {
  plsWait,
  ErrorMessage,
  SuccessToast,
} from "../../../../../../../Functions/Mics";
import api from "@/lib/api";
import { askFor, notice } from "@/lib/feedback";
import moment from "moment";
import { useEffect, Suspense } from "react";
import ImageUploader from "@/app/Components/ImageUploade";
import {
  EXPRESS_PRIVATE_URL,
  pricelistSetter,
} from "../../../../../../../Functions/Functions";
import { driver } from "driver.js";
import "driver.js/dist/driver.css"; // Make sure the CSS is imported!
import { useState } from "react";
import CreateFocButton from "@/app/Components/CreatefocButton";
import DeleteButton from "@/app/Components/DeleteProduct";
import AutoreplenishReminder, { canSetMonitor } from "@/app/Components/AutoreplenishReminder";
import ExcelDownloadBtn from "@/app/Components/ExcelDownloadBtn";
import StoreReviewsPanel from "@/app/Components/StoreReviewsPanel";
import DigitalFiles from "@/app/Components/DigitalFiles";
import Image from "next/image";
import SuspenenseFallBack from "@/app/Components/SuspenenseFallBack";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// Information section: one look for every field
const infoLabelCls = "block text-sm/6 font-medium";
const infoInputCls =
  "block w-full rounded-md bg-background px-3 py-1.5 text-base outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm/6";

export default function SingleProductpage({
  userInfo,
  businessInfo,
  Backdata,
  vendor,
  storeProducts,
}) {
  const [user] = useState(userInfo);
  const [data] = useState(Backdata);
  const [StoreProduct] = useState(storeProducts);
  const navigation = useParams();
  const router = useRouter();
  const [isOpen4, setisOpen4] = useState(false);
  const [isOpen3, setIsOpen3] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const link = `/${navigation.auth}/V4/product/product/${Backdata.CopyID}`;
  const [BuyingPrice, setBuyingPrice] = useState({
    BuyingPrice:
      Number(Backdata?.BuyingPrice) || Number(Backdata?.vendor_Price) || 0,
  });

  useProductEditTour(Backdata.Name); // for driver

  const uploadFiles = async (id, module) => {
    try {
      const picked = await askFor({
        title: "Select File",
        confirmText: "OK",
        fields: [{ name: "files", type: "file", accept: "image/*" }],
      });
      const file = picked?.files?.[0];
      if (file) {
        plsWait("Uploading...");
        const reader = new FileReader();
        reader.onload = async (e) => {
          // Resize image
          const img = new window.Image();
          img.onload = async () => {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            const maxWidth = 800; // Set your desired max width
            const maxHeight = 600; // Set your desired max height
            let width = img.width;
            let height = img.height;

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

            const resizedImage = canvas.toDataURL("image/jpeg", 0.7); // Adjust quality as needed

            const request = await api.post(
              `/api/images/upload?id=${id}&module=${module}`,
              { image: resizedImage },
            );

            const response = request.data || {};
            if (response.message) {
              notice({
                title: "Your uploaded File",
                image: resizedImage,
                closeText: "OK",
              });
              location.reload();
            }
          };
          img.src = e.target.result;
        };
        reader.readAsDataURL(file);
      }
    } catch (error) {
      ErrorMessage("Error uploading file:", error.message);
    }
  };

  const [formData, setFormData] = useState({ ...data });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData((prev) => {
      // Special handling for nested fields like VAT.$numberDecimal
      if (name.includes(".")) {
        const [parent, child] = name.split(".");
        return {
          ...prev,
          [parent]: {
            ...prev[parent],
            [child]: type === "checkbox" ? checked : value,
          },
        };
      }

      // Normal fields
      return {
        ...prev,
        [name]: type === "checkbox" ? checked : value,
      };
    });
  };

  // update vendor prce
  const UpdateBuyingPrice = async (value) => {
    try {
      plsWait("Updating Buying price...");

      const priceValue = parseFloat(value);
      if (isNaN(priceValue) || priceValue <= 0) {
        throw new Error("Please enter a valid buying price greater than zero.");
      }

      const response = await api.patch(
        `/api/${Backdata._id}/BuyingPrice_change`,
        {
          productId: Backdata._id,
          updatedBuyingPrice: priceValue,
        },
      );

      const data = response.data || {};

      if (response.ok && data.message) {
        SuccessToast(data.message);
        location.reload();
      } else {
        throw new Error(data.error || "Failed to update buying price.");
      }
    } catch (error) {
      ErrorMessage(error.message);
    }
  };

  // products supplied to order and digital products (session business.features.productKinds);
  // also shown on a product that already has one of those kinds, so it can go back to stock
  const kindNow = Backdata.kind || "stock";
  const showKind = (Boolean(businessInfo?.features?.productKinds) || kindNow !== "stock") && !Backdata.FOCID && !Backdata.isAservice;

  const handleSubmit = async (e) => {
    try {
      e.preventDefault();
      plsWait("Updating Product...");
      const form = {
        Name: formData.Name,
        category: formData.category,
        image: formData.image,
        Vendor: formData.vendor,
        UMO: formData.UMO,
        color: formData.color,
        Description: formData.Description,
        Sellable: formData.Sellable,
        Manufacturer: formData.Manufacturer,
        VAT: formData.VAT.$numberDecimal,
        Pieces: formData.Pieces,
        Manufacture_code: formData.Manufacture_code,
        Vendor: formData.Vendor,
        Subcategory: formData.Subcategory,
        Nafdac: formData.Nafdac,
        weightKg: formData.weightKg ?? "",
        LeadTime: formData.LeadTime,
        // online-store returns (backend lib/store/returns.js): on unless switched off
        returnable: formData.returnable !== false,
        // how it is supplied (backend lib/products/kindChange.js): sent only where the choice is shown;
        // the server refuses a change while there is stock or an open bill, order or transfer
        ...(showKind ? { kind: formData.kind || "stock" } : {}),
        // supplied to order: whether a return goes back to the business or to the supplier
        ...(showKind && formData.kind === "toOrder" ? { returnsTo: formData.returnsTo === "supplier" ? "supplier" : "business" } : {}),
      };
      const r = await api.patch(
        `/api/Products/${Backdata._id}/edit`,
        form,
      );
      if (!r.ok) throw new Error(r.error);
      const data = r.data;

      if (data && data.result) {
        SuccessToast(data.result);
        router.refresh();
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      ErrorMessage(error.message);
    }
  };

  return (
    <Suspense fallback={<SuspenenseFallBack pagedata={`${data.Name}`} />}>
      <div className="p-4 rounded border-0 border-2-black animate__animated animate__fadeInUpBig animate__delay-2s">
        <form className="space-y-5 mx-auto" onSubmit={handleSubmit}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h3 className="text-xl sm:text-2xl font-semibold tracking-tight min-w-0 break-words">
              {data.Name.charAt(0).toUpperCase() + data.Name.slice(1)}
            </h3>
            <Badge
              variant="secondary"
              className="max-w-[140px] truncate lowercase text-sm font-semibold px-2 py-0.5"
            >
              {formData.ADCcode || formData.ACDcode}
            </Badge>
          </div>

          {/* Avatar & Attachment */}
          <div className="flex flex-wrap gap-8 items-center py-4">
            {/* Avatar */}
            <div className="flex items-center space-x-6 max-w-full">
              <div
                onClick={() => {
                  uploadFiles(data._id, "product");
                }}
                className="rounded overflow-hidden flex items-center justify-center"
              >
                <Image
                  height={400}
                  width={400}
                  layout="intrinsic"
                  src={data.image || "/preview.png"}
                  alt="Avatar"
                  className="max-w-full h-auto object-cover transition-transform duration-500 group-hover:scale-110"
                  loading="eager"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  quality={100}
                  priority
                />
              </div>
            </div>

            {/* Divider */}
            <div className="hidden md:block h-24 border-l border-gray-200 mx-6"></div>

            {/* qrcode */}
            {data.QrCode && (
              <div
                id="qrcode"
                className="w-28 h-28 rounded overflow-hidden bg-gradient-to-tr from-gray-200 to-gray-300 shadow-sm border-2 border-gray-300 flex items-center justify-center"
              >
                <Image
                  width={10}
                  height={10}
                  src={data.QrCode || ""}
                  alt="QrCode"
                  className="w-full h-full object-cover"
                  loading="eager"
                  priority={true}
                  quality={100}
                />
              </div>
            )}
          </div>

          {/* Sales Insight */}
          <Fold title="Sales insight" summary="Total sales and the monthly trend">
            <ProductChart
              productId={Backdata._id}
              productName={Backdata.Name}
              umo={Backdata.UMO}
              business={businessInfo}
              user={userInfo}
            />
          </Fold>
          {/* a digital product's files for download (backend lib/digital/files.js); not inside the
              reviews fold, which hides it behind "Reviews and ratings" on V5 phones */}
          {Backdata.kind === "digital" && (
            <div className="my-6">
              <DigitalFiles productId={Backdata._id} canEdit={Boolean(user?.isAdmin || user?.editProduct)} />
            </div>
          )}
          {/* reviews: shoppers in the online store and the sales reps (components StoreReviewsPanel.js) */}
          <Fold title="Reviews and ratings" summary="From shoppers in your store and from your sales reps">
            <StoreReviewsPanel productId={Backdata._id} canHide={Boolean(user?.isAdmin || user?.editProduct)} repReviews={formData.comments} />
          </Fold>
          <div className="border rounded-lg overflow-hidden">
            <span
              onClick={() => setIsOpen3(!isOpen3)}
              className="w-full px-4 py-3 flex justify-between items-center text-left  font-medium transition"
            >
              <h2 className="text-base/7 font-semibold ">Information</h2>
              <svg
                className={`w-5 h-5 transform transition-transform duration-300 ${
                  isOpen3 ? "rotate-180" : ""
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </span>
            <div
              className={`px-4 py-3  transition-all duration-300 ${
                isOpen3 ? "block" : "hidden"
              }`}
            >
              <div className="space-y-8 pb-6">
                <p className="text-sm/6 text-muted-foreground">
                  Ensure to provide correct Information.
                </p>

                {/* ── Product details ── */}
                <section className="space-y-4">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Product details</h3>
                  <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="Name" className={infoLabelCls}>Name</label>
                      <div className="mt-2">
                        {!Backdata.FOCID && !Backdata.isAservice ? (
                          <input
                            id="Name"
                            name="Name"
                            type="text"
                            value={formData.Name}
                            required
                            onChange={handleChange}
                            autoComplete="Name-name"
                            className={infoInputCls}
                          />
                        ) : (
                          <>
                            <p className="flex min-h-9 items-center font-semibold">{formData.Name}</p>
                            <small title="Free of charge Product [FOC]">
                              {formData.CopyID && Backdata.isAservice && (
                                <Link href={`${link}`} className="text-blue-700">
                                  View alternate Product for {formData.Name}
                                </Link>
                              )}
                            </small>
                          </>
                        )}
                      </div>
                    </div>

                    <div>
                      <span className={infoLabelCls}>Product Code</span>
                      <p className="mt-2 flex min-h-9 items-center rounded-md bg-muted/50 px-3 font-semibold sm:text-sm/6">
                        {formData.ADCcode || formData.ACDcode || "—"}
                      </p>
                    </div>

                    <div>
                      <label htmlFor="category" className={infoLabelCls}>Product category</label>
                      <div className="mt-2">
                        <input
                          value={formData.category}
                          id="category"
                          name="category"
                          type="text"
                          onChange={handleChange}
                          autoComplete="category-level2"
                          className={infoInputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="Subcategory" className={infoLabelCls}>Product Sub-Category</label>
                      <div className="mt-2">
                        <input
                          value={formData.Subcategory}
                          id="Subcategory"
                          name="Subcategory"
                          type="text"
                          onChange={handleChange}
                          autoComplete="Subcategory-level2"
                          className={infoInputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="Vendor" className={infoLabelCls}>Vendor</label>
                      <div className="mt-2 grid grid-cols-1">
                        <select
                          id="Vendor"
                          name="Vendor"
                          required
                          onChange={handleChange}
                          autoComplete="stateOfOrigin"
                          className={`col-start-1 row-start-1 appearance-none pr-8 ${infoInputCls}`}
                        >
                          {(() => {
                            const Selectedvendor = vendor.find(
                              (person) => person._id === formData.Vendor,
                            );

                            if (Selectedvendor) {
                              return (
                                <option defaultValue={Selectedvendor._id}>
                                  {Selectedvendor.Name} [CURRENT]
                                </option>
                              );
                            } else {
                              return <option value="">Select one</option>;
                            }
                          })()}

                          {vendor.map((Vend) => (
                            <option key={Vend._id} value={Vend._id}>
                              {Vend.Name}
                            </option>
                          ))}
                        </select>
                        <ChevronDownIcon
                          aria-hidden="true"
                          className="pointer-events-none col-start-1 row-start-1 mr-2 size-5 self-center justify-self-end text-gray-500 sm:size-4"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="Manufacturer" className={infoLabelCls}>Manufacturer</label>
                      <div className="mt-2">
                        <input
                          value={formData.Manufacturer}
                          id="Manufacturer"
                          name="Manufacturer"
                          type="text"
                          onChange={handleChange}
                          autoComplete="postal-code"
                          className={infoInputCls}
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {/* ── Packaging & codes ── */}
                <section className="space-y-4 border-t pt-6">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Packaging &amp; codes</h3>
                  <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label htmlFor="UMO" className={infoLabelCls}>Standard Unit of Measure</label>
                      <div className="mt-2">
                        <input
                          value={formData.UMO}
                          id="UMO"
                          name="UMO"
                          type="text"
                          onChange={handleChange}
                          autoComplete="workTelephone"
                          className={infoInputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="Pieces" className={infoLabelCls}>Define Pieces in {formData.UMO || "Case"}</label>
                      <div className="mt-2">
                        <input
                          value={formData.Pieces}
                          id="Pieces"
                          required
                          name="Pieces"
                          onChange={handleChange}
                          type="number"
                          autoComplete="Pieces-level2"
                          className={infoInputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="Manufacture_code" className={infoLabelCls}>Bar Code</label>
                      <div className="mt-2">
                        <input
                          value={formData.Manufacture_code}
                          id="Manufacture_code"
                          name="Manufacture_code"
                          type="text"
                          onChange={handleChange}
                          autoComplete="Manufacture_code"
                          className={infoInputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="Nafdac" className={infoLabelCls}>Nafdac Reg No:</label>
                      <div className="mt-2">
                        <input
                          value={formData.Nafdac}
                          id="Nafdac"
                          name="Nafdac"
                          type="text"
                          onChange={handleChange}
                          autoComplete="Nafdac"
                          className={infoInputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="weightKg" className={infoLabelCls}>Weight of one {formData.UMO || "carton"} (kg)</label>
                      <div className="mt-2">
                        <input
                          value={formData.weightKg ?? ""}
                          id="weightKg"
                          name="weightKg"
                          type="number"
                          min="0"
                          max="1000"
                          step="0.01"
                          placeholder="For delivery prices"
                          onChange={handleChange}
                          autoComplete="off"
                          className={infoInputCls}
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2 lg:col-span-3">
                      <label htmlFor="returnable" className="flex items-start gap-2 text-sm">
                        <input
                          id="returnable"
                          name="returnable"
                          type="checkbox"
                          checked={formData.returnable !== false}
                          onChange={handleChange}
                          className="mt-0.5 h-4 w-4 accent-primary"
                        />
                        <span>
                          <span className="font-medium">Can be returned</span>
                          <span className="block text-xs text-muted-foreground">Online-store shoppers may ask to return it after delivery. Turn off for food, hygiene items and the like.</span>
                        </span>
                      </label>
                    </div>

                    {showKind && (
                      <div className="sm:col-span-2 lg:col-span-3">
                        <label htmlFor="kind" className={infoLabelCls}>How is it supplied?</label>
                        <div className="mt-2">
                          <select
                            id="kind"
                            name="kind"
                            value={formData.kind || "stock"}
                            onChange={handleChange}
                            className={infoInputCls}
                          >
                            <option value="stock">Kept in stock</option>
                            <option value="toOrder">Supplied to order by the vendor</option>
                            <option value="digital">Digital (a download)</option>
                          </select>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {(formData.kind || "stock") === "toOrder"
                            ? "You don't keep it. The vendor sends it when a customer orders, so no stock is counted."
                            : (formData.kind || "stock") === "digital"
                              ? "A file the customer downloads after paying. Nothing is counted or shipped."
                              : "Counted in your warehouses, as usual."}
                          {" "}It can only be changed while there is no stock on hand and it is on no open bill, purchase order or transfer.
                        </p>
                      </div>
                    )}

                    {showKind && formData.kind === "toOrder" && (
                      <div>
                        <label htmlFor="returnsTo" className={infoLabelCls}>Returns go to</label>
                        <div className="mt-2">
                          <select
                            id="returnsTo"
                            name="returnsTo"
                            value={formData.returnsTo === "supplier" ? "supplier" : "business"}
                            onChange={handleChange}
                            className={infoInputCls}
                          >
                            <option value="business">The business</option>
                            <option value="supplier">The supplier</option>
                          </select>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">Where a customer sends this product back.</p>
                      </div>
                    )}

                    <div>
                      <label htmlFor="LeadTime" className={infoLabelCls}>Lead Time</label>
                      <div className="mt-2">
                        <input
                          value={formData.LeadTime}
                          id="LeadTime"
                          name="LeadTime"
                          onChange={handleChange}
                          type="number"
                          autoComplete="LeadTime"
                          className={infoInputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="color" className={infoLabelCls}>Color</label>
                      <div className="mt-2">
                        <input
                          value={formData.color}
                          id="color"
                          name="color"
                          onChange={handleChange}
                          type="color"
                          autoComplete="address-level2"
                          className="block h-9 w-full cursor-pointer rounded-md px-1 py-1 outline-1 -outline-offset-1 outline-gray-300 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600"
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {/* ── Pricing & tax ── */}
                <section id="others" className="space-y-4 border-t pt-6">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Pricing &amp; tax</h3>
                  <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label htmlFor="BuyingPrice" className={infoLabelCls}>Buying Price</label>
                      <div className="mt-2">
                        {user.editPurchasePrice ? (
                          <div className="flex gap-2">
                            <input
                              value={BuyingPrice.BuyingPrice}
                              required
                              id="BuyingPrice"
                              name="BuyingPrice"
                              type="number"
                              step="any"
                              onChange={(e) => {
                                const raw = e.target.value.replace(/,/g, "");
                                const parsed = parseFloat(raw) || 0;
                                setBuyingPrice((prev) => ({
                                  ...prev,
                                  BuyingPrice: parsed,
                                }));
                              }}
                              autoComplete="address-level1"
                              className={`min-w-0 flex-1 ${infoInputCls}`}
                            />
                            <button
                              type="button"
                              onClick={() => UpdateBuyingPrice(BuyingPrice.BuyingPrice)}
                              className="shrink-0 rounded-md bg-black px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-gray-800 dark:bg-white dark:text-black dark:hover:bg-gray-200"
                            >
                              Update
                            </button>
                          </div>
                        ) : (
                          <p className="flex min-h-9 items-center rounded-md border border-gray-300 px-3 text-base sm:text-sm/6">
                            {BuyingPrice.BuyingPrice?.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="VAT" className={infoLabelCls}>VAT Percentage (%)</label>
                      <div className="mt-2">
                        <input
                          value={formData.VAT?.$numberDecimal ?? ""}
                          id="VAT"
                          name="VAT.$numberDecimal" // ← Important: Use dot notation
                          onChange={handleChange}
                          type="number"
                          step="any"
                          autoComplete="VAT"
                          className={infoInputCls}
                        />
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </div>
            <br />

            <div className="border rounded-lg overflow-hidden">
              <span
                onClick={() => setIsOpen(!isOpen)}
                className="w-full px-4 py-3 flex justify-between items-center text-left font-medium transition"
              >
                <h2 className="text-base/7 font-semibold ">
                  Rates & Discounts
                </h2>
                <svg
                  className={`w-5 h-5 transform transition-transform duration-300 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </span>
              <div
                className={`px-4 py-3  transition-all duration-300 ${
                  isOpen ? "block" : "hidden"
                }`}
              >
                {/* pricelist display */}

                <ProductPriceList
                  initialData={data}
                  Biz={businessInfo}
                  user={userInfo}
                />
              </div>
            </div>
            {/* alt images  */}
            <br />

            {/* ... */}

            <Collapsible
              open={isOpen4}
              onOpenChange={setisOpen4}
              className="border rounded-lg overflow-hidden"
            >
              <CollapsibleTrigger className="w-full px-4 py-3 flex justify-between items-center text-left font-medium hover:bg-muted/50 transition-colors">
                <h2 className="text-base font-semibold">Alternate Images</h2>
                <ChevronDown
                  className={cn(
                    "h-5 w-5 transition-transform duration-300",
                    isOpen4 && "rotate-180",
                  )}
                />
              </CollapsibleTrigger>

              <CollapsibleContent className="px-4 pb-4">
                <div className="mt-4 max-h-96 overflow-y-auto">
                  {formData.AltImage?.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                      {formData.AltImage.map((item, index) => {
                        const imageUrl =
                          typeof item === "string"
                            ? item
                            : item?.url || item?.image || item?.src || "";

                        if (!imageUrl) return null;

                        return (
                          <Card
                            key={index}
                            className="overflow-hidden group hover:shadow-md transition-shadow"
                          >
                            <CardContent className="p-0">
                              <AspectRatio ratio={1}>
                                <img
                                  src={imageUrl}
                                  alt={`Alternate image ${index + 1}`}
                                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  loading="lazy"
                                  onError={(e) => {
                                    e.currentTarget.src =
                                      "https://via.placeholder.com/300x300?text=Image+Not+Found";
                                  }}
                                />
                              </AspectRatio>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center py-10 border border-dashed rounded-lg text-sm text-muted-foreground">
                      {user.editProduct && (
                        <ImageUploader
                          id={`${formData._id}`}
                          module="AltImage"
                        />
                      )}
                    </div>
                  )}
                </div>
              </CollapsibleContent>
            </Collapsible>
          </div>

          <div className="border-b border-gray-900/10 pb-12">
            <h5 className="text-black font-semibold"> Description.</h5>
            <div className="col-span-full">
              <label
                htmlFor="Description"
                className="block text-sm/6 font-medium "
              >
                Write Something Simple and Consise about this product
              </label>
              <div className="">
                <textarea
                  id="Description"
                  name="Description"
                  onChange={handleChange}
                  value={formData.Description}
                  className="w-full h-32 p-3 text-base sm:text-sm border border-dashed border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  placeholder="Enter your text here..."
                />
              </div>

              {/* /* only show table if storeProduct is more than 0 */}
              {StoreProduct.length > 0 && (
                <Card className="border shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-lg font-semibold">
                        {data.Name} In Store Inventory
                      </CardTitle>

                      <CardDescription>
                        Warehouse inventory distribution and monitoring
                      </CardDescription>
                    </div>

                    <Badge variant="secondary">
                      {StoreProduct.reduce(
                        (acc, item) => acc + item.products.length,
                        0,
                      )}{" "}
                      Stores
                    </Badge>
                  </CardHeader>

                  <CardContent>
                    <div className="rounded-lg border overflow-hidden">
                      <Table>
                        <TableHeader className="bg-muted">
                          <TableRow>
                            <TableHead className="w-12">#</TableHead>
                            <TableHead>Store</TableHead>
                            <TableHead>Inventory Level</TableHead>
                            <TableHead className="w-32">Download</TableHead>
                            {canSetMonitor(userInfo) && (
                              <TableHead className="w-[140px]">
                                Monitor
                              </TableHead>
                            )}
                          </TableRow>
                        </TableHeader>

                        <TableBody>
                          {StoreProduct?.map((log, index) =>
                            log.products.map((product, pIndex) => (
                              <TableRow
                                key={`${index}-${pIndex}`}
                                className="hover:bg-muted/40 transition-colors"
                              >
                                <TableCell className="font-medium">
                                  {index + 1}
                                </TableCell>

                                <TableCell className="whitespace-normal break-words min-w-[9rem]">
                                  <Link
                                    className="font-medium text-indigo-700 hover:underline visited:text-purple-600"
                                    href={`/${navigation.auth}/V4/inventory/inventory/${product._id}`}
                                  >
                                    View Stock Position in{" "}
                                    {log.warehouseName.toLowerCase()}
                                  </Link>
                                </TableCell>

                                <TableCell>
                                  <div className="flex flex-wrap gap-2">
                                    <Badge
                                      variant="outline"
                                      className="rounded-full"
                                    >
                                      Case: {product.currentQty}
                                    </Badge>

                                    <Badge
                                      variant="secondary"
                                      className="rounded-full"
                                    >
                                      Pcs: {product.pcs}
                                    </Badge>
                                  </div>
                                </TableCell>

                                <TableCell className="max-w-[140px]">
                                  <div className="flex flex-wrap break-words whitespace-normal">
                                    <ExcelDownloadBtn
                                      data={[
                                        {
                                          Store: log.warehouseName,

                                          Product: product.productName,

                                          Qty: `Case:${product.currentQty}, Pcs:${product.pcs}`,
                                        },
                                      ]}
                                      page={`${
                                        log.warehouseName.substring(0, 4) ||
                                        "store"
                                      }`}
                                    />
                                  </div>
                                </TableCell>
                                {canSetMonitor(userInfo) && (
                                  <TableCell className="w-40">
                                    <AutoreplenishReminder
                                      storeProduct={product}
                                      business={businessInfo}
                                      user={userInfo}
                                      baseUrl={EXPRESS_PRIVATE_URL}
                                    />
                                  </TableCell>
                                )}
                              </TableRow>
                            )),
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Price change */}
              <div className="mt-10">
                <h3 className="text-sm font-semibold  mb-3">
                  Historical Price Change
                </h3>
                <Card>
                  <CardContent className="pt-6">
                    <div className="rounded-lg border overflow-hidden">
                      <Table>
                        <TableHeader className="bg-muted">
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Message</TableHead>
                            <TableHead>Difference</TableHead>
                            <TableHead>Overall Impact</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {formData.HistoricalPrice?.length > 0 ? (
                            formData.HistoricalPrice.map((log, index) => (
                              <TableRow
                                key={index}
                                className="hover:bg-muted/50"
                              >
                                <TableCell className="text-sm">
                                  {new Date(log.date).toLocaleDateString()}
                                </TableCell>
                                <TableCell className="text-sm whitespace-normal break-words min-w-[14rem]">
                                  {log.message}
                                </TableCell>
                                <TableCell className="text-sm">
                                  {log.difference}
                                </TableCell>
                                <TableCell className="text-sm">
                                  {log.overallImpact}
                                </TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <TableRow>
                              <TableCell
                                colSpan={4}
                                className="text-center text-sm text-muted-foreground py-6"
                              >
                                No price history available
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="mt-6 flex items-center justify-end gap-x-6">
                {businessInfo.subscriptionplan === "Standard" &&
                  user.isAdmin &&
                  !Backdata.FOCID &&
                  kindNow === "stock" && // a free copy is taken from stock: not for the other kinds
                  !Backdata.isAservice && (
                    <CreateFocButton
                      productId={Backdata._id}
                      business={businessInfo}
                      user={user}
                    />
                  )}

                {user.isAdmin &&
                  !Backdata.FOCID &&
                  !Backdata.isAservice &&
                  Backdata.TotalSale < 1 && (
                    <DeleteButton
                      productId={Backdata._id}
                      business={businessInfo}
                      user={user}
                    />
                  )}

                {user.editProduct && (
                  <button
                    type="submit"
                    className="rounded-md bg-gray-600 px-3 py-2 text-sm font-semibold text-white shadow-md hover:bg-gray-500 focus-visible:outline-gray-600 transition"
                  >
                    Update {formData.Name}
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>
      </div>
    </Suspense>
  );
}

function Section({ title, children }) {
  return (
    <div className="space-y-2">
      <h3 className="text-lg font-semibold text-gray-700">{title}</h3>
      {children}
    </div>
  );
}

// "use client";
import React, { useRef, useMemo } from "react";
// import moment from "moment";
// import "animate.css";

export function ProductChart({ productId, productName, business, user }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [monthlySalesArray, setMonthlySalesArray] = useState([]);
  const [totalSales, setTotalSales] = useState(0);

  const plotRef = useRef(null);
  const plotlyRef = useRef(null);

  // Fetch Data
  useEffect(() => {
  const fetchProductData = async () => {
    try {
      setLoading(true);
      setError("");

      const currentYear = moment().format("YYYY");
      const url = `/api/SalseandStock?Year=${currentYear}&productId=${productId}`;

      const response = await api.get(url);

      if (!response.ok) throw new Error("Failed to fetch product sales");

      const result = response.data || {};

      setMonthlySalesArray(result.monthlySalesArray || []);
      setTotalSales(result.totalSales || 0);
    } catch (err) {
      setError(err.message || "Failed to load product data");
    } finally {
      setLoading(false);
    }
  };

  if (productId) fetchProductData();
}, [productId, business, user]);

  // Render Plotly Chart
  useEffect(() => {
    if (loading || monthlySalesArray.length === 0) return;

    const xValues = monthlySalesArray.map((item) => item.month);
    const yValues = monthlySalesArray.map((item) => item.sold);

    const chartColor = business?.Color || "#16A085";

    const data = [
      {
        x: xValues,
        y: yValues,
        type: "bar",
        marker: { color: chartColor, opacity: 0.9 },
        hovertemplate: "<b>%{x}</b><br>Sales: ₦%{y:,.0f}<extra></extra>",
      },
    ];

    const layout = {
      title: {
        text: `Monthly Sales Trend - ${productName}`,
        font: { size: 18 },
      },
      paper_bgcolor: "transparent",
      plot_bgcolor: "transparent",
      margin: { t: 60, r: 30, b: 60, l: 70 },
      xaxis: { gridcolor: "#eee" },
      yaxis: { gridcolor: "#eee", tickprefix: "₦" },
    };

    (async () => {
      try {
        const Plotly = (await import("plotly.js-dist-min")).default;
        plotlyRef.current = Plotly;
        Plotly.newPlot(plotRef.current, data, layout, { responsive: true });
      } catch (e) {
        console.error("Plotly error:", e);
      }
    })();

    return () => {
      if (plotlyRef.current && plotRef.current) {
        plotlyRef.current.purge(plotRef.current);
      }
    };
  }, [monthlySalesArray, productName, business]);

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-600 p-6 rounded-2xl text-center">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate__animated animate__fadeInUp">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-zinc-500 text-sm mt-1">
            Month-on-Month Sales Performance • {moment().format("YYYY")}
          </p>
        </div>

        <div className="dark:bg-zinc-900 px-6 py-4 rounded-2xl shadow-sm border border-zinc-100 dark:border-zinc-800 text-center">
          <p className="text-sm text-zinc-500">
            Total Sales • {moment().format("YYYY")}
          </p>
          <p className="text-lg font-semibold mt-1">
            ₦{totalSales.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="flex items-center justify-center h-96 dark:bg-zinc-900 rounded-3xl border">
          <div className="flex flex-col items-center gap-3">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-blue-600" />
            <p className="text-sm text-zinc-500">Loading sales data...</p>
          </div>
        </div>
      )}

      {/* Chart */}
      {!loading && (
        <div className="dark:bg-zinc-900 rounded-3xl border-0 p-6">
          <div id="myPlot" ref={plotRef} className="w-full h-[350px]" />
        </div>
      )}
    </div>
  );
}

function useProductEditTour(product) {
  useEffect(() => {
    if (typeof window === "undefined") return; // Prevent SSR crash

    const ProductTour = localStorage.getItem("ProductTour");

    if (!ProductTour && product) {
      const timeoutId = setTimeout(() => {
        localStorage.setItem("ProductTour", "ProductTour");

        const driverObj = driver({
          showProgress: true,
          popoverClass: "driverjs-theme",
          steps: [
            {
              element: "#code",
              popover: {
                title: "Product sales Insight",
                description: `Get real-time analytics insight on ${product} estimated sales for the current year.`,
                side: "left",
                align: "start",
              },
            },
            {
              element: "#qrcode",
              popover: {
                title: "QR-CODE",
                description:
                  "Scan the QR code to view product on another device.",
                side: "right",
                align: "end",
              },
            },
            {
              element: "#others",
              popover: {
                title: "VAT & Others",
                description:
                  "Manage VAT and other applicable charges on the product.",
                side: "left",
                align: "start",
              },
            },
          ],
        });

        driverObj.drive();
      }, 60000); // ⏳ Delay for 1 minute (60000 ms)

      // Cleanup in case the component unmounts before timeout
      return () => clearTimeout(timeoutId);
    }
  }, [product]);
}

// diplay pricelist
export function ProductPriceList({ initialData, Biz, user }) {
  const [formData, setformData] = useState(initialData);
  const [openModal, setOpenModal] = useState(null); // track which card’s modal is open
  const [savingCard, setSavingCard] = useState(null); // track which card is saving
  const router = useRouter();

  const handleChange = (e) => {
    const { name, value } = e.target;

    setformData((prev) => {
      if (!prev || !Array.isArray(prev.PriceLists)) return prev;

      const updatedPriceLists = prev.PriceLists.map((price) => {
        if (name.startsWith("vat-")) {
          const key = name.replace("vat-", "");
          return price.Name === key ? { ...price, vat: Boolean(value) } : price;
        }
        if (name.startsWith("promo-")) {
          const key = name.replace("promo-", "");
          return price.Name === key ? { ...price, promo: value } : price;
        }
        if (name.startsWith("promoDate-")) {
          const key = name.replace("promoDate-", "");
          return price.Name === key ? { ...price, PromoDate: value } : price;
        }
        return price.Name === name ? { ...price, price: value } : price;
      });

      return {
        ...prev,
        PriceLists: updatedPriceLists,
      };
    });
  };

  const handleSave = async (cardName) => {
    setSavingCard(cardName);
    // find the pricelist that was updated and send to server
    const update = formData.PriceLists.find((pl) => pl.Name === cardName);

    if (update.promo === "") {
      setSavingCard(null);
      return ErrorMessage("Discount can't be empty.");
    }

    if (update.promo > 0 && update.PromoDate === null) {
      setSavingCard(null);
      return ErrorMessage("Discount must have an end date.");
    }

    try {
      const request = await api.patch(
        `/api/updatePriceLists/${initialData._id}`,
        update,
      );

      const response = request.data || {};
      if (!request.ok) {
        throw new Error(response.error || request.error);
      }

      SuccessToast(response.message);
      setSavingCard(null);
      router.refresh();
    } catch (err) {
      ErrorMessage(err.message);
      setSavingCard(null); // re-enable if error
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 w-full">
      {formData?.PriceLists?.length > 0 ? (
        formData?.PriceLists?.map((price, idx) => (
          <Card
            key={idx}
            className="group w-full max-w-xs rounded-sm hover:shadow-md hover:border-border transition-all duration-300 "
          >
            <CardContent className="p-3 space-y-2">
              {/* Header */}
              <div className="flex items-center justify-between gap-2">
                <Badge
                  variant="secondary"
                  title={pricelistSetter(
                    price.Name ?? "Unknown PriceList",
                    Biz,
                  )}
                  className="max-w-[140px] truncate lowercase text-xs font-semibold px-2 py-0.5"
                >
                  {pricelistSetter(price.Name ?? "Unknown PriceList", Biz)}
                </Badge>

                <p className="text-xs text-muted-foreground truncate">
                  {price.vat
                    ? `${formData.VAT.$numberDecimal}% VAT applied`
                    : "VAT not applied"}
                </p>
              </div>

              {/* Base Price */}
              <div className="space-y-1">
                <Label
                  htmlFor={`price-${price.Name}`}
                  className="text-xs font-medium "
                >
                  Base price
                </Label>
                <Input
                  id={`price-${price.Name}`}
                  name={price.Name}
                  type="number"
                  step="any"
                  value={price.price || ""}
                  onChange={handleChange}
                  placeholder="0.00"
                  className="h-8 w-30 text-base sm:text-sm"
                />
              </div>

              {/* Promo */}
              <div className="space-y-1">
                <Label
                  htmlFor={`promo-${price.Name}`}
                  className="text-xs font-medium"
                >
                  Discounts
                </Label>
                <Input
                  id={`promo-${price.Name}`}
                  name={`promo-${price.Name}`}
                  type="number"
                  step="any"
                  value={price.promo}
                  onChange={handleChange}
                  placeholder="0.00"
                  className="h-8 w-30 text-base sm:text-sm"
                />
              </div>

              {/* Promo Date */}
              <div className="space-y-1">
                <Label
                  htmlFor={`promoDate-${price.Name}`}
                  className="text-xs font-medium"
                >
                  Discounts ends
                </Label>
                <Input
                  id={`promoDate-${price.Name}`}
                  name={`promoDate-${price.Name}`}
                  type="date"
                  value={moment(price.PromoDate).format("YYYY-MM-DD")}
                  onChange={handleChange}
                  className="h-8 w-30 text-base sm:text-xs"
                />
              </div>

              <div className="pt-1 border-t" />

              {/* Footer VAT Notice */}
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor={`vat-${price.Name}`}
                  className="text-[10px] text-muted-foreground cursor-pointer"
                >
                  <Checkbox
                    id={`vat-${price.Name}`}
                    name={`vat-${price.Name}`}
                    checked={price.vat || false}
                    onCheckedChange={(checked) =>
                      handleChange({
                        target: { name: `vat-${price.Name}`, value: checked },
                      })
                    }
                    className="h-4 w-4"
                  />
                  Apply {formData.VAT.$numberDecimal}% VAT
                </Label>
                {user.editProduct && (
                  <Button
                    onClick={() => setOpenModal(price.Name)}
                    type="button"
                    disabled={savingCard === price.Name}
                    className="p-2 text-xs rounded"
                  >
                    {savingCard === price.Name ? "Saving..." : "Save Changes"}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))
      ) : (
        <p className="font-italics text-xs">Nothing to show</p>
      )}

      {/* Confirmation Modal */}
      <Dialog open={!!openModal} onOpenChange={() => setOpenModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Save</DialogTitle>
          </DialogHeader>
          <p>
            Are you sure you want to save changes for{" "}
            <strong>{openModal}</strong>?
          </p>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => setOpenModal(null)}
              disabled={savingCard === openModal}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                setOpenModal(null);
                handleSave(openModal);
              }}
              disabled={savingCard === openModal}
              className="bg-green-600 text-white"
            >
              Yes, Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
