"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useState } from "react";
import { Car, LayoutDashboard, MessageSquare, Store, Users } from "lucide-react";
import type { AdminDealerRecord, AdminInquiryRecord, AdminListingRecord, AdminUserRecord } from "@/lib/repository";
import { formatPrice, locationLabel, mileageLabel, statedFeatures, vehicleTitle } from "@/lib/vehicles";
import { DashboardShell, type DashboardMessage, type DashboardTab } from "./DashboardShell";
import { EmptyState } from "./EmptyState";
import { MobileSheet } from "./MobileSheet";
import { SpecificationList } from "./SpecificationList";
import { StatusBadge, listingState } from "./StatusBadge";

type Selection = { type: "listing"; item: AdminListingRecord } | { type: "dealer"; item: AdminDealerRecord } | { type: "user"; item: AdminUserRecord } | { type: "inquiry"; item: AdminInquiryRecord };

const demoTag = <span className="status-badge">Demo, hidden from buyers</span>;

export function AdminDashboard({ initialListings, initialDealers, initialUsers, initialInquiries }: { initialListings: AdminListingRecord[]; initialDealers: AdminDealerRecord[]; initialUsers: AdminUserRecord[]; initialInquiries: AdminInquiryRecord[] }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [listings, setListings] = useState(initialListings);
  const [dealers, setDealers] = useState(initialDealers);
  const [users, setUsers] = useState(initialUsers);
  const [inquiries, setInquiries] = useState(initialInquiries);
  const [listingFilter, setListingFilter] = useState("Pending");
  const [listingQuery, setListingQuery] = useState("");
  const [dealerFilter, setDealerFilter] = useState("Pending");
  const [userQuery, setUserQuery] = useState("");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [reason, setReason] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<DashboardMessage>(null);
  const dismiss = useCallback(() => setMessage(null), []);

  const pendingListings = listings.filter((listing) => listing.status === "Pending");
  const pendingDealers = dealers.filter((dealer) => dealer.status === "Pending");
  const openInquiries = inquiries.filter((inquiry) => inquiry.status === "Open");
  const shownListings = listings.filter((listing) => (listingFilter === "All" || listing.status === listingFilter) && `${vehicleTitle(listing.vehicle)} ${listing.vehicle.seller.name}`.toLowerCase().includes(listingQuery.trim().toLowerCase()));
  const shownDealers = dealers.filter((dealer) => dealerFilter === "All" || dealer.status === dealerFilter);
  const shownUsers = users.filter((user) => `${user.name} ${user.email} ${user.role}`.toLowerCase().includes(userQuery.trim().toLowerCase()));
  const sellerOf = (listing: AdminListingRecord) => dealers.find((dealer) => dealer.id === listing.vehicle.seller.id);
  const tabs: DashboardTab[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard }, { id: "listings", label: "Listings", icon: Car, count: pendingListings.length }, { id: "dealers", label: "Sellers", icon: Store, count: pendingDealers.length },
    { id: "users", label: "Users", icon: Users }, { id: "inquiries", label: "Inquiries", icon: MessageSquare, count: openInquiries.length },
  ];

  function open(next: Selection) { setSelection(next); setReason(""); setReviewError(""); }

  async function decide(action: string, needsReason: string | false = false) {
    if (!selection || busy) return;
    if (needsReason && reason.trim().length < 5) { setReviewError(needsReason); return; }
    setBusy(action);
    setReviewError("");
    const id = selection.type === "listing" ? selection.item.vehicle.id : selection.item.id;
    try {
      const response = await fetch("/api/admin/moderation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entity: selection.type, id, action, reason }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The decision could not be saved.");
      const note = reason.trim() || null;
      if (selection.type === "listing") {
        const approved = action === "approve";
        setListings((current) => current.map((listing) => listing.vehicle.id === id ? { ...listing, status: approved ? "Approved" : "Rejected", moderationReason: note, availability: !approved ? "Unavailable" : listing.availability === "Pending" ? "Active" : listing.availability } : listing));
        const seller = sellerOf(selection.item);
        setMessage({ tone: "success", text: approved ? seller && seller.status !== "Approved" ? `Listing approved. It stays hidden until you also approve the seller, ${seller.name}.` : "Listing approved. Buyers can see it now." : "Listing rejected. The seller sees your reason." });
      } else if (selection.type === "dealer") {
        setDealers((current) => current.map((dealer) => dealer.id === id ? { ...dealer, status: action === "approve" ? "Approved" : action === "reject" ? "Rejected" : "Pending", verificationStatus: action === "approve" ? "Verified" : action === "reject" ? "Rejected" : "Under Review" } : dealer));
        setMessage({ tone: "success", text: action === "approve" ? "Seller approved. Their approved listings are now public." : action === "reject" ? "Seller rejected. Their listings are hidden." : "Seller marked as in review." });
      } else if (selection.type === "user") {
        setUsers((current) => current.map((user) => user.id === id ? { ...user, status: action === "activate" ? "Active" : "Suspended" } : user));
        setMessage({ tone: "success", text: action === "activate" ? "User activated." : "User suspended and signed out." });
      } else {
        setInquiries((current) => current.map((inquiry) => inquiry.id === id ? { ...inquiry, status: action === "flag" ? "Flagged" : "Resolved" } : inquiry));
        setMessage({ tone: "success", text: action === "flag" ? "Inquiry flagged." : "Inquiry resolved." });
      }
      setSelection(null);
    } catch (error) { setReviewError(error instanceof Error && !(error instanceof TypeError) ? error.message : "CarMart could not be reached. Try again."); }
    finally { setBusy(""); }
  }

  const listingRow = (listing: AdminListingRecord) => {
    const { vehicle } = listing;
    const title = vehicleTitle(vehicle);
    return <article className="admin-listing-card" key={vehicle.id}>
      <span className="row-photo"><Image src={vehicle.images[0]} alt="" fill unoptimized={vehicle.images[0].startsWith("/api/")} sizes="144px" /></span>
      <div className="row-main"><div className="row-title"><h3>{title}</h3><StatusBadge status={listingState(listing.status, listing.availability)} />{listing.isDemo && demoTag}</div><strong className="price">{formatPrice(vehicle.price, vehicle.priceOnRequest)}</strong><p>{vehicle.seller.name}, {locationLabel(vehicle.location)}. {vehicle.images.length} {vehicle.images.length === 1 ? "photo" : "photos"}, submitted {listing.submitted}.</p>{listing.moderationReason && <p className="field-error">{listing.moderationReason}</p>}</div>
      <div className="row-actions"><button type="button" className="button button-dark button-small" onClick={() => open({ type: "listing", item: listing })}>Review listing<span className="sr-only">: {title}</span></button><Link href={`/dealer/listings/${vehicle.id}/edit`} className="button button-outline button-small" aria-label={`Edit ${title}`}>Edit</Link></div>
    </article>;
  };
  const dealerRow = (dealer: AdminDealerRecord) => <article className="admin-dealer-card" key={dealer.id}>
    <div className="row-main"><div className="row-title"><h3>{dealer.name}</h3><StatusBadge status={dealer.status} />{dealer.isDemo && demoTag}</div><p>{dealer.kind}, {dealer.area}. {dealer.phone}, {dealer.email}</p><p>{dealer.kind === "Dealership" ? dealer.dealershipStatus ? `Dealership review: ${dealer.dealershipStatus}` : "No dealership review started, so no verified badge" : "Private sellers do not get a verified badge"}</p></div>
    <div className="row-actions"><button type="button" className="button button-dark button-small" onClick={() => open({ type: "dealer", item: dealer })}>Review<span className="sr-only"> {dealer.name}</span></button></div>
  </article>;
  const item = selection?.item;
  const note = (label: string) => <label className="field"><span>{label}</span><textarea className="textarea" rows={3} value={reason} onChange={(event) => { setReason(event.target.value); setReviewError(""); }} maxLength={500} /></label>;
  const footers = {
    listing: <><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => decide("reject", "Add a rejection reason of at least 5 characters. The seller sees it.")}>Reject</button><button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => decide("approve")}>{busy === "approve" ? "Saving" : "Approve"}</button></>,
    dealer: <><button type="button" className="button button-outline" disabled={busy !== ""} onClick={() => decide("review")}>In review</button><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => decide("reject", "Add a rejection reason of at least 5 characters. The seller sees it.")}>Reject</button><button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => decide("approve")}>Approve</button></>,
    user: <>{selection?.type === "user" && selection.item.status === "Active" ? <button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => decide("suspend", "Add a suspension reason of at least 5 characters.")}>Suspend</button> : <button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => decide("activate")}>Activate</button>}</>,
    inquiry: <><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => decide("flag", "Add a reason of at least 5 characters.")}>Flag</button><button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => decide("resolve")}>Resolve</button></>,
  };

  return (
    <DashboardShell label="Admin" title="Marketplace admin" subtitle="Decisions are recorded with your name and the time." tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} message={message} onDismiss={dismiss} actions={<Link href="/admin/dealerships" className="button button-primary button-small">Dealership reviews</Link>}>
      {activeTab === "overview" && <>
        <section className="dashboard-stats" aria-label="Waiting for review">
          <button type="button" onClick={() => { setListingFilter("Pending"); setActiveTab("listings"); }}><strong>{pendingListings.length}</strong><span>Listings to review</span></button>
          <button type="button" onClick={() => { setDealerFilter("Pending"); setActiveTab("dealers"); }}><strong>{pendingDealers.length}</strong><span>Sellers to review</span></button>
          <button type="button" onClick={() => setActiveTab("inquiries")}><strong>{openInquiries.length}</strong><span>Open inquiries</span></button>
          <button type="button" onClick={() => setActiveTab("users")}><strong>{users.length}</strong><span>Accounts</span></button>
        </section>
        <section><div className="dashboard-section-title"><h2>Listings to review</h2></div>{pendingListings.length ? <div className="row-list">{pendingListings.slice(0, 5).map(listingRow)}</div> : <p className="muted">Nothing is waiting.</p>}</section>
        <section><div className="dashboard-section-title"><h2>Sellers to review</h2></div>{pendingDealers.length ? <div className="row-list">{pendingDealers.slice(0, 5).map(dealerRow)}</div> : <p className="muted">Nothing is waiting.</p>}</section>
      </>}
      {activeTab === "listings" && <section><div className="dashboard-section-title"><h2>Listings</h2></div><div className="dashboard-toolbar"><label className="field"><span className="sr-only">Search listings</span><input className="input" type="search" placeholder="Car or seller" value={listingQuery} onChange={(event) => setListingQuery(event.target.value)} /></label><label className="field"><span className="sr-only">Filter listings</span><select className="select" value={listingFilter} onChange={(event) => setListingFilter(event.target.value)}><option value="Pending">To review</option><option>Approved</option><option>Rejected</option><option>All</option></select></label></div>{shownListings.length ? <div className="row-list">{shownListings.map(listingRow)}</div> : <EmptyState title="No listings here">Nothing matches this filter.</EmptyState>}</section>}
      {activeTab === "dealers" && <section><div className="dashboard-section-title"><h2>Sellers</h2></div><p className="muted dashboard-lead">Approving a seller lets their approved listings go public. It does not give a verified badge. The badge comes only from an approved <Link href="/admin/dealerships">dealership review</Link>.</p><div className="dashboard-toolbar"><label className="field"><span className="sr-only">Filter sellers</span><select className="select" value={dealerFilter} onChange={(event) => setDealerFilter(event.target.value)}><option value="Pending">To review</option><option>Approved</option><option>Rejected</option><option>All</option></select></label></div>{shownDealers.length ? <div className="row-list">{shownDealers.map(dealerRow)}</div> : <EmptyState title="No sellers here">Nothing matches this filter.</EmptyState>}</section>}
      {activeTab === "users" && <section><div className="dashboard-section-title"><h2>Users</h2></div><div className="dashboard-toolbar"><label className="field"><span className="sr-only">Search users</span><input className="input" type="search" placeholder="Name, email, or role" value={userQuery} onChange={(event) => setUserQuery(event.target.value)} /></label></div><div className="row-list">{shownUsers.map((user) => <article className="admin-user-card" key={user.id}><div className="row-main"><div className="row-title"><h3>{user.name}</h3><StatusBadge status={user.status} /></div><p>{user.email}</p><p>{user.role}, joined {user.joined}</p></div><div className="row-actions"><button type="button" className="button button-outline button-small" onClick={() => open({ type: "user", item: user })}>Manage<span className="sr-only"> {user.name}</span></button></div></article>)}</div></section>}
      {activeTab === "inquiries" && <section><div className="dashboard-section-title"><h2>Inquiries</h2></div>{inquiries.length ? <div className="row-list">{inquiries.map((inquiry) => <article className="dashboard-inquiry-card" key={inquiry.id}><div className="row-title"><h3>{inquiry.buyer}</h3><StatusBadge status={inquiry.status} /></div><p className="muted">{inquiry.vehicle}. {inquiry.contact}</p><p className="inquiry-message">{inquiry.message}</p><div className="button-row"><button type="button" className="button button-outline button-small" onClick={() => open({ type: "inquiry", item: inquiry })}>Moderate</button></div></article>)}</div> : <EmptyState title="No inquiries yet">Messages buyers send to sellers appear here.</EmptyState>}</section>}

      <MobileSheet open={Boolean(selection)} onClose={() => setSelection(null)} title={selection?.type === "listing" ? "Review listing" : selection?.type === "dealer" ? "Review seller" : selection?.type === "user" ? "Manage user" : "Moderate inquiry"} footer={selection ? footers[selection.type] : undefined}>
        {item && selection && <div className="admin-review-content">
          {selection.type === "listing" && <>
            <div className="review-photos" tabIndex={0} role="region" aria-label="Photos">{selection.item.vehicle.images.map((image, index) => (
              // eslint-disable-next-line @next/next/no-img-element -- private review photos are not optimized
              <img key={image} src={image} alt={`Photo ${index + 1}`} loading="lazy" />))}</div>
            <div><h3>{vehicleTitle(selection.item.vehicle)}</h3><strong className="price">{formatPrice(selection.item.vehicle.price, selection.item.vehicle.priceOnRequest)}</strong></div>
            {selection.item.moderationReason && <p className="notice warning">{selection.item.moderationReason}</p>}
            {sellerOf(selection.item) && sellerOf(selection.item)!.status !== "Approved" && <p className="notice warning">The seller, {selection.item.vehicle.seller.name}, is not approved yet. Approve them under Sellers too, or this listing stays hidden.</p>}
            <SpecificationList items={[["Seller", `${selection.item.vehicle.seller.name} (${selection.item.vehicle.seller.kind.toLowerCase()})`], ["Location", locationLabel(selection.item.vehicle.location)], ["Condition", selection.item.vehicle.condition], ["Mileage", mileageLabel(selection.item.vehicle)], ["Engine", selection.item.vehicle.engine], ["Transmission", selection.item.vehicle.transmission], ["Fuel", selection.item.vehicle.fuel], ["Drivetrain", selection.item.vehicle.drivetrain], ["Color", selection.item.vehicle.color], ["Import and duty", selection.item.vehicle.importStatus], ["Registration", selection.item.vehicle.registrationStatus]]} />
            <p className="detail-description">{selection.item.vehicle.description}</p>
            {statedFeatures(selection.item.vehicle).length > 0 && <p className="muted">{statedFeatures(selection.item.vehicle).join(", ")}</p>}
            {note("Moderation note (required to reject)")}
          </>}
          {selection.type === "dealer" && <>
            <SpecificationList items={[["Name", selection.item.name], ["Type", selection.item.kind], ["Area", selection.item.area], ["Phone", selection.item.phone], ["Email", selection.item.email], ["Dealership review", selection.item.dealershipStatus]]} />
            {selection.item.description && <p className="detail-description">{selection.item.description}</p>}
            {selection.item.documentName ? <a className="text-link" href={`/api/dealer/document?sellerId=${encodeURIComponent(selection.item.id)}`} target="_blank" rel="noreferrer">Open {selection.item.documentName}</a> : <p className="muted">No document uploaded.</p>}
            {note("Note (required to reject)")}
          </>}
          {selection.type === "user" && <><SpecificationList items={[["Name", selection.item.name], ["Email", selection.item.email], ["Role", selection.item.role], ["Status", selection.item.status]]} />{note("Reason (required to suspend)")}</>}
          {selection.type === "inquiry" && <><p className="inquiry-message">{selection.item.message}</p><p className="muted">{selection.item.buyer} about {selection.item.vehicle}</p>{note("Note (required to flag)")}</>}
          {reviewError && <p className="field-error" role="alert">{reviewError}</p>}
        </div>}
      </MobileSheet>
    </DashboardShell>
  );
}
