"use client";

import { useState, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";

import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";

import { Squares2X2Icon } from "@heroicons/react/24/solid";
import { LifeBuoy, MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { toastError } from "@/lib/feedback";
import { openSupport, useChatPlace } from "@/app/Components/chat/chatApi";

import { driver } from "driver.js";
import "driver.js/dist/driver.css";

import { useUser } from "@/components/UserProvider";
import { mayBeStarting } from "@/app/Components/onboarding/useOnboarding";

export default function Notch({ children }) {
  const [isOpen, setIsOpen] = useState(false);

  const { user } = useUser();
  // a new business's first two weeks (Components/onboarding), known from the session at once
  const starting = useRef(false);
  useEffect(() => { starting.current = mayBeStarting(user); }, [user]);
  const router = useRouter(), { page } = useChatPlace();
  const chatSupport = () => openSupport(router, page).then(() => setIsOpen(false), toastError);

  /*
   * ============================================================
   * DRIVER.JS TOUR
   * ============================================================
   */

  const startTour = () => {
    const driverObj = driver({
      showProgress: true,

      animate: true,

      doneBtnText: "Don't show this again",

      allowClose: true,

      overlayClickBehavior: "close",

      onDestroyed: () => {
        localStorage.setItem("sidePan", "true");
      },
    });

    driverObj.setSteps([
      {
        element: ".sidePan",

        popover: {
          title: "Pop Menu",

          description: "Access Reports and other features from our pop pane.",

          side: "right",
        },
      },
    ]);

    driverObj.drive();
  };

  /*
   * ============================================================
   * START TOUR ON FIRST VISIT
   * ============================================================
   */

  // ?bulk=<kind>: back from paying for a bulk upload, or the "Upload from Excel" step. BulkUpload.js is
  // in this menu and opens itself on that address, but only once the menu is open
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("bulk")) setIsOpen(true);
  }, []);

  useEffect(() => {
    const hasSeenTour = localStorage.getItem("sidePan");

    if (hasSeenTour) {
      return;
    }

    const timer = setTimeout(() => {
      // one pop-up at a time, and none of this in a new business's first two weeks: it waits for a later visit
      if (starting.current || document.querySelector(".driver-popover, [role=dialog]")) return;
      startTour();
    }, 1500);

    return () => {
      clearTimeout(timer);
    };
  }, []);

  /*
   * ============================================================
   * WHATSAPP SUPPORT
   * ============================================================
   */

  const openWhatsApp = () => {
    const firstName = user?.user?.firstName || "User";

    const companyName = user?.business?.companyName || "unknown business";

    const message = `Hello Bade support, My name is ${firstName} from ${companyName}, please i need help`;

    const whatsappUrl = `https://wa.me/2347044889034?text=${encodeURIComponent(
      message,
    )}`;

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  };

  /*
   * ============================================================
   * COMPONENT
   * ============================================================
   */

  return (
    <div
      className="
        sidePan

        fixed
        bottom-6
        right-6
        max-md:bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))]
        max-md:right-4

        z-50
      "
    >
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        {/* ====================================================
            TRIGGER BUTTON
        ===================================================== */}

        <DialogTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open menu"
            className="
              group relative flex h-14 w-14 shrink-0 items-center
              justify-center
              rounded-2xl
              border
              border-zinc-950
              bg-zinc-950
              p-0
              text-white
              shadow-[0_10px_25px_rgba(0,0,0,0.35),0_4px_10px_rgba(0,0,0,0.2)]
              transition-all
              duration-200
              ease-out
              hover:-translate-y-1
              hover:bg-zinc-900
              hover:shadow-[0_16px_35px_rgba(0,0,0,0.4),0_6px_14px_rgba(0,0,0,0.25)]
              active:translate-y-0
              active:scale-95
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-zinc-950
              focus-visible:ring-offset-2
              dark:border-zinc-200
              dark:bg-zinc-100
              dark:text-zinc-950
              dark:shadow-[0_10px_25px_rgba(0,0,0,0.55),0_4px_10px_rgba(0,0,0,0.35)]
              dark:hover:bg-white
              dark:hover:shadow-[0_16px_35px_rgba(0,0,0,0.65),0_6px_14px_rgba(0,0,0,0.4)]
              dark:focus-visible:ring-zinc-100
            "
          >
            <Squares2X2Icon
              className="
                h-7
                w-7
                transition-transform
                duration-200
                ease-out
                group-hover:scale-110
              "
            />
          </Button>
        </DialogTrigger>

        {/* ====================================================
            DIALOG
        ===================================================== */}

        <DialogContent
          className="
            w-[calc(100%-2rem)]
            max-w-md
            rounded-2xl
            border
            border-zinc-200
            bg-white
            p-6
            shadow-2xl
            dark:border-zinc-800
            dark:bg-zinc-950
          "
        >
          <div
            className="
              flex
              flex-col
              gap-5
            "
          >

            <div
              className="
                flex
                flex-col
                gap-4
              "
            >
              {children}
            </div>

            <div
              className="
                border-t
                border-zinc-100

                pt-4

                dark:border-zinc-800
              "
            >
              {user?.user?.isDev !== true && (
                <Button type="button" onClick={chatSupport} className="mb-2 h-11 w-full gap-2 rounded-xl font-medium">
                  <LifeBuoy className="h-5 w-5" />
                  Chat with BADE Support
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={openWhatsApp}
                className="h-11 w-full gap-2 rounded-xl font-medium"
              >
                <MessageCircle className="h-5 w-5" />
                Contact Support on WhatsApp
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
