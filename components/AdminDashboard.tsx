"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BarChart3, Building2, Car, CheckCircle2, Clock, FileText, LayoutDashboard, MessageSquare, Search, ShieldCheck, Users, XCircle } from "lucide-react";
import { DashboardShell, type DashboardTab } from "./DashboardShell";
import { MobileSheet } from "./MobileSheet";
import { formatPrice } from "@/lib/vehicles";
import type { AdminDealerRecord, AdminInquiryRecord, AdminListingRecord, AdminUserRecord } from "@/lib/repository";
import { cn } from "@/lib/utils";

const tabs: DashboardTab[] = [{ id: "overview", label: "Overview", icon: LayoutDashboard }, { id: "listings", label: "Listings", icon: Car }, { id: "dealers", label: "Dealers", icon: ShieldCheck }, { id: "users", label: "Users", icon: Users }, { id: "inquiries", label: "Inquiries", icon: MessageSquare }];
type ListingRecord = AdminListingRecord;
type DealerRecord = AdminDealerRecord;
type UserRecord = AdminUserRecord;
type InquiryRecord = AdminInquiryRecord;

export function AdminDashboard({ initialListings, initialDealers, initialUsers, initialInquiries }: { initialListings: AdminListingRecord[]; initialDealers: AdminDealerRecord[]; initialUsers: AdminUserRecord[]; initialInquiries: AdminInquiryRecord[] }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [listings, setListings] = useState(initialListings);
  const [dealers, setDealers] = useState(initialDealers);
  const [users, setUsers] = useState(initialUsers);
  const [inquiries, setInquiries] = useState(initialInquiries);
  const [listingFilter, setListingFilter] = useState("Pending");
  const [userQuery, setUserQuery] = useState("");
  const [selectedListing, setSelectedListing] = useState<ListingRecord | null>(null);
  const [selectedDealer, setSelectedDealer] = useState<DealerRecord | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
  const [selectedInquiry, setSelectedInquiry] = useState<InquiryRecord | null>(null);
  const [documentType, setDocumentType] = useState("registration");
  const [reason, setReason] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(""), 5000); return () => window.clearTimeout(timer); }, [notice]);
  const filteredListings = listings.filter((listing) => listingFilter === "All" || listing.status === listingFilter);
  const filteredUsers = useMemo(() => users.filter((user) => `${user.name} ${user.email} ${user.role}`.toLowerCase().includes(userQuery.toLowerCase())), [users, userQuery]);
  const pendingListings = listings.filter((listing) => listing.status === "Pending").length;
  const pendingDealers = dealers.filter((dealer) => dealer.status === "Pending").length;
  const openInquiries = inquiries.filter((inquiry) => inquiry.status === "Open").length;
  const notifications = [
    ...listings.filter((listing) => listing.status === "Pending").slice(0, 2).map((listing) => ({ title: "Listing needs review", detail: `${listing.vehicle.brand} ${listing.vehicle.model}` })),
    ...dealers.filter((dealer) => dealer.status === "Pending").slice(0, 1).map((dealer) => ({ title: "Dealer needs verification", detail: dealer.name })),
    ...inquiries.filter((inquiry) => inquiry.status === "Open").slice(0, 1).map((inquiry) => ({ title: "Open saved inquiry", detail: inquiry.vehicle })),
  ];

  async function moderate(entity: string, id: string, action: string, moderationReason = "") {
    const response = await fetch("/api/admin/moderation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entity, id, action, reason: moderationReason }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Moderation could not be completed.");
    return data;
  }

  function openReview<T>(setter: (value: T) => void, value: T) {
    setter(value);
    setReason("");
    setReviewError("");
    setDocumentType("registration");
  }

  async function listingDecision(action: "approve" | "reject") {
    if (!selectedListing) return;
    if (action === "reject" && reason.trim().length < 5) { setReviewError("Add a rejection reason of at least 5 characters."); return; }
    setBusy(action);
    try {
      await moderate("listing", selectedListing.vehicle.id, action, reason);
      setListings((current) => current.map((listing) => listing.vehicle.id === selectedListing.vehicle.id ? { ...listing, status: action === "approve" ? "Approved" : "Rejected", availability: action === "reject" ? "Unavailable" : listing.availability === "Pending" && action === "approve" ? "Active" : listing.availability } : listing));
      setSelectedListing(null);
      setNotice(`Listing ${action === "approve" ? "approved and published" : "rejected"}. Decision saved to PostgreSQL.`);
    } catch (error) { setReviewError(error instanceof Error ? error.message : "Moderation failed."); }
    finally { setBusy(""); }
  }

  async function dealerDecision(action: "approve" | "reject" | "review") {
    if (!selectedDealer) return;
    if (action === "reject" && reason.trim().length < 5) { setReviewError("Add a rejection reason of at least 5 characters."); return; }
    setBusy(action);
    try {
      await moderate("dealer", selectedDealer.id, action, reason);
      setDealers((current) => current.map((dealer) => dealer.id === selectedDealer.id ? {
        ...dealer,
        status: action === "approve" ? "Approved" : action === "reject" ? "Rejected" : "Pending",
        verificationStatus: action === "approve" ? "Verified" : action === "reject" ? "Rejected" : "Under Review",
      } : dealer));
      setSelectedDealer(null);
      setNotice(action === "approve" ? "Dealer verified. Decision saved to PostgreSQL." : action === "reject" ? "Dealer rejected. Decision saved to PostgreSQL." : "Dealer marked under review.");
    } catch (error) { setReviewError(error instanceof Error ? error.message : "Verification failed."); }
    finally { setBusy(""); }
  }

  async function userDecision(action: "activate" | "suspend") {
    if (!selectedUser) return;
    if (action === "suspend" && reason.trim().length < 5) { setReviewError("Add a suspension reason of at least 5 characters."); return; }
    setBusy(action);
    try {
      await moderate("user", selectedUser.id, action, reason);
      setUsers((current) => current.map((user) => user.id === selectedUser.id ? { ...user, status: action === "activate" ? "Active" : "Suspended" } : user));
      setSelectedUser(null);
      setNotice(`User ${action === "activate" ? "activated" : "suspended"}. Change saved to PostgreSQL.`);
    } catch (error) { setReviewError(error instanceof Error ? error.message : "User action failed."); }
    finally { setBusy(""); }
  }

  async function inquiryDecision(action: "flag" | "resolve") {
    if (!selectedInquiry) return;
    if (action === "flag" && reason.trim().length < 5) { setReviewError("Add a flag reason of at least 5 characters."); return; }
    setBusy(action);
    try {
      await moderate("inquiry", selectedInquiry.id, action, reason);
      setInquiries((current) => current.map((inquiry) => inquiry.id === selectedInquiry.id ? { ...inquiry, status: action === "flag" ? "Flagged" : "Resolved" } : inquiry));
      setSelectedInquiry(null);
      setNotice(`Inquiry ${action === "flag" ? "flagged" : "resolved"}. Change saved to PostgreSQL.`);
    } catch (error) { setReviewError(error instanceof Error ? error.message : "Inquiry action failed."); }
    finally { setBusy(""); }
  }

  const stats = [
    { label: "Total users", value: users.length, note: "Registered accounts", icon: Users, tab: "users" },
    { label: "Pending listings", value: pendingListings, note: "Ready for review", icon: Clock, tab: "listings" },
    { label: "Dealer verification", value: pendingDealers, note: "In the queue", icon: ShieldCheck, tab: "dealers" },
    { label: "Open inquiries", value: openInquiries, note: "Requiring monitoring", icon: MessageSquare, tab: "inquiries" },
  ];

  function listingCard(listing: ListingRecord) {
    const name = `${listing.vehicle.brand} ${listing.vehicle.model}`;
    return <article className="admin-listing-card" key={listing.vehicle.id}><div className="admin-listing-image"><Image src={listing.vehicle.images[0]} alt={name} fill unoptimized={listing.vehicle.images[0].startsWith("/api/")} sizes="(max-width: 768px) 100vw, 320px" /><span className={cn("status-badge", listing.status.toLowerCase())}>{listing.status}</span></div><div className="admin-listing-info"><p className="eyebrow">SUBMITTED {listing.submitted.toUpperCase()}</p><h3>{listing.vehicle.year} {name}</h3><strong>{formatPrice(listing.vehicle.price)}</strong><p>{listing.vehicle.seller.name} · {listing.vehicle.location}</p><div><span>Availability: {listing.availability}</span><span>Lifecycle: {listing.lifecycleStatus}</span><span>{listing.vehicle.images.length} photos</span></div>{listing.moderationReason && <p className="field-error">{listing.moderationReason}</p>}<button type="button" className="button button-primary button-small" onClick={() => openReview(setSelectedListing, listing)}><ShieldCheck size={16} /> Review listing</button></div></article>;
  }

  function dealerCard(dealer: DealerRecord) {
    return <article className="admin-dealer-card" key={dealer.id}><div className="admin-dealer-header"><span className="dealer-avatar">{dealer.initials}</span><div><h3>{dealer.name}</h3><p>{dealer.area} · {dealer.phone}</p></div><span className={cn("status-badge", dealer.status.toLowerCase())}>{dealer.verificationStatus}</span></div><div className="admin-document-row"><FileText size={18} /><span><strong>{dealer.document}</strong><small>{dealer.email} · Verification: {dealer.verificationStatus}</small></span></div>{dealer.description && <p className="muted">{dealer.description}</p>}<button type="button" className="button button-outline button-small" onClick={() => openReview(setSelectedDealer, dealer)}>Review verification</button></article>;
  }

  return (
    <DashboardShell role="Admin" title="Marketplace oversight." subtitle="Review, verify, and moderate from any screen." notifications={notifications} tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} actions={<><Link href="/admin/dealerships" className="button button-primary button-small"><Building2 size={16} /> Dealership KYB</Link><span className="admin-secure-badge"><ShieldCheck size={16} /> Admin verified</span></>}>
      {notice && <div className="dashboard-notice" role="status"><CheckCircle2 size={18} /><span>{notice}</span><button type="button" onClick={() => setNotice("")}>Dismiss</button></div>}
      {activeTab === "overview" && <><section className="dashboard-stats" aria-label="Admin summary">{stats.map(({ label, value, note, icon: Icon, tab }) => <button type="button" className="dashboard-stat-card" key={label} onClick={() => setActiveTab(tab)}><span><Icon size={20} /></span><div><p>{label}</p><strong>{value}</strong><small>{note}</small></div><BarChart3 size={16} /></button>)}</section><div className="admin-authorization-note"><ShieldCheck size={22} /><div><strong>Server-enforced administrator access</strong><p>Every moderation route verifies the signed admin role. Role-checked decisions are stored in PostgreSQL with an audit log.</p></div></div><section className="dash-card admin-queue-section"><div className="dash-section-heading"><div><p className="eyebrow">MODERATION QUEUE</p><h2>Listings awaiting review</h2></div><button type="button" onClick={() => setActiveTab("listings")}>View queue</button></div><div className="admin-queue-list">{listings.filter((listing) => listing.status === "Pending").slice(0, 2).map((listing) => <div key={listing.vehicle.id}><div className="mini-vehicle-image"><Image src={listing.vehicle.images[0]} alt="" fill unoptimized={listing.vehicle.images[0].startsWith("/api/")} sizes="72px" /></div><div><strong>{listing.vehicle.brand} {listing.vehicle.model}</strong><span>{listing.vehicle.seller.name} · {listing.submitted}</span></div><button type="button" className="button button-outline button-small" onClick={() => openReview(setSelectedListing, listing)}>Review</button></div>)}</div></section><section className="dash-card admin-queue-section"><div className="dash-section-heading"><div><p className="eyebrow">TRUST & SAFETY</p><h2>Dealer verification queue</h2></div><button type="button" onClick={() => setActiveTab("dealers")}>View queue</button></div><div className="admin-queue-list">{dealers.filter((dealer) => dealer.status === "Pending").slice(0, 2).map((dealer) => <div key={dealer.id}><span className="dealer-avatar">{dealer.initials}</span><div><strong>{dealer.name}</strong><span>{dealer.document}</span></div><button type="button" className="button button-outline button-small" onClick={() => openReview(setSelectedDealer, dealer)}>Review</button></div>)}</div></section></>}
      {activeTab === "listings" && <section><div className="dashboard-section-title"><div><p className="eyebrow">VEHICLE MODERATION</p><h2>Listing approvals</h2><p>Review vehicle information and listing details before deciding.</p></div><label className="dashboard-filter-select"><span className="sr-only">Filter listings</span><select value={listingFilter} onChange={(event) => setListingFilter(event.target.value)}><option>Pending</option><option>Approved</option><option>Rejected</option><option>All</option></select></label></div><div className="admin-listing-grid">{filteredListings.map(listingCard)}</div>{filteredListings.length === 0 && <div className="dashboard-empty"><CheckCircle2 size={28} /><h3>Queue clear</h3><p>No listings match this status.</p></div>}</section>}
      {activeTab === "dealers" && <section><div className="dashboard-section-title"><div><p className="eyebrow">TRUSTED SELLERS</p><h2>Dealer verification</h2><p>Review business information and uploaded verification documents.</p></div></div><div className="admin-dealer-grid">{dealers.map(dealerCard)}</div></section>}
      {activeTab === "users" && <section><div className="dashboard-section-title"><div><p className="eyebrow">ACCOUNT MANAGEMENT</p><h2>Users</h2><p>Role and status records are loaded from PostgreSQL.</p></div></div><div className="dashboard-toolbar"><label><Search size={18} /><span className="sr-only">Search users</span><input type="search" placeholder="Search name, email, or role…" value={userQuery} onChange={(event) => setUserQuery(event.target.value)} /></label></div><div className="admin-user-list">{filteredUsers.map((user) => <article className="admin-user-card" key={user.id}><span className="buyer-avatar">{user.name.replace("Demo ", "").slice(0, 2)}</span><div><h3>{user.name}</h3><p>{user.email}</p><span>{user.role} · Joined {user.joined}</span></div><span className={cn("status-badge", user.status.toLowerCase())}>{user.status}</span><button type="button" className="button button-outline button-small" onClick={() => openReview(setSelectedUser, user)}>Manage</button></article>)}</div></section>}
      {activeTab === "inquiries" && <section><div className="dashboard-section-title"><div><p className="eyebrow">TRUST & SAFETY</p><h2>Inquiry monitoring</h2><p>Monitor illustrative conversations for marketplace safety.</p></div><span className="status-badge new">{openInquiries} open</span></div><div className="dashboard-inquiry-list">{inquiries.map((inquiry) => <article className="dashboard-inquiry-card" key={inquiry.id}><div className="inquiry-card-header"><span className="buyer-avatar">{inquiry.buyer.replace("Demo Buyer ", "")}</span><div><h3>{inquiry.buyer}</h3><p>{inquiry.vehicle}</p></div><span className={cn("status-badge", inquiry.status.toLowerCase())}>{inquiry.status}</span></div><p className="inquiry-message">{inquiry.message}</p><div className="inquiry-card-actions"><span>{inquiry.id} · {inquiry.contact}</span><button type="button" className="button button-outline button-small" onClick={() => openReview(setSelectedInquiry, inquiry)}>Moderate</button></div></article>)}</div></section>}

      <MobileSheet open={Boolean(selectedListing)} onClose={() => setSelectedListing(null)} title="Review listing" eyebrow="VEHICLE MODERATION" className="admin-review-sheet" footer={<><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => listingDecision("reject")}><XCircle size={17} />{busy === "reject" ? "Rejecting…" : "Reject"}</button><button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => listingDecision("approve")}><CheckCircle2 size={17} />{busy === "approve" ? "Approving…" : "Approve"}</button></>}><>{selectedListing && <div className="admin-review-content"><div className="admin-review-vehicle"><Image src={selectedListing.vehicle.images[0]} alt={selectedListing.vehicle.model} fill unoptimized={selectedListing.vehicle.images[0].startsWith("/api/")} sizes="700px" /></div><div className="admin-review-title"><div><h3>{selectedListing.vehicle.year} {selectedListing.vehicle.brand} {selectedListing.vehicle.model}</h3><p>{selectedListing.vehicle.location}</p></div><strong>{formatPrice(selectedListing.vehicle.price)}</strong></div><div className="admin-review-seller"><ShieldCheck size={19} /><span><strong>{selectedListing.vehicle.seller.name}</strong><small>{selectedListing.vehicle.seller.kind} · Seller verification</small></span></div><p className="admin-review-description">{selectedListing.vehicle.description}</p><dl className="technical-list">{[["Mileage", `${selectedListing.vehicle.mileage.toLocaleString()} km`], ["Engine", selectedListing.vehicle.engine], ["Transmission", selectedListing.vehicle.transmission], ["Condition", selectedListing.vehicle.condition]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><div className="document-tabs" role="tablist" aria-label="Listing documents"><button type="button" role="tab" aria-selected={documentType === "registration"} className={cn(documentType === "registration" && "active")} onClick={() => setDocumentType("registration")}>Registration</button><button type="button" role="tab" aria-selected={documentType === "identity"} className={cn(documentType === "identity" && "active")} onClick={() => setDocumentType("identity")}>Seller identity</button></div><div className="document-preview"><FileText size={30} /><p className="eyebrow">DEMO DOCUMENT · NO SENSITIVE DATA</p><h3>{documentType === "registration" ? "Vehicle registration certificate" : "Seller identity record"}</h3><dl><div><dt>Document status</dt><dd>Illustrative preview</dd></div><div><dt>Verification</dt><dd>Not a real credential</dd></div><div><dt>Storage</dt><dd>Not uploaded or cached</dd></div></dl></div><p className="filter-privacy-note">Production document review requires authorized secure storage. Never place dealer documents in public caches.</p><label className="field"><span>Moderation note (required to reject)</span><textarea className="textarea" value={reason} onChange={(event) => { setReason(event.target.value); setReviewError(""); }} placeholder="Add context for the seller or moderation log…" maxLength={500} /></label>{reviewError && <p className="field-error" role="alert">{reviewError}</p>}</div>}</></MobileSheet>
      <MobileSheet open={Boolean(selectedDealer)} onClose={() => setSelectedDealer(null)} title="Verify dealer" eyebrow="DEALER VERIFICATION" footer={<><button type="button" className="button button-outline" disabled={busy !== ""} onClick={() => dealerDecision("review")}>{busy === "review" ? "Updating…" : "Mark under review"}</button><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => dealerDecision("reject")}>Reject</button><button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => dealerDecision("approve")}>Approve dealer</button></>}><>{selectedDealer && <div className="admin-review-content"><div className="admin-review-seller"><span className="dealer-avatar">{selectedDealer.initials}</span><span><strong>{selectedDealer.name}</strong><small>{selectedDealer.area} · {selectedDealer.phone} · {selectedDealer.email}</small></span></div><div className="document-preview"><FileText size={30} /><p className="eyebrow">VERIFICATION DOCUMENT</p><h3>{selectedDealer.document}</h3>{selectedDealer.documentName ? <a className="text-link" href={`/api/dealer/document?sellerId=${encodeURIComponent(selectedDealer.id)}`} target="_blank" rel="noreferrer">Open uploaded document</a> : <p>No document has been uploaded by this dealer yet. Review the business profile before approving.</p>}{selectedDealer.description && <p>{selectedDealer.description}</p>}</div><label className="field"><span>Verification note (required to reject)</span><textarea className="textarea" value={reason} onChange={(event) => { setReason(event.target.value); setReviewError(""); }} maxLength={500} /></label>{reviewError && <p className="field-error" role="alert">{reviewError}</p>}</div>}</></MobileSheet>
      <MobileSheet open={Boolean(selectedUser)} onClose={() => setSelectedUser(null)} title="Manage user" eyebrow="USER ADMINISTRATION" footer={<><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => userDecision("suspend")}>Suspend</button><button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => userDecision("activate")}>Activate</button></>}><>{selectedUser && <div className="admin-review-content"><dl className="technical-list"><div><dt>Name</dt><dd>{selectedUser.name}</dd></div><div><dt>Email</dt><dd>{selectedUser.email}</dd></div><div><dt>Role</dt><dd>{selectedUser.role}</dd></div><div><dt>Status</dt><dd>{selectedUser.status}</dd></div></dl><label className="field"><span>Action reason (required to suspend)</span><textarea className="textarea" value={reason} onChange={(event) => { setReason(event.target.value); setReviewError(""); }} maxLength={500} /></label>{reviewError && <p className="field-error" role="alert">{reviewError}</p>}</div>}</></MobileSheet>
      <MobileSheet open={Boolean(selectedInquiry)} onClose={() => setSelectedInquiry(null)} title="Moderate inquiry" eyebrow="INQUIRY MONITORING" footer={<><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => inquiryDecision("flag")}>Flag</button><button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => inquiryDecision("resolve")}>Resolve</button></>}><>{selectedInquiry && <div className="admin-review-content"><div className="inquiry-message">{selectedInquiry.message}</div><p className="muted">{selectedInquiry.buyer} · {selectedInquiry.vehicle}</p><label className="field"><span>Moderation note (required to flag)</span><textarea className="textarea" value={reason} onChange={(event) => { setReason(event.target.value); setReviewError(""); }} maxLength={500} /></label>{reviewError && <p className="field-error" role="alert">{reviewError}</p>}</div>}</></MobileSheet>
    </DashboardShell>
  );
}
