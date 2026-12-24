import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "./utils";

export interface TableContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  regionLabel?: string;
}

export const Table = React.forwardRef<HTMLTableElement, React.TableHTMLAttributes<HTMLTableElement> & { containerClassName?: string; regionLabel?: string }>(
  ({ className, containerClassName, regionLabel, ...props }, ref) => (
    <div
      className={cn(
        "w-full overflow-x-auto rounded-lg border border-line bg-surface",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
        containerClassName
      )}
      role="region"
      aria-label={regionLabel}
      tabIndex={0}
    >
      <table
        ref={ref}
        className={cn("w-full border-collapse text-left text-sm text-ink", className)}
        {...props}
      />
    </div>
  )
);
Table.displayName = "Table";

export const TableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
  <caption
    ref={ref}
    className={cn("p-3 text-left text-xs text-ink2 border-b border-line", className)}
    {...props}
  />
));
TableCaption.displayName = "TableCaption";

export const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, style, ...props }, ref) => (
  <thead
    ref={ref}
    className={cn("border-b border-line", className)}
    style={{ backgroundColor: "var(--pf-surface-alt)", ...style }}
    {...props}
  />
));
TableHeader.displayName = "TableHeader";

export const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody
    ref={ref}
    className={cn("divide-y divide-line", className)}
    {...props}
  />
));
TableBody.displayName = "TableBody";

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  selected?: boolean;
  interactive?: boolean;
}

export const TableRow = React.forwardRef<HTMLTableRowElement, TableRowProps>(
  ({ className, selected, interactive, style, ...props }, ref) => (
    <tr
      ref={ref}
      aria-selected={selected || undefined}
      className={cn(
        "border-b border-line last:border-b-0 transition-colors duration-100 motion-reduce:transition-none",
        interactive && "hover:bg-canvas",
        className
      )}
      style={
        selected
          ? { backgroundColor: "var(--pf-action-soft)", ...style }
          : style
      }
      {...props}
    />
  )
);
TableRow.displayName = "TableRow";

export type SortDirection = "asc" | "desc" | null;

export interface TableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  sortable?: boolean;
  sortDirection?: SortDirection;
  onSort?: () => void;
}

export const TableHead = React.forwardRef<HTMLTableCellElement, TableHeadProps>(
  ({ className, sortable, sortDirection = null, onSort, children, scope = "col", ...props }, ref) => {
    const ariaSort = sortable
      ? sortDirection === "asc"
        ? "ascending"
        : sortDirection === "desc"
          ? "descending"
          : "none"
      : undefined;

    return (
      <th
        ref={ref}
        scope={scope}
        aria-sort={ariaSort}
        className={cn(
          "px-3.5 py-2.5 text-xs font-semibold text-ink2 align-middle whitespace-normal leading-snug",
          "ledger-compact-head",
          className
        )}
        {...props}
      >
        {sortable ? (
          <button
            type="button"
            onClick={onSort}
            className={cn(
              "inline-flex items-center gap-1.5 min-h-[36px] text-left font-semibold text-ink2 hover:text-ink rounded px-1 -ml-1",
              "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            )}
          >
            <span>{children}</span>
            {sortDirection === "asc" ? (
              <ArrowUp className="h-3.5 w-3.5 shrink-0 text-action" aria-hidden="true" />
            ) : sortDirection === "desc" ? (
              <ArrowDown className="h-3.5 w-3.5 shrink-0 text-action" aria-hidden="true" />
            ) : (
              <ArrowUpDown className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
            )}
          </button>
        ) : (
          children
        )}
      </th>
    );
  }
);
TableHead.displayName = "TableHead";

export const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn(
      "px-3.5 py-3 align-middle text-sm text-ink leading-snug",
      "ledger-compact-cell",
      className
    )}
    {...props}
  />
));
TableCell.displayName = "TableCell";

export interface TableEmptyProps {
  colSpan: number;
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function TableEmpty({
  colSpan,
  icon,
  title,
  description,
  action,
}: TableEmptyProps) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center">
        <div className="flex flex-col items-center gap-2 max-w-md mx-auto">
          {icon && (
            <span className="text-ink2 opacity-75" aria-hidden="true">
              {icon}
            </span>
          )}
          <p className="text-base font-medium text-ink">{title}</p>
          {description && <p className="text-sm text-ink2">{description}</p>}
          {action && <div className="mt-2">{action}</div>}
        </div>
      </td>
    </tr>
  );
}
