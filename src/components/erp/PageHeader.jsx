// The top of a V5 page: title, one line about it, and its actions. On phones the actions go under the
// title at full width; from tablets up they sit beside it.

import { cn } from "@/lib/utils";

export default function PageHeader({ title, description, actions, className }) {
  return (
    <header className={cn("flex flex-col gap-3 md:flex-row md:items-start md:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="text-xl font-semibold md:text-2xl">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 max-md:[&>*]:flex-1">{actions}</div>}
    </header>
  );
}
