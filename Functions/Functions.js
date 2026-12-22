
import CryptoJS from 'crypto-js';
import "animate.css";
import { ErrorMessage, SuccessToast, plsWait } from "./Mics";
import jwt from "jsonwebtoken";
import axios from "axios";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import QRCode from "qrcode";
import { askFor, notice, wait, toastSuccess, toastInfo } from "../src/lib/feedback";
import api from "../src/lib/api";
import { sheetName, fileName } from "@/lib/excelName";

const EXPRESS_PRIVATE_URL = "https://api.badesolutions.com.ng"
// const EXPRESS_PRIVATE_URL = "http://localhost:3000" 
// const EXPRESS_PRIVATE_URL = "https://1492-102-91-102-30.ngrok-free.app" 
const ENCRYPTION_KEY = '12345678901234567890123456789012'; // 32 chars
const IV = '1234567890123456'; // 16 chars


async function termsAndConditions(payload) {
  const agreed = await askFor({
    title: "Terms and Conditions",
    text: `By signing up, you agree to our Terms and conditions for ${payload.plan} plan.`,
    fields: [{ name: "accept", type: "checkbox", label: "I agree with the terms and conditions" }],
    confirmText: "Continue",
    validate: (v) => (v.accept ? undefined : "You need to agree with T&C"),
  });
  const accept = agreed?.accept;

  if (accept) {
    plsWait(`You've agreed with T&C for ${payload.plan} plan.`);
    // Simulate a delay for the sake of example
    await new Promise((resolve) => setTimeout(resolve, 3000));
    //make post request to server using axios for payment collection

    try {
      const url = `${EXPRESS_PRIVATE_URL}/auth/SignUp?`;

      const { data } = await axios.post(url, payload);

      if (data.data) {
        return data
      }
      // an answer without the sign-up details: say so (this also takes the "please wait" screen down)
      ErrorMessage(data.error || "We could not complete your sign-up. Please try again.");
    } catch (error) {
      // always a message, also when the server gave no reason or could not be reached:
      // otherwise the "please wait" screen stays up for good
      ErrorMessage(error.response?.data?.error || "We could not complete your sign-up. Please try again.");
    }
  }
}

// Ids and values go to the backend as they are, over HTTPS. This used to sign them with a
// key shipped to every browser, which proved nothing; the server session now decides who
// may do what. Kept as a pass-through so existing call sites keep working.
function Encrypt(arg) {
  return arg;
}

function formatMongooseError(err) {
   // Case 1: Validation errors (e.g. required fields, regex mismatch)
  if (err.name === "ValidationError") {
    return "Validation failed: One or more inputs are invalid.";
  }

  // Case 2: Duplicate key error (MongoDB error code 11000)
  if (err.code === 11000) {
    return "Duplicate error: A record with this value already exists.";
  }

  // Case 3: CastError (invalid ObjectId or wrong type)
  if (err.name === "CastError") {
    return "Invalid input: Provided value is not in the correct format.";
  }

  // Case 4: MongoNetworkError (connection issues)
  if (err.name === "MongoNetworkError") {
    return "Connection error. Please try again later.";
  }

  // Case 5: Timeout or server selection error
  if (err.message && err.message.includes("timed out")) {
    return "Request timed out. Please retry.";
  }

  // Fallback for other errors
  return "An unexpected error occurred. Please try again.";
}

// Reads a value the backend sent signed (older responses), or returns a plain value as is.
// No secret needed: the signature is the server's business, not the browser's.
function Dencrypt(payload) {
  if (payload === undefined || payload === null || payload === "") return null;
  if (typeof payload === "string" && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(payload)) {
    const data = jwt.decode(payload);
    return data?.id ?? null;
  }
  return payload;
}


// data in rest decrypt
 const CryptoJSdecrypt = (encryptedText) => {
  const key = CryptoJS.enc.Utf8.parse(ENCRYPTION_KEY);
  const iv = CryptoJS.enc.Utf8.parse(IV);

  const decrypted = CryptoJS.AES.decrypt(encryptedText, key, {
    iv: iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });

  return decrypted.toString(CryptoJS.enc.Utf8);
};


//update employee data
const UpdateEmployeeData = async (id, fieldName, value,userInfo, businessInfo, SessionId) => {
  try {
    plsWait(`Updating User...⌛`);

    const r = await api.patch(`/api/updateUser/${id}`, {
      [fieldName]: value,
      id,
    });
    if (!r.ok) {
      ErrorMessage(r.data?.error || "Something went wrong");
      return;
    }

    SuccessToast(r.data?.message);
  } catch (error) {
    ErrorMessage(error.response?.data?.error || "Something went wrong");
  }
};


