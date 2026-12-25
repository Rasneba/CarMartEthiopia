import { cn } from "@/lib/utils";

export function PriceDisplay({ price, onRequest = false, className }: { price: number; onRequest?: boolean; className?: string }) {
  if (onRequest || price <= 0) return <strong className={cn("price on-request", className)}>Price on request</strong>;
  return <strong className={cn("price", className)}><span>ETB</span> {new Intl.NumberFormat("en-US").format(price)}</strong>;
}
