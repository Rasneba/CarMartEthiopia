"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertCircle, ArrowRight, BadgeCheck, Building2, Car, CheckCircle2, Clock, ExternalLink, FileText, History,
  LayoutDashboard, MapPin, MessageSquare, Phone, Plus, RefreshCw, Save, Send, ShieldCheck, Trash2, Upload, UserPlus, Users, X,
} from "lucide-react";
import { DashboardShell, type DashboardTab } from "./DashboardShell";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/lib/vehicles";
import { dealershipDocumentTypes, dealershipStatusHelp, documentLabel, type DealershipDocumentType } from "@/lib/dealershipMeta";
import type { DealershipLocationRecord, DealershipWorkspace } from "@/lib/dealerships";
import type { DealerInquiry, DealerInventoryItem } from "@/lib/repository";

const tabs: DashboardTab[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "inventory", label: "Inventory & enquiries", icon: Car },
  { id: "profile", label: "Business profile", icon: Building2 },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "staff", label: "Staff", icon: Users },
  { id: "branches", label: "Branches", icon: MapPin },
  { id: "verification", label: "Verification", icon: ShieldCheck },
  { id: "activity", label: "Audit history", icon: History },
];

const legalForms = ["Sole proprietorship", "Private limited company (PLC)", "Share company (SC)", "General partnership", "Other"];

function statusClass(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not set";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function namesConsistent(legalName: string, tradeName: string) {
  const ignored = new Set(["plc", "sc", "llc", "ltd", "limited", "private", "pvt", "share", "company", "the", "and"]);
  const tokens = (value: string) => value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((token) => token.length > 1 && !ignored.has(token));
  const a = new Set(tokens(legalName));
  const b = tokens(tradeName);
  if (!a.size || !b.length) return true;
  return b.some((token) => a.has(token));
}

type ProfileForm = {
  legalName: string; tradeName: string; tin: string; licenseNumber: string; legalForm: string;
  licenseIssueDate: string; licenseExpiryDate: string; issuingAuthority: string;
  region: string; city: string; subCity: string; address: string; businessPhone: string; businessEmail: string;
  representativeName: string; representativePhone: string; representativeEmail: string; representativePosition: string;
  representativeFaydaStatus: string; authorizationConfirmed: boolean;
};

function profileFormFrom(workspace: DealershipWorkspace): ProfileForm {
  const dealership = workspace.dealership;
  return {
    legalName: dealership.legalName || "", tradeName: dealership.tradeName || "", tin: dealership.tin || "",
    licenseNumber: dealership.licenseNumber || "", legalForm: dealership.legalForm || "",
    licenseIssueDate: dealership.licenseIssueDate || "", licenseExpiryDate: dealership.licenseExpiryDate || "",
    issuingAuthority: dealership.issuingAuthority || "", region: dealership.region || "", city: dealership.city || "",
    subCity: dealership.subCity || "", address: dealership.address || "", businessPhone: dealership.businessPhone || "",
    businessEmail: dealership.businessEmail || "", representativeName: dealership.representativeName || "",
    representativePhone: dealership.representativePhone || "", representativeEmail: dealership.representativeEmail || "",
    representativePosition: dealership.representativePosition || "", representativeFaydaStatus: dealership.representativeFaydaStatus || "Unverified",
    authorizationConfirmed: Boolean(dealership.authorizationConfirmed),
  };
}

const emptyBranch = { id: "", name: "", region: "", city: "", subCity: "", address: "", phone: "", email: "", isPrimary: false, status: "Active" };

