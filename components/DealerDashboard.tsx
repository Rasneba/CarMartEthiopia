"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useMemo, useState } from "react";
import { BarChart3, Car, LayoutDashboard, MessageSquare, Store } from "lucide-react";
import type { DealerInquiry, DealerInventoryItem, DealerProfile, DealerStaffOption } from "@/lib/repository";
import { formatPrice, mileageLabel, vehicleTitle } from "@/lib/vehicles";
import { DashboardShell, type DashboardMessage, type DashboardTab } from "./DashboardShell";
import { EmptyState } from "./EmptyState";
import { ImageUpload } from "./ImageUpload";
import { MobileSheet } from "./MobileSheet";
import { StatusBadge, listingState } from "./StatusBadge";

type Props = { initialInventory: DealerInventoryItem[]; initialInquiries: DealerInquiry[]; sellerName: string; initialSeller?: DealerProfile | null; membershipRole?: string | null; initialStaff?: DealerStaffOption[]; mode?: "dealer" | "private" | "admin" };

const errorText = (error: unknown, fallback: string) => error instanceof Error && !(error instanceof TypeError) ? error.message : fallback;
const contactHref = (contact: string) => contact.includes("@") ? `mailto:${contact}` : `tel:${contact.replace(/[^\d+]/g, "")}`;

