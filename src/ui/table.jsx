import { Children, cloneElement, isValidElement } from "react";
import { cn } from "./cn";

/**
 * The one list-table format: a rounded card, a shaded header row, 16px side padding on the outer columns.
 * A child marked `isTableFooter` (the Pager) is drawn as the card's bottom strip, outside the scroll area.
 */
export function Table({ children, className, caption, tableClassName }) {
  const all = Children.toArray(children);
  const isFooter = (c) => isValidElement(c) && c.type?.isTableFooter;
  const footer = all.filter(isFooter);
  return (
    <div className={cn("relative overflow-hidden rounded-2xl border border-line bg-surface", className)}>
      <div className="overflow-x-auto">
        <table className={cn("w-full min-w-[40rem] border-collapse text-left text-sm", tableClassName)}>{caption && <caption className="sr-only">{caption}</caption>}{all.filter((c) => !isFooter(c))}</table>
      </div>
      {footer.map((c) => cloneElement(c, { footer: true }))}
    </div>
  );
}
export const THead = ({ children }) => <thead className="bg-surface-2 text-[12px] font-semibold text-muted"><tr>{children}</tr></thead>;
export const Th = ({ className, ...p }) => <th scope="col" className={cn("px-3 py-3 font-semibold first:pl-4 last:pr-4", className)} {...p} />;
export const Tr = ({ className, ...p }) => <tr className={cn("border-t border-line-soft transition-colors hover:bg-text/[0.03]", className)} {...p} />;
export const Td = ({ className, ...p }) => <td className={cn("px-3 py-3 align-middle first:pl-4 last:pr-4", className)} {...p} />;