export function DealershipDashboard({ initialWorkspace, inventory, inquiries }: { initialWorkspace: DealershipWorkspace; inventory: DealerInventoryItem[]; inquiries: DealerInquiry[] }) {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [activeTab, setActiveTab] = useState("overview");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [profile, setProfile] = useState<ProfileForm>(() => profileFormFrom(initialWorkspace));
  const [uploadType, setUploadType] = useState<DealershipDocumentType>("trade_certificate");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadKey, setUploadKey] = useState(0);
  const [staffForm, setStaffForm] = useState({ fullName: "", phone: "", email: "", role: "Sales Staff" });
  const [branchForm, setBranchForm] = useState(emptyBranch);
  const [consent, setConsent] = useState(false);
  const [nameConfirmed, setNameConfirmed] = useState(false);

  const { dealership, permissions, membershipRole } = workspace;
  const dealershipName = dealership.tradeName || dealership.legalName;
  const pendingInquiries = inquiries.filter((inquiry) => inquiry.status === "New").length;
  const pendingListings = workspace.inventorySummary.pending;
  const missingDocs = workspace.missingDocuments;

  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(""), 6000); return () => window.clearTimeout(timer); }, [notice]);

  const notifications = useMemo(() => {
    const items: { title: string; detail: string }[] = [];
    if (dealership.status === "More Information Required" || dealership.status === "Rejected") items.push({ title: "Action required on verification", detail: dealership.rejectionReason || `Status: ${dealership.status}` });
    if (dealership.status === "Expired") items.push({ title: "Trade license expired", detail: "Renew the license and resubmit for verification." });
    if (missingDocs.length) items.push({ title: "Missing required documents", detail: missingDocs.map(documentLabel).join(", ") });
    if (pendingInquiries) items.push({ title: "New sales enquiries", detail: `${pendingInquiries} enquiry${pendingInquiries === 1 ? "" : "ies"} awaiting response` });
    if (pendingListings) items.push({ title: "Listings awaiting moderation", detail: `${pendingListings} listing${pendingListings === 1 ? "" : "s"}` });
    return items.slice(0, 4);
  }, [dealership.rejectionReason, dealership.status, missingDocs, pendingInquiries, pendingListings]);

  async function refreshWorkspace() {
    const response = await fetch("/api/dealerships");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "The dealership workspace could not be refreshed.");
    setWorkspace(data.workspace);
    return data.workspace as DealershipWorkspace;
  }

  async function run(key: string, task: () => Promise<string | void>) {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const succeeded = await task();
      if (typeof succeeded === "string") setNotice(succeeded);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The action could not be completed.");
    } finally {
      setBusy("");
    }
  }

  async function postJson(url: string, body: Record<string, unknown>) {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "The action could not be saved.");
    return data;
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    await run("profile", async () => {
      await postJson("/api/dealerships", { action: "save", ...profile });
      await refreshWorkspace();
      return "Business profile saved to PostgreSQL.";
    });
  }

  async function uploadDocument(event: FormEvent) {
    event.preventDefault();
    if (!uploadFile) { setError("Choose a PDF, JPG, or PNG document to upload."); return; }
    await run("upload", async () => {
      const formData = new FormData();
      formData.append("type", uploadType);
      formData.append("document", uploadFile);
      const response = await fetch("/api/dealerships/documents", { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The document could not be uploaded.");
      setUploadFile(null);
      setUploadKey((current) => current + 1);
      await refreshWorkspace();
      return `${documentLabel(uploadType)} uploaded privately and queued for review.`;
    });
  }

  async function deleteDocument(id: string, name: string) {
    if (!window.confirm(`Delete the uploaded document “${name}”?`)) return;
    await run(`delete-document-${id}`, async () => {
      await postJson("/api/dealerships/documents", { id });
      await refreshWorkspace();
      return "Document deleted.";
    });
  }

  async function submitVerification(event: FormEvent) {
    event.preventDefault();
    if (!consent) { setError("Consent to business verification is required before submitting."); return; }
    await run("submit", async () => {
      await postJson("/api/dealerships", { action: "submit", consent, nameConsistencyConfirmed: nameConfirmed });
      await refreshWorkspace();
      setConsent(false);
      return dealership.status === "Rejected" || dealership.status === "More Information Required" ? "Registration resubmitted for administrative review." : "Registration submitted for administrative review.";
    });
  }

  async function addStaff(event: FormEvent) {
    event.preventDefault();
    await run("staff-add", async () => {
      await postJson("/api/dealerships/staff", { action: "add", ...staffForm });
      setStaffForm({ fullName: "", phone: "", email: "", role: "Sales Staff" });
      await refreshWorkspace();
      return "Staff member added to the dealership.";
    });
  }

  async function staffAction(staffId: string, action: "activate" | "suspend" | "remove", fullName: string) {
    if (action === "remove" && !window.confirm(`Remove ${fullName} from dealership staff?`)) return;
    await run(`staff-${staffId}`, async () => {
      await postJson("/api/dealerships/staff", { action, staffId });
      await refreshWorkspace();
      return action === "remove" ? `${fullName} removed from staff.` : `${fullName} marked ${action === "activate" ? "Active" : "Suspended"}.`;
    });
  }

  async function saveBranch(event: FormEvent) {
    event.preventDefault();
    await run("branch-save", async () => {
      await postJson("/api/dealerships/locations", { action: "save", ...branchForm, isPrimary: branchForm.isPrimary, status: branchForm.status });
      setBranchForm(emptyBranch);
      await refreshWorkspace();
      return "Branch saved to PostgreSQL.";
    });
  }

  function editBranch(location: DealershipLocationRecord) {
    setBranchForm({ id: location.id, name: location.name, region: location.region || "", city: location.city || "", subCity: location.subCity || "", address: location.address, phone: location.phone || "", email: location.email || "", isPrimary: location.isPrimary, status: location.status || "Active" });
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteBranch(location: DealershipLocationRecord) {
    if (!window.confirm(`Delete the branch “${location.name}”?`)) return;
    await run(`branch-delete-${location.id}`, async () => {
      await postJson("/api/dealerships/locations", { action: "delete", locationId: location.id });
      if (branchForm.id === location.id) setBranchForm(emptyBranch);
      await refreshWorkspace();
      return "Branch deleted.";
    });
  }

  const checklist = [
    { label: "Business identity and representative", done: Boolean(dealership.legalName && dealership.tin && dealership.licenseNumber && dealership.licenseExpiryDate && dealership.legalForm && dealership.address && dealership.representativeName && dealership.representativePhone && dealership.representativeEmail && dealership.representativePosition && dealership.authorizationConfirmed) },
    { label: "Required business documents uploaded", done: missingDocs.length === 0 },
    { label: "Consent recorded and submitted", done: Boolean(dealership.submittedAt) },
    { label: "Administrative approval and badge", done: dealership.status === "Approved" },
  ];
  const nameMismatch = Boolean(dealership.legalName && dealership.tradeName && !namesConsistent(dealership.legalName, dealership.tradeName));
  const canSubmit = permissions.canManageProfile && ["Draft", "More Information Required", "Rejected", "Expired"].includes(dealership.status);
  const managerCanAddRole = membershipRole === "Owner" ? ["Manager", "Sales Staff"] : ["Sales Staff"];

  return (
    <DashboardShell role="Dealership" title={dealershipName} subtitle={`${membershipRole} access · ${dealership.status}`} tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} notifications={notifications}
      actions={<><button type="button" className="button button-outline button-small" onClick={() => run("refresh", async () => { await refreshWorkspace(); return "Workspace refreshed."; })} disabled={busy === "refresh"}><RefreshCw size={15} /> Refresh</button><Link href="/dealer" className="button button-primary button-small">Dealer inventory <ArrowRight size={15} /></Link></>}>
      {notice && <div className="kyb-alert success" role="status"><CheckCircle2 size={18} /><span>{notice}</span><button type="button" className="icon-button" onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={16} /></button></div>}
      {error && <div className="kyb-alert error" role="alert"><AlertCircle size={18} /><span>{error}</span><button type="button" className="icon-button" onClick={() => setError("")} aria-label="Dismiss error"><X size={16} /></button></div>}

      {activeTab === "overview" && <div className="kyb-panel-stack">
        <section className="kyb-status-hero">
          <div>
            <p className="eyebrow">DEALERSHIP VERIFICATION</p>
            <div className="kyb-status-title"><h2>{dealership.legalName}</h2><span className={cn("status-badge", statusClass(dealership.status))}>{dealership.status}</span>{workspace.badge && <span className="kyb-badge"><BadgeCheck size={15} /> {workspace.badge}</span>}</div>
            <p>{dealershipStatusHelp[dealership.status] || "Track your dealership verification and account standing here."}</p>
            {dealership.rejectionReason && <div className="kyb-note warn"><AlertCircle size={16} /><span><strong>{dealership.status === "Rejected" ? "Rejection reason" : dealership.status === "Suspended" ? "Suspension reason" : "Administrator note"}:</strong> {dealership.rejectionReason}</span></div>}
            {workspace.reminder && <div className="kyb-note"><Clock size={16} /><span>{workspace.reminder}</span></div>}
          </div>
          <div className="kyb-hero-actions">{canSubmit ? <button type="button" className="button button-primary" onClick={() => setActiveTab("verification")}><Send size={16} /> {dealership.status === "Draft" ? "Complete and submit" : "Update and resubmit"}</button> : <button type="button" className="button button-outline" onClick={() => setActiveTab("verification")}><ShieldCheck size={16} /> Verification details</button>}<Link href="/dealer" className="button button-ghost">Manage inventory <ExternalLink size={15} /></Link></div>
        </section>

        <div className="kyb-stat-grid">
          <article><span><Car size={19} /></span><strong>{workspace.inventorySummary.total}</strong><p>Total listings</p><small>{workspace.inventorySummary.active} active · {workspace.inventorySummary.pending} pending · {workspace.inventorySummary.sold} sold</small></article>
          <article><span><MessageSquare size={19} /></span><strong>{pendingInquiries}</strong><p>New enquiries</p><small>{inquiries.length} inquiries saved in total</small></article>
          <article><span><Users size={19} /></span><strong>{workspace.staff.length}</strong><p>Staff members</p><small>{membershipRole === "Sales Staff" ? "You see only assigned listings" : "Managers and sales staff"}</small></article>
          <article><span><MapPin size={19} /></span><strong>{workspace.locations.length}</strong><p>Branches</p><small>{workspace.locations.filter((location) => location.verified).length} verified branch badge{workspace.locations.filter((location) => location.verified).length === 1 ? "" : "es"}</small></article>
        </div>

        <div className="kyb-two-column">
          <section className="kyb-card">
            <div className="kyb-card-head"><div><p className="eyebrow">READINESS CHECKLIST</p><h3>Verification progress</h3></div><span className="kyb-count">{checklist.filter((item) => item.done).length}/{checklist.length}</span></div>
            <ul className="kyb-checklist">{checklist.map((item) => <li key={item.label} className={cn(item.done && "done")}>{item.done ? <CheckCircle2 size={18} /> : <span className="kyb-empty-dot" />}<span>{item.label}</span></li>)}</ul>
            {missingDocs.length > 0 && <div className="kyb-note warn"><FileText size={16} /><span>Missing required documents: <strong>{missingDocs.map(documentLabel).join(", ")}</strong></span></div>}
            <div className="kyb-card-actions"><button type="button" className="button button-outline button-small" onClick={() => setActiveTab("documents")}><FileText size={15} /> Documents</button><button type="button" className="button button-outline button-small" onClick={() => setActiveTab("profile")}><Building2 size={15} /> Business profile</button></div>
          </section>

          <section className="kyb-card">
            <div className="kyb-card-head"><div><p className="eyebrow">TRADE LICENSE</p><h3>License & verification standing</h3></div><span className="kyb-card-icon"><ShieldCheck size={20} /></span></div>
            <dl className="kyb-detail-list">
              <div><dt>TIN</dt><dd>{dealership.tin || "Not provided"}</dd></div>
              <div><dt>Trade license number</dt><dd>{dealership.licenseNumber || "Not provided"}</dd></div>
              <div><dt>License expiry</dt><dd>{formatDate(dealership.licenseExpiryDate)}</dd></div>
              <div><dt>Time remaining</dt><dd>{workspace.licenseDaysRemaining === null ? "Not calculated" : workspace.licenseDaysRemaining >= 0 ? `${workspace.licenseDaysRemaining} day${workspace.licenseDaysRemaining === 1 ? "" : "s"}` : `Expired ${Math.abs(workspace.licenseDaysRemaining)} day${Math.abs(workspace.licenseDaysRemaining) === 1 ? "" : "s"} ago`}</dd></div>
              <div><dt>Verification level</dt><dd>{dealership.verificationLevel}</dd></div>
              <div><dt>Identity reviewed</dt><dd>{dealership.identityReviewedAt ? formatDate(dealership.identityReviewedAt) : "Not yet reviewed"}</dd></div>
            </dl>
            {workspace.reminder && <p className="kyb-small-note"><Clock size={14} /> {workspace.reminder}</p>}
            <div className="kyb-card-actions"><Link href="/dealer" className="button button-primary button-small">Open dealer workspace <ArrowRight size={15} /></Link><Link href="/sell" className="button button-ghost button-small">Add a vehicle</Link></div>
          </section>
        </div>
      </div>}

      {activeTab === "inventory" && <div className="kyb-panel-stack">
        <div className="kyb-section-head"><div><p className="eyebrow">INVENTORY & SALES ENQUIRIES</p><h2>Listings and buyer demand</h2><p>{membershipRole === "Sales Staff" ? "You can work with listings assigned to you and their enquiries." : "Review live inventory performance and respond to enquiries in the dealer workspace."}</p></div><div className="kyb-head-actions"><Link href="/dealer" className="button button-primary button-small">Open inventory manager <ArrowRight size={15} /></Link><Link href="/sell" className="button button-outline button-small"><Plus size={15} /> Add vehicle</Link></div></div>
        <div className="kyb-stat-grid">
          <article><span><Car size={19} /></span><strong>{workspace.inventorySummary.total}</strong><p>Listings</p><small>{workspace.inventorySummary.active} active · {workspace.inventorySummary.pending} pending moderation</small></article>
          <article><span><CheckCircle2 size={19} /></span><strong>{workspace.inventorySummary.sold}</strong><p>Sold vehicles</p><small>Saved lifecycle outcomes</small></article>
          <article><span><MessageSquare size={19} /></span><strong>{pendingInquiries}</strong><p>New enquiries</p><small>{inquiries.length} total enquiries</small></article>
        </div>
        <div className="kyb-two-column">
          <section className="kyb-card">
            <div className="kyb-card-head"><div><p className="eyebrow">VEHICLE LISTINGS</p><h3>{inventory.length} listing{inventory.length === 1 ? "" : "s"}</h3></div><Link href="/dealer" className="kyb-text-link">Manage <ArrowRight size={14} /></Link></div>
            {inventory.length === 0 ? <div className="kyb-empty"><Car size={28} /><h3>No listings yet</h3><p>Add your first vehicle from the sell page. Submissions require an approved dealer account.</p><Link href="/sell" className="button button-primary button-small"><Plus size={15} /> Add vehicle</Link></div> : <div className="kyb-vehicle-list">{inventory.map((item) => <article key={item.vehicle.id} className="kyb-vehicle-row">
              <div className="kyb-vehicle-thumb">{item.vehicle.images[0] ? <Image src={item.vehicle.images[0]} alt={`${item.vehicle.brand} ${item.vehicle.model}`} fill unoptimized={item.vehicle.images[0].startsWith("/api/")} sizes="84px" /> : <Car size={24} />}</div>
              <div className="kyb-vehicle-info"><strong>{item.vehicle.brand} {item.vehicle.model}</strong><small>{item.vehicle.year} · {formatPrice(item.vehicle.price, item.vehicle.priceOnRequest)} · {item.vehicle.location}</small><div className="kyb-inline-meta"><span className={cn("status-badge", statusClass(item.status))}>{item.status}</span><span className={cn("status-badge", statusClass(item.moderationStatus))}>{item.moderationStatus}</span><span>{item.views} views · {item.inquiries} enquiries</span></div>{item.moderationReason && <p className="field-error">{item.moderationReason}</p>}</div>
              <div className="kyb-row-actions"><Link href={`/cars/${item.vehicle.id}`} className="button button-outline button-small">View <ExternalLink size={13} /></Link></div>
            </article>)}</div>}
          </section>
          <section className="kyb-card">
            <div className="kyb-card-head"><div><p className="eyebrow">SALES ENQUIRIES</p><h3>{inquiries.length} enquiry{inquiries.length === 1 ? "" : "ies"}</h3></div><Link href="/dealer" className="kyb-text-link">Respond <ArrowRight size={14} /></Link></div>
            {inquiries.length === 0 ? <div className="kyb-empty"><MessageSquare size={28} /><h3>No enquiries yet</h3><p>Buyer messages about your inventory appear here and in the dealer workspace.</p></div> : <div className="kyb-inquiry-list">{inquiries.slice(0, 8).map((inquiry) => <article key={inquiry.id}><div className="kyb-inquiry-top"><strong>{inquiry.buyer}</strong><span className={cn("status-badge", statusClass(inquiry.status))}>{inquiry.status}</span></div><p className="kyb-inquiry-vehicle">{inquiry.vehicle} · {inquiry.time}</p><p>{inquiry.message}</p>{inquiry.response && <p className="kyb-inquiry-response"><strong>Response:</strong> {inquiry.response}</p>}<div className="kyb-inquiry-contact"><Phone size={13} /> {inquiry.contact}</div></article>)}</div>}
            {inquiries.length > 8 && <p className="kyb-small-note">Showing the latest 8 of {inquiries.length} enquiries. Open the dealer workspace for the full inbox.</p>}
          </section>
        </div>
      </div>}

      {activeTab === "profile" && <div className="kyb-panel-stack">
        <div className="kyb-section-head"><div><p className="eyebrow">BUSINESS PROFILE</p><h2>Registered dealership information</h2><p>Keep the registered business name, TIN, trade license, and authorized representative accurate. Changes to key details may require fresh administrative review.</p></div>{workspace.badge && <span className="kyb-badge"><BadgeCheck size={15} /> {workspace.badge}</span>}</div>
        {!permissions.canManageProfile ? <div className="kyb-note"><AlertCircle size={16} /><span>Only the dealership owner can edit business registration information. You can review the saved details below.</span></div> : null}
        <form className="kyb-card kyb-form-card" onSubmit={saveProfile}>
          <div className="kyb-card-head"><div><p className="eyebrow">REGISTERED BUSINESS</p><h3>Business identity and trade license</h3></div><span className="kyb-card-icon"><Building2 size={20} /></span></div>
          <fieldset disabled={!permissions.canManageProfile || busy === "profile"} className="kyb-fieldset">
            <div className="form-grid kyb-form-grid">
              <label className="field"><span>Registered business name *</span><input className="input" value={profile.legalName} onChange={(event) => setProfile({ ...profile, legalName: event.target.value })} maxLength={160} required /></label>
              <label className="field"><span>Commercial / trade name</span><input className="input" value={profile.tradeName} onChange={(event) => setProfile({ ...profile, tradeName: event.target.value })} maxLength={160} /></label>
              <label className="field"><span>TIN number</span><input className="input" value={profile.tin} onChange={(event) => setProfile({ ...profile, tin: event.target.value })} inputMode="numeric" maxLength={20} /></label>
              <label className="field"><span>Trade license number</span><input className="input" value={profile.licenseNumber} onChange={(event) => setProfile({ ...profile, licenseNumber: event.target.value })} maxLength={40} /></label>
              <label className="field"><span>Business legal form</span><select className="select" value={profile.legalForm} onChange={(event) => setProfile({ ...profile, legalForm: event.target.value })}><option value="">Select legal form</option>{legalForms.map((formName) => <option key={formName}>{formName}</option>)}</select></label>
              <label className="field"><span>Issuing authority</span><input className="input" value={profile.issuingAuthority} onChange={(event) => setProfile({ ...profile, issuingAuthority: event.target.value })} maxLength={160} /></label>
              <label className="field"><span>License issue date</span><input className="input" type="date" value={profile.licenseIssueDate} onChange={(event) => setProfile({ ...profile, licenseIssueDate: event.target.value })} /></label>
              <label className="field"><span>License expiry date</span><input className="input" type="date" value={profile.licenseExpiryDate} onChange={(event) => setProfile({ ...profile, licenseExpiryDate: event.target.value })} /></label>
              <label className="field"><span>Region</span><input className="input" value={profile.region} onChange={(event) => setProfile({ ...profile, region: event.target.value })} maxLength={100} /></label>
              <label className="field"><span>City</span><input className="input" value={profile.city} onChange={(event) => setProfile({ ...profile, city: event.target.value })} maxLength={100} /></label>
              <label className="field"><span>Sub-city / woreda</span><input className="input" value={profile.subCity} onChange={(event) => setProfile({ ...profile, subCity: event.target.value })} maxLength={120} /></label>
              <label className="field"><span>Business phone</span><input className="input" value={profile.businessPhone} onChange={(event) => setProfile({ ...profile, businessPhone: event.target.value })} maxLength={30} /></label>
              <label className="field"><span>Business email</span><input className="input" type="email" value={profile.businessEmail} onChange={(event) => setProfile({ ...profile, businessEmail: event.target.value })} maxLength={254} /></label>
              <label className="field kyb-field-wide"><span>Physical business address</span><textarea className="textarea" rows={2} value={profile.address} onChange={(event) => setProfile({ ...profile, address: event.target.value })} maxLength={300} /></label>
            </div>
            <div className="kyb-divider" />
            <div className="kyb-card-head"><div><p className="eyebrow">AUTHORIZED REPRESENTATIVE</p><h3>Representative identity details</h3></div><span className="kyb-card-icon"><ShieldCheck size={20} /></span></div>
            <div className="form-grid kyb-form-grid">
              <label className="field"><span>Representative full name</span><input className="input" value={profile.representativeName} onChange={(event) => setProfile({ ...profile, representativeName: event.target.value })} maxLength={120} /></label>
              <label className="field"><span>Position in the company</span><input className="input" value={profile.representativePosition} onChange={(event) => setProfile({ ...profile, representativePosition: event.target.value })} maxLength={120} /></label>
              <label className="field"><span>Representative mobile</span><input className="input" value={profile.representativePhone} onChange={(event) => setProfile({ ...profile, representativePhone: event.target.value })} maxLength={30} /></label>
              <label className="field"><span>Representative email</span><input className="input" type="email" value={profile.representativeEmail} onChange={(event) => setProfile({ ...profile, representativeEmail: event.target.value })} maxLength={254} /></label>
              <label className="field"><span>Fayda identity status</span><select className="select" value={profile.representativeFaydaStatus} onChange={(event) => setProfile({ ...profile, representativeFaydaStatus: event.target.value })}>{(profile.representativeFaydaStatus === "Verified" ? ["Verified"] : ["Unverified", "Pending"]).map((status) => <option key={status}>{status}</option>)}</select><small>Official identity verification is completed by marketplace administrators during KYB review.</small></label>
              <label className="checkbox-label kyb-field-wide"><input type="checkbox" checked={profile.authorizationConfirmed} onChange={(event) => setProfile({ ...profile, authorizationConfirmed: event.target.checked })} /><span>This person is authorized to represent the dealership. Authorization evidence is required when the representative is not the account owner.</span></label>
            </div>
          </fieldset>
          {permissions.canManageProfile && <div className="kyb-form-actions"><button type="submit" className="button button-primary" disabled={busy === "profile"}><Save size={16} /> {busy === "profile" ? "Saving…" : "Save business profile"}</button></div>}
        </form>
      </div>}

      {activeTab === "documents" && <div className="kyb-panel-stack">
        <div className="kyb-section-head"><div><p className="eyebrow">PRIVATE VERIFICATION DOCUMENTS</p><h2>Business documents</h2><p>PDF, JPG, or PNG up to 4 MB. Documents are stored privately and served only through expiring authorized links.</p></div><span className={cn("kyb-badge", missingDocs.length === 0 && "ok")}>{missingDocs.length === 0 ? <><CheckCircle2 size={15} /> Required documents complete</> : <><AlertCircle size={15} /> {missingDocs.length} required missing</>}</span></div>
        {missingDocs.length > 0 && <div className="kyb-note warn"><AlertCircle size={16} /><span>Missing required documents: <strong>{missingDocs.map(documentLabel).join(", ")}</strong></span></div>}
        {permissions.canUploadDocuments && <form className="kyb-card kyb-upload-card" onSubmit={uploadDocument}>
          <div><p className="eyebrow">UPLOAD DOCUMENT</p><h3>Add a business document</h3><p>Use clear scans or photos. JPEG and PNG must match their file signature; PDFs must be valid PDF files.</p></div>
          <div className="kyb-upload-fields">
            <label className="field"><span>Document type</span><select className="select" value={uploadType} onChange={(event) => setUploadType(event.target.value as DealershipDocumentType)}>{dealershipDocumentTypes.map((doc) => <option key={doc.type} value={doc.type}>{doc.label}{doc.required ? " (required)" : ""}</option>)}</select></label>
            <label className="field"><span>File (PDF, JPG, PNG · max 4 MB)</span><input key={uploadKey} className="input" type="file" accept="application/pdf,image/jpeg,image/png" onChange={(event) => setUploadFile(event.target.files?.[0] || null)} /></label>
            <button type="submit" className="button button-primary" disabled={busy === "upload"}><Upload size={16} /> {busy === "upload" ? "Uploading…" : "Upload privately"}</button>
          </div>
          <p className="kyb-small-note"><ShieldCheck size={14} /> Uploaded documents are not public and are excluded from listing pages and marketplace search.</p>
        </form>}
        <section className="kyb-card">
          <div className="kyb-card-head"><div><p className="eyebrow">UPLOADED FILES</p><h3>{workspace.documents.length} document{workspace.documents.length === 1 ? "" : "s"}</h3></div><span className="kyb-card-icon"><FileText size={20} /></span></div>
          {workspace.documents.length === 0 ? <div className="kyb-empty"><FileText size={28} /><h3>No documents uploaded</h3><p>Upload the trade certificate, current trade license, and TIN certificate to complete verification.</p></div> : <div className="kyb-document-list">{workspace.documents.map((document) => <article key={document.id} className="kyb-document-row">
            <span className="kyb-document-icon"><FileText size={21} /></span>
            <div className="kyb-document-info"><strong>{document.label}</strong><small>{document.name} · {(document.sizeBytes / 1024).toFixed(0)} KB · uploaded {formatDate(document.createdAt)}</small>{document.reviewNote && <p className="field-error">Review note: {document.reviewNote}</p>}</div>
            <span className={cn("status-badge", statusClass(document.status))}>{document.status}</span>
            <div className="kyb-row-actions">
              {permissions.canViewDocuments && <a className="button button-outline button-small" href={document.signedUrl} target="_blank" rel="noopener noreferrer">Open <ExternalLink size={13} /></a>}
              {permissions.canUploadDocuments && <button type="button" className="button button-ghost button-small danger-text" onClick={() => deleteDocument(document.id, document.name)} disabled={busy === `delete-document-${document.id}`}><Trash2 size={14} /> Delete</button>}
            </div>
          </article>)}</div>}
        </section>
      </div>}

      {activeTab === "staff" && <div className="kyb-panel-stack">
        <div className="kyb-section-head"><div><p className="eyebrow">DEALERSHIP TEAM</p><h2>Staff and permissions</h2><p>Owners manage the business profile, documents, staff, branches, inventory, and enquiries. Managers manage listings, enquiries, branches, and sales staff. Sales staff only access assigned listings and their enquiries.</p></div><span className="kyb-badge"><Users size={15} /> Your role: {membershipRole}</span></div>
        {permissions.canManageStaff && <form className="kyb-card kyb-upload-card" onSubmit={addStaff}>
          <div><p className="eyebrow">ADD STAFF MEMBER</p><h3>Invite a manager or sales staff member</h3><p>Staff use their own existing account or sign in with the invited phone number. No duplicate user account is created.</p></div>
          <div className="form-grid kyb-form-grid kyb-staff-form">
            <label className="field"><span>Full name *</span><input className="input" value={staffForm.fullName} onChange={(event) => setStaffForm({ ...staffForm, fullName: event.target.value })} maxLength={120} required /></label>
            <label className="field"><span>Ethiopian mobile number *</span><input className="input" value={staffForm.phone} onChange={(event) => setStaffForm({ ...staffForm, phone: event.target.value })} maxLength={30} placeholder="0911 123 456" required /></label>
            <label className="field"><span>Email</span><input className="input" type="email" value={staffForm.email} onChange={(event) => setStaffForm({ ...staffForm, email: event.target.value })} maxLength={254} /></label>
            <label className="field"><span>Role</span><select className="select" value={staffForm.role} onChange={(event) => setStaffForm({ ...staffForm, role: event.target.value, email: staffForm.email })}>{managerCanAddRole.map((role) => <option key={role}>{role}</option>)}</select></label>
            <div className="field kyb-field-wide"><button type="submit" className="button button-primary" disabled={busy === "staff-add"}><UserPlus size={16} /> {busy === "staff-add" ? "Adding…" : "Add staff member"}</button></div>
          </div>
        </form>}
        <section className="kyb-card">
          <div className="kyb-card-head"><div><p className="eyebrow">TEAM DIRECTORY</p><h3>{workspace.staff.length} staff member{workspace.staff.length === 1 ? "" : "s"}</h3></div><span className="kyb-card-icon"><Users size={20} /></span></div>
          <div className="kyb-owner-row"><span className="kyb-avatar">{(dealership.legalName || "D").slice(0, 2).toUpperCase()}</span><div><strong>Dealership owner</strong><small>{membershipRole === "Owner" ? "You have full owner access" : "Full owner access · protected"}</small></div><span className="status-badge approved">Owner</span></div>
          {workspace.staff.length === 0 ? <div className="kyb-empty"><Users size={28} /><h3>No staff added</h3><p>Add a manager or sales staff member to help manage listings and enquiries.</p></div> : <div className="kyb-staff-list">{workspace.staff.map((staff) => {
            const canModify = permissions.canManageStaff && (membershipRole === "Owner" || staff.role === "Sales Staff");
            return <article key={staff.id} className="kyb-staff-row">
              <span className="kyb-avatar">{(staff.fullName || "S").split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span>
              <div className="kyb-staff-info"><strong>{staff.fullName}</strong><small>{staff.role} · {staff.phone}{staff.email ? ` · ${staff.email}` : ""}{staff.userId ? " · linked account" : " · invited user"}</small></div>
              <span className={cn("status-badge", statusClass(staff.status))}>{staff.status}</span>
              {canModify ? <div className="kyb-row-actions">
                {staff.status !== "Active" && <button type="button" className="button button-outline button-small" onClick={() => staffAction(staff.id, "activate", staff.fullName)} disabled={busy === `staff-${staff.id}`}>Activate</button>}
                {staff.status === "Active" && <button type="button" className="button button-ghost button-small" onClick={() => staffAction(staff.id, "suspend", staff.fullName)} disabled={busy === `staff-${staff.id}`}>Suspend</button>}
                <button type="button" className="button button-ghost button-small danger-text" onClick={() => staffAction(staff.id, "remove", staff.fullName)} disabled={busy === `staff-${staff.id}`}><Trash2 size={14} /> Remove</button>
              </div> : !permissions.canManageStaff ? null : <span className="kyb-small-note">Owner managed</span>}
            </article>;
          })}</div>}
        </section>
      </div>}

      {activeTab === "branches" && <div className="kyb-panel-stack">
        <div className="kyb-section-head"><div><p className="eyebrow">BRANCHES & SHOWROOMS</p><h2>Dealership locations</h2><p>Add each showroom or branch with its own contact details. A branch receives the Verified Dealer Branch badge only after administrative verification.</p></div><span className="kyb-badge"><MapPin size={15} /> {workspace.locations.length} location{workspace.locations.length === 1 ? "" : "s"}</span></div>
        {permissions.canManageBranches && <form className="kyb-card kyb-form-card" onSubmit={saveBranch}>
          <div className="kyb-card-head"><div><p className="eyebrow">{branchForm.id ? "EDIT BRANCH" : "ADD BRANCH"}</p><h3>{branchForm.id ? `Update ${branchForm.name || "branch"}` : "New branch or showroom"}</h3></div>{branchForm.id && <button type="button" className="button button-ghost button-small" onClick={() => setBranchForm(emptyBranch)}><X size={14} /> Cancel edit</button>}</div>
          <div className="form-grid kyb-form-grid">
            <label className="field"><span>Branch name *</span><input className="input" value={branchForm.name} onChange={(event) => setBranchForm({ ...branchForm, name: event.target.value })} maxLength={120} required placeholder="e.g. Bole Showroom" /></label>
            <label className="field"><span>Region</span><input className="input" value={branchForm.region} onChange={(event) => setBranchForm({ ...branchForm, region: event.target.value })} maxLength={100} /></label>
            <label className="field"><span>City</span><input className="input" value={branchForm.city} onChange={(event) => setBranchForm({ ...branchForm, city: event.target.value })} maxLength={100} /></label>
            <label className="field"><span>Sub-city / woreda</span><input className="input" value={branchForm.subCity} onChange={(event) => setBranchForm({ ...branchForm, subCity: event.target.value })} maxLength={120} /></label>
            <label className="field kyb-field-wide"><span>Physical address *</span><textarea className="textarea" rows={2} value={branchForm.address} onChange={(event) => setBranchForm({ ...branchForm, address: event.target.value })} maxLength={300} required /></label>
            <label className="field"><span>Branch phone</span><input className="input" value={branchForm.phone} onChange={(event) => setBranchForm({ ...branchForm, phone: event.target.value })} maxLength={30} /></label>
            <label className="field"><span>Branch email</span><input className="input" type="email" value={branchForm.email} onChange={(event) => setBranchForm({ ...branchForm, email: event.target.value })} maxLength={254} /></label>
            <label className="field"><span>Status</span><select className="select" value={branchForm.status} onChange={(event) => setBranchForm({ ...branchForm, status: event.target.value })}><option>Active</option><option>Inactive</option></select></label>
            <label className="checkbox-label kyb-field-wide"><input type="checkbox" checked={branchForm.isPrimary} onChange={(event) => setBranchForm({ ...branchForm, isPrimary: event.target.checked })} /><span>Set as primary dealership location</span></label>
          </div>
          <div className="kyb-form-actions"><button type="submit" className="button button-primary" disabled={busy === "branch-save"}>{branchForm.id ? <Save size={16} /> : <Plus size={16} />} {busy === "branch-save" ? "Saving…" : branchForm.id ? "Update branch" : "Add branch"}</button></div>
        </form>}
        <section className="kyb-card">
          <div className="kyb-card-head"><div><p className="eyebrow">BRANCH DIRECTORY</p><h3>{workspace.locations.length} branch{workspace.locations.length === 1 ? "" : "es"}</h3></div><span className="kyb-card-icon"><MapPin size={20} /></span></div>
          {workspace.locations.length === 0 ? <div className="kyb-empty"><MapPin size={28} /><h3>No branches added</h3><p>Add your main showroom and any additional branches.</p></div> : <div className="kyb-location-list">{workspace.locations.map((location) => <article key={location.id} className="kyb-location-row">
            <span className="kyb-location-icon"><MapPin size={20} /></span>
            <div className="kyb-location-info">
              <div className="kyb-inline-meta"><strong>{location.name}</strong>{location.isPrimary && <span className="status-badge submitted">Primary</span>}{location.verified && <span className="kyb-badge small"><BadgeCheck size={13} /> {location.badge || "Verified Dealer Branch"}</span>}<span className={cn("status-badge", statusClass(location.status || "Active"))}>{location.status || "Active"}</span></div>
              <small>{[location.subCity, location.city, location.region].filter(Boolean).join(", ")} · {location.address}</small>
              <small>{[location.phone, location.email].filter(Boolean).join(" · ") || "No branch contact details"}</small>
            </div>
            {permissions.canManageBranches && <div className="kyb-row-actions"><button type="button" className="button button-outline button-small" onClick={() => editBranch(location)}>Edit</button><button type="button" className="button button-ghost button-small danger-text" onClick={() => deleteBranch(location)} disabled={busy === `branch-delete-${location.id}`}><Trash2 size={14} /> Delete</button></div>}
          </article>)}</div>}
        </section>
      </div>}

      {activeTab === "verification" && <div className="kyb-panel-stack">
        <div className="kyb-section-head"><div><p className="eyebrow">VERIFICATION STATUS & HISTORY</p><h2>Administrative review</h2><p>Verification is a manual, evidence-based review. Format checks on TIN and license numbers do not confirm official government registration.</p></div><span className={cn("status-badge", statusClass(dealership.status))}>{dealership.status}</span></div>
        <div className="kyb-two-column">
          <section className="kyb-card">
            <div className="kyb-card-head"><div><p className="eyebrow">CURRENT STANDING</p><h3>{dealership.status}</h3></div><span className="kyb-card-icon"><ShieldCheck size={20} /></span></div>
            <p className="kyb-lead">{dealershipStatusHelp[dealership.status]}</p>
            <dl className="kyb-detail-list">
              <div><dt>Verification level</dt><dd>{dealership.verificationLevel}</dd></div>
              <div><dt>Submitted</dt><dd>{formatDateTime(dealership.submittedAt)}</dd></div>
              <div><dt>Last reviewed</dt><dd>{formatDateTime(dealership.reviewedAt)}</dd></div>
              <div><dt>Identity review</dt><dd>{dealership.identityReviewedAt ? formatDateTime(dealership.identityReviewedAt) : "Not yet reviewed"}</dd></div>
              <div><dt>Representative Fayda status</dt><dd>{dealership.representativeFaydaStatus}</dd></div>
              <div><dt>License expiry</dt><dd>{formatDate(dealership.licenseExpiryDate)}</dd></div>
            </dl>
            {dealership.rejectionReason && <div className="kyb-note warn"><AlertCircle size={16} /><span><strong>Administrator message:</strong> {dealership.rejectionReason}</span></div>}
            {canSubmit && <form className="kyb-submit-box" onSubmit={submitVerification}>
              <h3>{dealership.status === "Draft" ? "Submit registration for review" : "Resubmit for review"}</h3>
              {missingDocs.length > 0 && <div className="kyb-note warn"><FileText size={16} /><span>Upload missing required documents before submitting: <strong>{missingDocs.map(documentLabel).join(", ")}</strong>. <button type="button" className="kyb-text-link" onClick={() => setActiveTab("documents")}>Open documents</button></span></div>}
              {nameMismatch && <label className="checkbox-label"><input type="checkbox" checked={nameConfirmed} onChange={(event) => setNameConfirmed(event.target.checked)} /><span>I confirm the trade name “{dealership.tradeName}” is consistently associated with the registered business name “{dealership.legalName}”.</span></label>}
              <label className="checkbox-label"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>I consent to CarMart Ethiopia verifying this dealership&apos;s business identity, documents, and authorized representative. I understand false information may result in rejection or suspension.</span></label>
              <button type="submit" className="button button-primary" disabled={busy === "submit" || missingDocs.length > 0}><Send size={16} /> {busy === "submit" ? "Submitting…" : dealership.status === "Draft" ? "Submit for verification" : "Resubmit for verification"}</button>
            </form>}
          </section>
          <section className="kyb-card">
            <div className="kyb-card-head"><div><p className="eyebrow">DECISION TIMELINE</p><h3>Verification history</h3></div><span className="kyb-card-icon"><History size={20} /></span></div>
            {workspace.verifications.length === 0 ? <div className="kyb-empty"><History size={28} /><h3>No verification events yet</h3><p>Submission and review events will appear here.</p></div> : <ol className="kyb-timeline">{workspace.verifications.map((entry) => <li key={entry.id}><span className="kyb-timeline-dot" /><div><div className="kyb-inline-meta"><strong>{entry.action.replace(/[_.]/g, " ")}</strong><span className={cn("status-badge", statusClass(entry.statusTo))}>{entry.statusTo}</span></div><small>{formatDateTime(entry.createdAt)}{entry.statusFrom ? ` · from ${entry.statusFrom}` : ""}</small>{entry.reason && <p className="kyb-small-note">{entry.reason}</p>}</div></li>)}</ol>}
            {workspace.licenseHistory.length > 0 && <>
              <div className="kyb-divider" />
              <h3 className="kyb-subheading">License history</h3>
              <div className="kyb-license-list">{workspace.licenseHistory.map((entry) => <div key={entry.id}><strong>{entry.licenseNumber || "—"}</strong><small>Expires {formatDate(entry.expiryDate)} · recorded {formatDate(entry.createdAt)}</small></div>)}</div>
            </>}
          </section>
        </div>
      </div>}

      {activeTab === "activity" && <div className="kyb-panel-stack">
        <div className="kyb-section-head"><div><p className="eyebrow">AUDIT HISTORY</p><h2>Dealership activity</h2><p>A persistent record of profile changes, documents, staff, branches, and administrative verification decisions.</p></div><span className="kyb-badge"><History size={15} /> {workspace.auditLogs.length} event{workspace.auditLogs.length === 1 ? "" : "s"}</span></div>
        <section className="kyb-card">
          {workspace.auditLogs.length === 0 ? <div className="kyb-empty"><History size={28} /><h3>No activity recorded</h3><p>Changes made to this dealership will be listed here.</p></div> : <div className="kyb-audit-list">{workspace.auditLogs.map((entry) => <article key={entry.id}><span className="kyb-audit-dot" /><div><strong>{entry.action.replace(/[_.]/g, " ")}</strong><p>{entry.detail || "Recorded dealership activity"}</p><small>{formatDateTime(entry.createdAt)}</small></div></article>)}</div>}
        </section>
      </div>}
    </DashboardShell>
  );
}