export function DealerDashboard({ initialInventory, initialInquiries, sellerName, initialSeller, membershipRole = null, initialStaff = [], mode = "dealer" }: Props) {
  const [activeTab, setActiveTab] = useState("overview");
  const [inventory, setInventory] = useState(initialInventory);
  const [inquiries, setInquiries] = useState(initialInquiries);
  const [seller, setSeller] = useState<DealerProfile | null>(initialSeller || null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [editItem, setEditItem] = useState<DealerInventoryItem | null>(null);
  const [edit, setEdit] = useState({ price: "", mileage: "", staff: "" });
  const [selected, setSelected] = useState<DealerInquiry | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState("");
  const [sheetError, setSheetError] = useState("");
  const [message, setMessage] = useState<DashboardMessage>(null);
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [profile, setProfile] = useState({ name: initialSeller?.name || sellerName || "", area: initialSeller?.area || "", phone: initialSeller?.phone || "", email: initialSeller?.email || "", description: initialSeller?.description || "", logoUrl: initialSeller?.logoUrl || "" });

  const dismiss = useCallback(() => setMessage(null), []);
  const ok = (text: string) => setMessage({ text, tone: "success" });
  const failed = (error: unknown, fallback: string) => setMessage({ text: errorText(error, fallback), tone: "error" });
  const state = (item: DealerInventoryItem) => listingState(item.moderationStatus, item.status);
  const filtered = useMemo(() => inventory.filter((item) => vehicleTitle(item.vehicle).toLowerCase().includes(query.trim().toLowerCase()) && (statusFilter === "All" || listingState(item.moderationStatus, item.status) === statusFilter)), [inventory, query, statusFilter]);
  const newInquiries = inquiries.filter((inquiry) => inquiry.status === "New").length;
  const views = inventory.reduce((total, item) => total + item.views, 0);
  const inquiryTotal = inventory.reduce((total, item) => total + item.inquiries, 0);
  const canAssign = membershipRole === "Owner" || membershipRole === "Manager";
  const canEditProfile = mode === "dealer" && Boolean(seller) && (!membershipRole || membershipRole === "Owner");
  const tabs: DashboardTab[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard }, { id: "inventory", label: mode === "private" ? "Listings" : "Inventory", icon: Car }, { id: "inquiries", label: "Inquiries", icon: MessageSquare, count: newInquiries },
    ...(mode === "dealer" ? [{ id: "profile", label: "Profile", icon: Store }] : []), { id: "performance", label: "Performance", icon: BarChart3 },
  ];
  const notifications = [
    ...inventory.filter((item) => item.moderationStatus === "Rejected").slice(0, 3).map((item) => ({ title: `${vehicleTitle(item.vehicle)} needs changes`, detail: item.moderationReason || "Edit the listing, then submit it again." })),
    ...(newInquiries ? [{ title: `${newInquiries} ${newInquiries === 1 ? "buyer is" : "buyers are"} waiting for a reply`, detail: "Open Inquiries to answer." }] : []),
  ];

  async function dealerAction(payload: Record<string, unknown>) {
    const response = await fetch("/api/dealer/actions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "That change could not be saved.");
    return data;
  }
  const patchItem = (id: string, change: (item: DealerInventoryItem) => DealerInventoryItem) => setInventory((current) => current.map((item) => item.vehicle.id === id ? change(item) : item));

  async function updateAvailability(item: DealerInventoryItem, status: string) {
    setBusy(item.vehicle.id);
    try {
      const data = await dealerAction({ action: "availability", vehicleId: item.vehicle.id, status });
      patchItem(item.vehicle.id, (entry) => ({ ...entry, status, lifecycleStatus: data.lifecycleStatus || entry.lifecycleStatus }));
      ok(`${vehicleTitle(item.vehicle)} is now marked ${listingState(item.moderationStatus, status).toLowerCase()}.`);
    } catch (error) { failed(error, "The status could not be changed."); }
    finally { setBusy(""); }
  }

  async function resubmit(item: DealerInventoryItem) {
    setBusy(item.vehicle.id);
    try {
      await dealerAction({ action: "resubmit", vehicleId: item.vehicle.id });
      patchItem(item.vehicle.id, (entry) => ({ ...entry, status: "Pending", moderationStatus: "Pending", moderationReason: null, lifecycleStatus: "Pending Review" }));
      ok(`${vehicleTitle(item.vehicle)} is back in review.`);
    } catch (error) { failed(error, "The listing could not be submitted again."); }
    finally { setBusy(""); }
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editItem || busy) return;
    setBusy("edit");
    setSheetError("");
    try {
      const price = Number(edit.price); const mileage = Number(edit.mileage);
      const data = await dealerAction({ action: "edit", vehicleId: editItem.vehicle.id, price, mileage, ...(canAssign ? { assignedStaffUserId: edit.staff || null } : {}) });
      patchItem(editItem.vehicle.id, (entry) => ({ ...entry, price, mileage, ...(canAssign ? { assignedStaffUserId: data.assignedStaffUserId || null, assignedStaffName: data.assignedStaffName || null } : {}), vehicle: { ...entry.vehicle, price, mileage, priceOnRequest: false } }));
      setEditItem(null);
      ok("Listing updated.");
    } catch (error) { setSheetError(errorText(error, "The listing could not be updated.")); }
    finally { setBusy(""); }
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy("profile");
    try {
      const response = await fetch("/api/dealer/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...profile, logoUrl: seller?.logoUrl || "" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The profile could not be saved.");
      setSeller(data.profile);
      ok("Profile saved.");
    } catch (error) { failed(error, "The profile could not be saved."); }
    finally { setBusy(""); }
  }

  async function uploadDocument(event: FormEvent) {
    event.preventDefault();
    if (!documentFile || busy) return;
    setBusy("document");
    try {
      const data = new FormData();
      data.append("document", documentFile);
      const response = await fetch("/api/dealer/document", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The document could not be uploaded.");
      setSeller((current) => current ? { ...current, documentName: result.documentName } : current);
      setDocumentFile(null);
      ok("Document saved. Only CarMart staff can open it.");
    } catch (error) { failed(error, "The document could not be uploaded."); }
    finally { setBusy(""); }
  }

  async function sendReply(event: FormEvent) {
    event.preventDefault();
    if (!selected || busy) return;
    setBusy("reply");
    setSheetError("");
    try {
      await dealerAction({ action: "respond", inquiryId: selected.id, message: reply });
      setInquiries((current) => current.map((inquiry) => inquiry.id === selected.id ? { ...inquiry, status: "Replied", response: reply } : inquiry));
      setSelected(null);
      ok("Reply saved. CarMart did not send an email or SMS, so contact the buyer directly too.");
    } catch (error) { setSheetError(errorText(error, "The reply could not be saved.")); }
    finally { setBusy(""); }
  }

  function openInquiry(inquiry: DealerInquiry) { setSelected(inquiry); setReply(inquiry.response || ""); setSheetError(""); }

  function inventoryRow(item: DealerInventoryItem) {
    const { vehicle } = item;
    const title = vehicleTitle(vehicle);
    const options = item.moderationStatus === "Approved" ? ["Active", "Reserved", "Sold", "Unavailable", "Archived"] : ["Pending", "Archived"];
    if (!options.includes(item.status)) options.unshift(item.status);
    const optionLabel = (status: string) => status === "Active" ? "Live" : status === "Unavailable" ? "Hidden" : status === "Pending" ? "In review" : status;
    return (
      <article className="dealer-inventory-card" key={vehicle.id}>
        <Link href={`/cars/${vehicle.id}`} className="row-photo" tabIndex={-1} aria-hidden="true"><Image src={vehicle.images[0]} alt="" fill unoptimized={vehicle.images[0].startsWith("/api/")} sizes="144px" /></Link>
        <div className="row-main">
          <div className="row-title"><h3><Link href={`/cars/${vehicle.id}`}>{title}</Link></h3><StatusBadge status={state(item)} /></div>
          <strong className="price">{formatPrice(item.price, vehicle.priceOnRequest)}</strong>
          <p>{mileageLabel(vehicle)}. {item.views.toLocaleString("en-US")} {item.views === 1 ? "view" : "views"}, {item.inquiries} {item.inquiries === 1 ? "inquiry" : "inquiries"}.{membershipRole && ` ${item.assignedStaffName ? `Assigned to ${item.assignedStaffName}` : "Not assigned"}.`}</p>
          {item.moderationStatus === "Rejected" && <p className="field-error">{item.moderationReason || "CarMart did not approve this listing. Edit it, then submit it again."}</p>}
        </div>
        <div className="row-actions">
          <label><span className="sr-only">Status of {title}</span><select className="select" value={item.status} disabled={busy === vehicle.id} onChange={(event) => updateAvailability(item, event.target.value)}>{options.map((status) => <option key={status} value={status}>{optionLabel(status)}</option>)}</select></label>
          <Link href={`/dealer/listings/${vehicle.id}/edit`} className="button button-outline button-small" aria-label={`Edit ${title}`}>Edit</Link>
          <button type="button" className="button button-outline button-small" aria-label={`Change price of ${title}`} onClick={() => { setEditItem(item); setEdit({ price: item.price ? String(item.price) : "", mileage: String(item.mileage), staff: item.assignedStaffUserId || "" }); setSheetError(""); }}>Price{canAssign ? " and staff" : ""}</button>
          {item.moderationStatus === "Rejected" && <button type="button" className="button button-dark button-small" disabled={busy === vehicle.id} onClick={() => resubmit(item)}>Submit again</button>}
        </div>
      </article>
    );
  }

  const inquiryRow = (inquiry: DealerInquiry) => (
    <article className="dashboard-inquiry-card" key={inquiry.id}>
      <div className="row-title"><h3>{inquiry.buyer}</h3><StatusBadge status={inquiry.status} /></div>
      <p className="muted">{inquiry.vehicle}, {inquiry.time}</p>
      <p className="inquiry-message">{inquiry.message}</p>
      {inquiry.response && <blockquote><strong>Your reply</strong><p>{inquiry.response}</p></blockquote>}
      <div className="button-row"><a className="button button-outline button-small" href={contactHref(inquiry.contact)}>{inquiry.contact}</a><button type="button" className="button button-dark button-small" onClick={() => openInquiry(inquiry)}>{inquiry.response ? "Edit reply" : "Reply"}</button></div>
    </article>
  );

  const counts = [
    { label: "Live", value: inventory.filter((item) => state(item) === "Live").length, filter: "Live" }, { label: "In review", value: inventory.filter((item) => state(item) === "In review").length, filter: "In review" },
    { label: "Needs changes", value: inventory.filter((item) => state(item) === "Needs changes").length, filter: "Needs changes" }, { label: "Sold", value: inventory.filter((item) => state(item) === "Sold").length, filter: "Sold" },
  ];
  const noListings = <EmptyState title="No listings yet" action={<Link href="/sell" className="button button-primary">List a car</Link>}>Your cars appear here with their review status.</EmptyState>;

  return (
    <DashboardShell label="Seller" title={mode === "admin" ? "All inventory" : mode === "private" ? "My listings" : seller?.name || sellerName} subtitle={mode === "admin" ? "Every seller's listings and inquiries." : undefined} tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} notifications={notifications} message={message} onDismiss={dismiss}
      actions={<>{mode === "dealer" && <Link href="/dealership" className="button button-outline button-small">Verification</Link>}<Link href="/sell" className="button button-primary button-small">List a car</Link></>}>
      {seller && seller.status !== "Approved" && <p className="notice warning dashboard-status">{seller.status === "Rejected" ? `CarMart did not approve this seller account.${seller.moderationReason ? ` Reason: ${seller.moderationReason}` : ""}` : mode === "private" ? "CarMart checks new sellers before their first listing goes live. Your listings stay private until then." : <>Your listings stay private until CarMart approves this dealership. <Link href="/dealership">Check your verification</Link></>}</p>}

      {activeTab === "overview" && <>
        <section className="dashboard-stats" aria-label="Listings by status">{counts.map((item) => <button type="button" key={item.label} onClick={() => { setStatusFilter(item.filter); setActiveTab("inventory"); }}><strong>{item.value}</strong><span>{item.label}</span></button>)}</section>
        {inventory.length === 0 ? noListings : <section><div className="dashboard-section-title"><h2>Latest listings</h2><button type="button" className="text-button" onClick={() => { setStatusFilter("All"); setActiveTab("inventory"); }}>All {inventory.length}</button></div><div className="row-list">{inventory.slice(0, 3).map(inventoryRow)}</div></section>}
        {inquiries.length > 0 && <section><div className="dashboard-section-title"><h2>Latest inquiries</h2><button type="button" className="text-button" onClick={() => setActiveTab("inquiries")}>All {inquiries.length}</button></div><div className="row-list">{inquiries.slice(0, 2).map(inquiryRow)}</div></section>}
      </>}

      {activeTab === "inventory" && <section><div className="dashboard-section-title"><h2>{mode === "private" ? "Listings" : "Inventory"}</h2></div>
        {inventory.length === 0 ? noListings : <>
          <div className="dashboard-toolbar"><label className="field"><span className="sr-only">Search listings</span><input className="input" type="search" placeholder="Make, model, or year" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label className="field"><span className="sr-only">Filter by status</span><select className="select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="All">All statuses</option>{["Live", "In review", "Needs changes", "Reserved", "Sold", "Hidden", "Archived"].map((status) => <option key={status}>{status}</option>)}</select></label></div>
          {filtered.length ? <div className="row-list">{filtered.map(inventoryRow)}</div> : <EmptyState title="Nothing matches" action={<button type="button" className="button button-outline" onClick={() => { setQuery(""); setStatusFilter("All"); }}>Show all listings</button>}>Try another word or status.</EmptyState>}
        </>}
      </section>}

      {activeTab === "inquiries" && <section><div className="dashboard-section-title"><h2>Inquiries</h2></div>{inquiries.length ? <div className="row-list">{inquiries.map(inquiryRow)}</div> : <EmptyState title="No inquiries yet">Messages from buyers appear here with their phone number or email.</EmptyState>}</section>}

      {activeTab === "profile" && (!canEditProfile || !seller ? <EmptyState title={membershipRole && membershipRole !== "Owner" ? "The owner manages this profile" : "No dealership profile yet"} action={<Link href="/dealership" className="button button-outline">Open dealership verification</Link>}>{membershipRole && membershipRole !== "Owner" ? `You are on staff as ${membershipRole.toLowerCase()}. You can manage listings and inquiries.` : "Register the dealership to create its profile."}</EmptyState> : <section>
        <div className="dashboard-section-title"><h2>Public profile</h2>{seller.status === "Approved" && <Link href={`/dealerships/${seller.id}`} className="text-link">View as a buyer</Link>}</div>
        <div className="profile-images"><ImageUpload kind="logo" url={seller.logo} onChange={(logo) => { setSeller((current) => current ? { ...current, logo, logoUrl: logo ? current.logoUrl : null } : current); ok(logo ? "Logo saved." : "Logo removed."); }} /><ImageUpload kind="cover" url={seller.cover} onChange={(cover) => { setSeller((current) => current ? { ...current, cover } : current); ok(cover ? "Cover photo saved." : "Cover photo removed."); }} /></div>
        <form className="wizard-fields two dashboard-form" onSubmit={saveProfile}>
          <label className="field"><span>Dealership name</span><input className="input" required minLength={2} maxLength={120} value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /><small className="field-hint">After approval, the name can only change through a new review.</small></label>
          <label className="field"><span>Area</span><input className="input" required minLength={2} maxLength={160} placeholder="Bole, Addis Ababa" value={profile.area} onChange={(event) => setProfile({ ...profile, area: event.target.value })} /></label>
          <label className="field"><span>Phone</span><input className="input" type="tel" required value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} /></label>
          <label className="field"><span>Email</span><input className="input" type="email" required value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} /></label>
          <label className="field wide"><span>About the dealership (optional)</span><textarea className="textarea" rows={4} maxLength={1000} value={profile.description} onChange={(event) => setProfile({ ...profile, description: event.target.value })} /></label>
          <div className="wide"><button className="button button-primary" type="submit" disabled={busy === "profile"}>{busy === "profile" ? "Saving" : "Save profile"}</button></div>
        </form>
        {!membershipRole && <form className="dashboard-form document-form" onSubmit={uploadDocument}><h3>Business document</h3><p className="muted">{seller.documentName ? `Saved: ${seller.documentName}.` : "No document uploaded."} For a verified badge, complete the <Link href="/dealership">dealership verification</Link>.</p><label className="field"><span>PDF or photo</span><input className="input file-input" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setDocumentFile(event.target.files?.[0] || null)} /></label><button className="button button-outline" type="submit" disabled={!documentFile || busy === "document"}>{busy === "document" ? "Uploading" : "Upload document"}</button></form>}
      </section>)}

      {activeTab === "performance" && <section><div className="dashboard-section-title"><h2>Performance</h2></div>
        {inventory.length === 0 ? noListings : <><p className="muted performance-summary">{views.toLocaleString("en-US")} views and {inquiryTotal} inquiries across {inventory.length} {inventory.length === 1 ? "listing" : "listings"}. Repeat views from the same person within an hour count once.</p>
          <table className="data-table"><thead><tr><th scope="col">Listing</th><th scope="col" className="number">Views</th><th scope="col" className="number">Inquiries</th></tr></thead><tbody>{[...inventory].sort((a, b) => b.views - a.views).map((item) => <tr key={item.vehicle.id}><th scope="row">{vehicleTitle(item.vehicle)}</th><td className="number" data-label="Views">{item.views.toLocaleString("en-US")}</td><td className="number" data-label="Inquiries">{item.inquiries}</td></tr>)}</tbody></table></>}
      </section>}

      <MobileSheet open={Boolean(editItem)} onClose={() => setEditItem(null)} title={editItem ? vehicleTitle(editItem.vehicle) : "Edit price"} footer={<><button type="button" className="button button-ghost" onClick={() => setEditItem(null)}>Cancel</button><button type="submit" form="dealer-edit-form" className="button button-primary" disabled={busy === "edit"}>{busy === "edit" ? "Saving" : "Save"}</button></>}>
        <form id="dealer-edit-form" className="inquiry-form" onSubmit={saveEdit}>
          <label className="field"><span>Price (ETB)</span><input className="input" type="number" inputMode="numeric" min="1000" required value={edit.price} onChange={(event) => setEdit({ ...edit, price: event.target.value })} />{editItem?.vehicle.priceOnRequest && <small className="field-hint">This listing shows &ldquo;Price on request&rdquo;. Saving a price here makes it public.</small>}</label>
          <label className="field"><span>Mileage (km)</span><input className="input" type="number" inputMode="numeric" min="0" required value={edit.mileage} onChange={(event) => setEdit({ ...edit, mileage: event.target.value })} /></label>
          {canAssign && <label className="field"><span>Assigned to</span><select className="select" value={edit.staff} onChange={(event) => setEdit({ ...edit, staff: event.target.value })}><option value="">Nobody</option>{initialStaff.filter((staff) => staff.role === "Sales Staff").map((staff) => <option key={staff.userId} value={staff.userId}>{staff.fullName}</option>)}</select><small className="field-hint">Sales staff only see the listings assigned to them.</small></label>}
          {sheetError && <p className="field-error" role="alert">{sheetError}</p>}
        </form>
      </MobileSheet>
      <MobileSheet open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `Reply to ${selected.buyer}` : "Reply"} footer={<><button type="button" className="button button-ghost" onClick={() => setSelected(null)}>Cancel</button><button type="submit" form="dealer-response-form" className="button button-primary" disabled={busy === "reply"}>{busy === "reply" ? "Saving" : "Save reply"}</button></>}>
        <form id="dealer-response-form" className="inquiry-form" onSubmit={sendReply}>
          <p className="inquiry-message">{selected?.message}</p>
          <label className="field"><span>Your reply</span><textarea className="textarea" rows={6} minLength={2} maxLength={1000} required value={reply} onChange={(event) => setReply(event.target.value)} /></label>
          <p className="muted">Buyers who were signed in see this in their CarMart account. CarMart does not send an email or SMS, so contact the buyer on {selected?.contact} as well.</p>
          {sheetError && <p className="field-error" role="alert">{sheetError}</p>}
        </form>
      </MobileSheet>
    </DashboardShell>
  );
}