// Grant / remove one app for an employee (backend checks admin + business).
const UpdateEmployeeModules = async (id, object) => {
  try {
    plsWait("Attempting remote access on user Work space");
    const response = await fetch(`${EXPRESS_PRIVATE_URL}/api/users/${id}/apps`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken() },
      body: JSON.stringify({ appId: object?._id }),
    });
    const req = await response.json();
    if (!response.ok) throw new Error(req.error || "Something went wrong");
    SuccessToast(req.message);
  } catch (error) {
    ErrorMessage(error.message);
  }
};

const csrfToken = () => {
  if (typeof document === "undefined") return "";
  const m = document.cookie.match(/(?:^|;\s*)bade_csrf=([^;]*)/);
  return m ? decodeURIComponent(m[1]) : "";
};


const downloadExcel = (data, page) => {
  try {
    if (!data || data.length === 0) {
      throw new Error("No data available for export.");
    }

    // Dynamically extract column headers excluding "image" and "_id"
    const workSheetColumnsNames = Object.keys(data[0]).filter(
      (key) => key !== "image" && key !== "_id" && key !== "password" && key !== "opsCode" && key !=='TextToSpeech' && key !=='firstTimeOnboard' && key !=='firstTimeOnboard' && key !== "Equiptment" && key !== 'BirthdayMailsent' && key !== "AnnivaryMailsent" && key !== "isAdmin" && key !== "tenantId" && key !== "Apps" && key !== "createdAt" && key !== "updatedAt" && key !== "Conversations" && key !== "isDev" && key !== "Attachments" && key !== '__v' && key!=="QrCode" && key!=="HistoricalPrice" && key!=="ActivityLog" && key !== "FOCID" && key !== "CopyID" && key !== "comments" && key !== 'customerId' && key !== 'cr' && key !== 'dr'&& key  !== "customer" && key !== "invoicerId" && key !=='salesPerson' && key !=="whId" && key !=="productId" && key !=="Vendor" && key !== "WHIDS" && key !== "WHID" && key !== "Attachment" && key !== "ActivitiyLog" && key !== "isAservice" && key !== "Van_Price"  && key !=="Market_Price" && key !== "WareHouse_Price"
    );

    // Convert data to worksheet format dynamically
    const formattedData = data.map((entry) => workSheetColumnsNames.map((key) => entry[key] || entry[key[0].$numberDecimal] || ""));

    // Create a new workbook & append data
    const workBook = XLSX.utils.book_new();
    const workSheetData = [workSheetColumnsNames, ...formattedData];
    const workSheet = XLSX.utils.aoa_to_sheet(workSheetData);
    XLSX.utils.book_append_sheet(workBook, workSheet, sheetName(page));

    // Generate Excel file as a Blob
    const excelBuffer = XLSX.write(workBook, { bookType: "xlsx", type: "array" });
    const fileBlob = new Blob([excelBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });

    // Trigger download
    saveAs(fileBlob, `${fileName(page)}.xlsx`);

    // Show success toast
    toastInfo("Download Completed", { duration: 3000 });
  } catch (error) {
    ErrorMessage(error.message || "Error generating report")
  }
};



const generateQRCode = async (text) => {
  try {
    const qrCodeURL = await QRCode.toDataURL(text);
    return qrCodeURL; // Returns a base64 image string
  } catch (error) {
    console.error("Error generating QR Code:", error);
  }
};


//convert numbeers to words 
const totalInWords = (amount, currency) => {
  if (!Number.isFinite(amount) || amount < 0) {
    return "Invalid amount";
  }

  const ONES = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
  ];

  const TEENS = [
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];

  const TENS = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const SCALES = [
    ["Billion", 1_000_000_000],
    ["Million", 1_000_000],
    ["Thousand", 1_000],
    ["Hundred", 100],
  ];

  const toWords = (num) => {
    if (num === 0) return "Zero";

    if (num < 10) return ONES[num];

    if (num < 20) return TEENS[num - 10];

    if (num < 100) {
      return `${TENS[Math.floor(num / 10)]} ${
        ONES[num % 10]
      }`.trim();
    }

    for (const [label, value] of SCALES) {
      if (num >= value) {
        const major = Math.floor(num / value);
        const remainder = num % value;

        return `${toWords(major)} ${label} ${
          remainder ? toWords(remainder) : ""
        }`.trim();
      }
    }

    return "";
  };

  const wholeNumber = Math.floor(amount);

  const currencyName =
    currency?.Currency
      ? currency.Currency.charAt(0).toUpperCase() +
        currency.Currency.slice(1).toLowerCase()
      : "Currency";

  return `${toWords(wholeNumber)} ${currencyName} Only`;
};


