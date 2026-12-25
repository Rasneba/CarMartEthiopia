import Image from "next/image";
import Link from "next/link";
import type { PublicDealership } from "@/lib/repository";
import { DealershipBadge } from "./DealershipBadge";

export function DealerLogo({ dealer }: { dealer: Pick<PublicDealership, "logo" | "initials"> }) {
  return <span className="dealer-logo" aria-hidden="true">{dealer.logo ? <Image src={dealer.logo} alt="" fill sizes="72px" unoptimized /> : dealer.initials}</span>;
}

export function DealershipCard({ dealer }: { dealer: PublicDealership }) {
  return (
    <article className="dealer-row">
      <DealerLogo dealer={dealer} />
      <div><h3>{dealer.name}</h3><p>{dealer.area}</p><p>{dealer.listings} {dealer.listings === 1 ? "car" : "cars"} for sale</p><DealershipBadge badge={dealer.badge} small /></div>
      <Link href={`/dealerships/${dealer.id}`} className="button button-outline button-small">View dealership<span className="sr-only">: {dealer.name}</span></Link>
    </article>
  );
}
