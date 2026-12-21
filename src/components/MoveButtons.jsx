import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/ui";

/** Up / down order control, as on the categories screen. */
export function MoveButtons({ name, index, count, disabled, onMove }) {
  return (
    <div className="flex whitespace-nowrap">
      <Button size="sm" variant="ghost" className="px-1.5" aria-label={`Move ${name} up`} disabled={disabled || index === 0} onClick={() => onMove(-1)}><ArrowUp className="size-4" aria-hidden /></Button>
      <Button size="sm" variant="ghost" className="px-1.5" aria-label={`Move ${name} down`} disabled={disabled || index === count - 1} onClick={() => onMove(1)}><ArrowDown className="size-4" aria-hidden /></Button>
    </div>
  );
}

export const moved = (list, index, by) => { const next = [...list]; [next[index], next[index + by]] = [next[index + by], next[index]]; return next; };
