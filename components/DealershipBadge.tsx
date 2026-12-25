import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** Renders only for a badge issued by an approved, current dealership review. */
export function DealershipBadge({ badge, small = false }: { badge?: string | null; small?: boolean }) {
  if (!badge) return null;
  return <span className={cn(small ? "verified-mini" : "verified-badge")}><BadgeCheck size={small ? 15 : 17} aria-hidden="true" />{badge}</span>;
}