async function postPayment(customerId, user, config) {
  const entered = await askFor({
    title: 'Register Down Payment',
    fields: [
      { name: 'amount', type: 'number', min: 1, label: 'Amount (₦)', placeholder: 'Amount (₦)' },
      { name: 'date', type: 'date', label: 'Payment Date' },
      { name: 'reference', type: 'text', label: 'Reference', placeholder: 'Reference' },
      {
        name: 'type',
        type: 'select',
        label: 'Payment Method',
        placeholder: 'Select Payment Method',
        options: [
          { value: 'Cash', label: 'Cash' },
          { value: 'Transfer', label: 'Transfer' },
        ],
      },
    ],
    confirmText: 'Submit',
    validate: ({ amount, date, reference, type }) => {
      if (!amount || !date || !type) {
        return 'Amount, Date, and Payment Method are required';
      }
      // a Cash payment without a reference gets one made for it (below)
      if (type !== 'Cash' && !reference) {
        return 'Reference is required';
      }
      return undefined;
    },
  });

  if (!entered) return; // User cancelled

  // Auto-generate reference if type is Cash and reference is empty
  const formValues = {
    ...entered,
    reference: entered.reference || `Cash-${Date.now()}`,
  };

  wait('Registering payment Entry …');

  try {
    // Only non-auth headers (e.g. an idempotency key) are passed on; the session cookie authenticates.
    const extraHeaders = Object.fromEntries(
      Object.entries(config?.headers || {}).filter(
        ([k]) => !["authorization", "access", "sessionkey", "dbconnect", "rustyroof", "content-type"].includes(k.toLowerCase())
      )
    );
    const response = await api.post(
      `/api/Payment/${customerId}`,
      {
        customer: customerId,
        Amount: formValues.amount,
        Date: formValues.date,
        paymentReferenceNo: formValues.reference,
        type: formValues.type,
        Accountant: user
      },
      { headers: extraHeaders }
    );

    const data = response.data || {};

    if (!response.ok) {
      throw new Error(data.error || response.error || 'Payment failed');
    }

    notice({
      icon: 'success',
      title: 'Payment Registered and pending approval',
      text: `Amount: ₦${formValues.amount}\nDate: ${formValues.date}\nReference: ${formValues.reference}\nMethod: ${formValues.type}`,
      closeText: 'OK'
    });

    window.location.href = `/auth/V4/payment/payment/${data.data}?Module=payment`;
  } catch (err) {
    notice({
      icon: 'error',
      title: 'Error',
      text: err.message || 'Something went wrong. Please try again.',
      closeText: 'Close'
    });
  }
}


async function GenerateSummary(customerId) {
  const formValues = await askFor({
    title: 'Generate Statement',
    fields: [
      { name: 'startDate', type: 'date', label: 'Start Date' },
      { name: 'endDate', type: 'date', label: 'End Date' },
    ],
    confirmText: 'Generate',
    validate: ({ startDate, endDate }) =>
      !startDate || !endDate ? 'Please select both dates' : undefined,
  });

  if (!formValues) return;

  wait('Fetching report…');

  try {
    const start =  formValues.startDate
    const end = formValues.endDate

    const response = await fetch(`/api/crm/${customerId}?Start=${start}&End=${end}`);
    const data = await response.json();

    const downloadeData = data.transcations

    if (!response.ok) {
      throw new Error(data.error || 'Unable to generate report');
    }

    toastSuccess('Report Ready');

     downloadExcel(downloadeData,`${start}-${end} Report`)

  } catch (err) {
    ErrorMessage(err.message)
  }
}


const pricelistSetter = (priceList, Business) => {
  switch (priceList) {
    case 'Pricelist1':
      return Business.priceList1;
    case 'Pricelist2':
      return Business.priceList2;
    case 'Pricelist3':
      return Business.priceList3;
    case 'Pricelist4':
      return Business.priceList4;
    case 'Pricelist5':
      return Business.priceList5;
    case 'Pricelist6':
      return Business.priceList6;
    case 'Pricelist7':
      return Business.priceList7; 
    default:
      return priceList;
  }
};



module.exports = {
  termsAndConditions,
  Encrypt,
  UpdateEmployeeData,
  UpdateEmployeeModules,
  downloadExcel,
  Dencrypt,
  generateQRCode,
  formatMongooseError,
  totalInWords,
  CryptoJSdecrypt,
  postPayment,
  GenerateSummary,
  EXPRESS_PRIVATE_URL,
  pricelistSetter
};
