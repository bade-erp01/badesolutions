// The shared messages: success, error, "please wait". They are drawn by src/lib/feedback.js
// (Sonner + the app's own dialogs). animate.css stays loaded: pages use its animate__ classes.
import "animate.css";
import { safeUrl } from "../src/lib/security/safeUrl";
import api from "../src/lib/api";
import { toastSuccess, toastError, wait, confirm, notice } from "../src/lib/feedback";

/** A green message in the corner; also takes the "please wait" screen down. */
export function SuccessToast(message) {
  toastSuccess(message);
}

/**
 * A red message in the corner; also takes the "please wait" screen down.
 * ErrorMessage("Could not save") · ErrorMessage(error) · ErrorMessage("Upload failed:", error)
 */
export function ErrorMessage(message, detail) {
  toastError(message, detail);
}

/**
 * The "please wait" screen: blocks clicks until SuccessToast, ErrorMessage, a pop-up, or
 * closeWait() (src/lib/feedback.js). It returns straight away (no need to await).
 */
export async function plsWait(text) {
  wait(text);
}

export async function AppDescription (params,Module) {
  try {
    await notice({
      title: params.Name,
      image: safeUrl(params.icon || "/preview.png"),
      text: params.Description || "No Description",
      note: `Origin : ${Module}`,
    });
  } catch (error) {
    ErrorMessage(error.message);
  }
}

// Pass-through: ids go to the backend as they are (see Encrypt in Functions.js).
export function Encrypt(arg) {
  return arg;
}

export const SendTimeOutLink = async (id,Business,user,url) => {
  const isConfirmed = await confirm({
    title: "Send Time off form?",
    text: "This will send Time off request for to the user's email.",
    confirmText: "Yes, send it!",
    cancelText: "Cancel",
  });

  if (!isConfirmed) {
    return;
  }


  plsWait("Please wait...")

  try {
    const r = await api.get(`${url}/api/timeOff_invitation/${id}`);
    const data = r.data || {};
    if (data.message) {
      SuccessToast(data.message);
    } else {
      throw new Error(data.error || r.error || "Failed to send mail");
    }
  } catch (error) {
    ErrorMessage(error.message);
  }
};



module.export = {
    ErrorMessage,
    SuccessToast,
    plsWait,
    AppDescription,
    Encrypt,
    SendTimeOutLink,
    
}
