// A form's or page's main buttons. On phones they stay in reach above the tab bar while the page
// scrolls; from tablets up they are an ordinary row. Put it last, inside the form.

import { cn } from "@/lib/utils";

export default function ActionBar({ children, className }) {
  return (
    <div
      className={cn(
        "flex gap-2 max-md:sticky max-md:z-30 max-md:-mx-3 max-md:border-t max-md:bg-background/95 max-md:px-3 max-md:py-3 max-md:backdrop-blur max-md:[&>*]:flex-1 md:justify-end",
        "max-md:bottom-[calc(4rem+env(safe-area-inset-bottom,0px))]",
        className,
      )}
    >
      {children}
    </div>
  );
}
