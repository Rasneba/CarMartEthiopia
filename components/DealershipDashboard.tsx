"use client";

import Link from "next/link";
import { FormEvent, useCallback, useState } from "react";
import { Building2, FileText, History, LayoutDashboard, MapPin, Users } from "lucide-react";
import { dealershipDocumentTypes, dealershipStatusHelp, documentLabel, type DealershipDocumentType } from "@/lib/dealershipMeta";
import type { DealershipDocumentRecord, DealershipLocationRecord, DealershipStaffRecord, DealershipWorkspace } from "@/lib/dealerships";
import { formatDate } from "@/lib/vehicles";
import { DashboardShell, type DashboardMessage, type DashboardTab } from "./DashboardShell";
import { BusinessFields, RepresentativeFields, SubmitConsent, dealershipForm } from "./DealershipFields";
import { DealershipBadge } from "./DealershipBadge";
import { EmptyState } from "./EmptyState";
import { SpecificationList } from "./SpecificationList";
import { StatusBadge } from "./StatusBadge";

export const eventLabel = (action: string) => { const text = action.replace(/^dealership\./, "").replace(/[_.]/g, " "); return text.charAt(0).toUpperCase() + text.slice(1); };
export const fileSize = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("en-US")} KB`;
const emptyBranch = { id: "", name: "", region: "", city: "", subCity: "", address: "", phone: "", email: "", isPrimary: false, status: "Active" };
const emptyStaff = { fullName: "", phone: "", email: "", role: "Sales Staff" };
type Confirming = { kind: "document" | "staff" | "branch"; id: string } | null;

export function DealershipDashboard({ initialWorkspace, newInquiries }: { initialWorkspace: DealershipWorkspace; newInquiries: number }) {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [activeTab, setActiveTab] = useState("overview");
  const [message, setMessage] = useState<DashboardMessage>(null);
  const [busy, setBusy] = useState("");
  const [form, setForm] = useState(() => dealershipForm(initialWorkspace.dealership));
  const [uploadType, setUploadType] = useState<DealershipDocumentType>("trade_certificate");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadKey, setUploadKey] = useState(0);
  const [staffForm, setStaffForm] = useState(emptyStaff);
  const [branchForm, setBranchForm] = useState(emptyBranch);
  const [consent, setConsent] = useState(false);
  const [nameConfirmed, setNameConfirmed] = useState(false);
  const [confirming, setConfirming] = useState<Confirming>(null);
  const dismiss = useCallback(() => setMessage(null), []);

  const { dealership, permissions, membershipRole, missingDocuments: missing, inventorySummary: stock, badge } = workspace;
  const canSubmit = permissions.canManageProfile && ["Draft", "More Information Required", "Rejected", "Expired"].includes(dealership.status);
  const detailsDone = Boolean(dealership.legalName && dealership.tradeName && dealership.tin && dealership.licenseNumber && dealership.licenseExpiryDate && dealership.legalForm && dealership.address && dealership.representativeName && dealership.representativePhone && dealership.representativeEmail && dealership.representativePosition && dealership.authorizationConfirmed);
  const licenseLeft = workspace.licenseDaysRemaining;
  const tabs: DashboardTab[] = [
    { id: "overview", label: "Status", icon: LayoutDashboard }, { id: "profile", label: "Business details", icon: Building2 }, { id: "documents", label: "Documents", icon: FileText, count: missing.length },
    { id: "staff", label: "Staff", icon: Users }, { id: "branches", label: "Branches", icon: MapPin }, { id: "activity", label: "History", icon: History },
  ];

  /** Every change saves first, then reloads the workspace so the screen shows what the server stored. */
  async function run(key: string, url: string, init: RequestInit, success: string, after?: () => void) {
    if (busy) return;
    setBusy(key);
    setMessage(null);
    try {
      const response = await fetch(url, init);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "That change could not be saved.");
      after?.();
      setConfirming(null);
      setMessage({ text: success, tone: "success" });
      const fresh = await fetch("/api/dealerships").then((result) => result.json());
      if (fresh.workspace) setWorkspace(fresh.workspace);
    } catch (error) { setMessage({ text: error instanceof Error && !(error instanceof TypeError) ? error.message : "CarMart could not be reached. Check your connection and try again.", tone: "error" }); }
    finally { setBusy(""); }
  }
  const json = (body: Record<string, unknown>, method = "POST"): RequestInit => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  function uploadDocument(event: FormEvent) {
    event.preventDefault();
    if (!uploadFile) return;
    if (uploadFile.size > 4_000_000) { setMessage({ text: "This file is larger than 4 MB.", tone: "error" }); return; }
    const body = new FormData();
    body.append("type", uploadType);
    body.append("document", uploadFile);
    run("upload", "/api/dealerships/documents", { method: "POST", body }, `${documentLabel(uploadType)} uploaded.`, () => { setUploadFile(null); setUploadKey((current) => current + 1); });
  }
  const submitVerification = (event: FormEvent) => { event.preventDefault(); run("submit", "/api/dealerships", json({ action: "submit", consent, nameConsistencyConfirmed: nameConfirmed }), "Sent to CarMart for review.", () => setConsent(false)); };
  const saveDetails = (event: FormEvent) => { event.preventDefault(); run("profile", "/api/dealerships", json({ action: "save", ...form }), "Business details saved."); };
  const addStaff = (event: FormEvent) => { event.preventDefault(); run("staff", "/api/dealerships/staff", json({ action: "add", ...staffForm }), `${staffForm.fullName} added.`, () => setStaffForm(emptyStaff)); };
  const saveBranch = (event: FormEvent) => { event.preventDefault(); run("branch", "/api/dealerships/locations", json({ action: "save", ...branchForm }), "Branch saved.", () => setBranchForm(emptyBranch)); };
  const staffAction = (staff: DealershipStaffRecord, action: string) => run(staff.id, "/api/dealerships/staff", json({ action, staffId: staff.id }), action === "remove" ? `${staff.fullName} removed.` : `${staff.fullName} ${action === "activate" ? "can sign in to this dealership again" : "suspended"}.`);
  const editBranch = (location: DealershipLocationRecord) => { setBranchForm({ id: location.id, name: location.name, region: location.region || "", city: location.city || "", subCity: location.subCity || "", address: location.address, phone: location.phone || "", email: location.email || "", isPrimary: location.isPrimary, status: location.status || "Active" }); document.getElementById("branch-form")?.scrollIntoView(); };
  const branchBind = (key: "name" | "region" | "city" | "subCity" | "address" | "phone" | "email") => ({ className: "input", value: branchForm[key], onChange: (event: React.ChangeEvent<HTMLInputElement>) => setBranchForm({ ...branchForm, [key]: event.target.value }) });
  const staffBind = (key: "fullName" | "phone" | "email") => ({ className: "input", value: staffForm[key], onChange: (event: React.ChangeEvent<HTMLInputElement>) => setStaffForm({ ...staffForm, [key]: event.target.value }) });

  /** Deleting asks once in place instead of opening a browser dialog. */
  function removeButton(kind: NonNullable<Confirming>["kind"], id: string, name: string, remove: () => void, verb = "Delete") {
    if (confirming?.kind === kind && confirming.id === id) return <><button type="button" className="button button-reject button-small" disabled={busy !== ""} onClick={remove}>Yes, {verb.toLowerCase()}</button><button type="button" className="button button-outline button-small" onClick={() => setConfirming(null)}>Keep</button></>;
    return <button type="button" className="text-button" aria-label={`${verb} ${name}`} onClick={() => setConfirming({ kind, id })}>{verb}</button>;
  }

  const documentRow = (document: DealershipDocumentRecord) => <article key={document.id}>
    <div className="row-main"><div className="row-title"><h3>{document.label}</h3><StatusBadge status={document.status === "Accepted" ? "Approved" : document.status} /></div><p>{document.name}, {fileSize(document.sizeBytes)}, uploaded {formatDate(document.createdAt)}</p>{document.reviewNote && <p className={document.status === "Rejected" ? "field-error" : undefined}>CarMart: {document.reviewNote}</p>}</div>
    <div className="row-actions">{permissions.canViewDocuments && <a className="button button-outline button-small" href={document.signedUrl} target="_blank" rel="noopener noreferrer">Open<span className="sr-only"> {document.label}</span></a>}{permissions.canUploadDocuments && removeButton("document", document.id, document.label, () => run(document.id, "/api/dealerships/documents", json({ id: document.id }, "DELETE"), "Document deleted."))}</div>
  </article>;

  return (
    <DashboardShell label="Dealership" title={dealership.tradeName || dealership.legalName} subtitle={`Dealership verification. You are signed in as ${membershipRole.toLowerCase()}.`} tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} message={message} onDismiss={dismiss}
      actions={<><Link href="/dealer" className="button button-outline button-small">Inventory{newInquiries > 0 && ` and ${newInquiries} new ${newInquiries === 1 ? "inquiry" : "inquiries"}`}</Link><Link href="/sell" className="button button-primary button-small">List a car</Link></>}>
      {activeTab === "overview" && <>
        <section className="status-panel">
          <div className="row-title"><h2>{dealership.status === "Approved" ? "This dealership is verified" : dealership.status === "Draft" ? "Finish your registration" : "Verification"}</h2><StatusBadge status={dealership.status} /><DealershipBadge badge={badge} /></div>
          <p>{dealershipStatusHelp[dealership.status]}</p>
          {dealership.rejectionReason && <p className="notice warning"><strong>From CarMart:</strong> {dealership.rejectionReason}</p>}
          {workspace.reminder && <p className="notice">{workspace.reminder}</p>}
          <ol className="progress-list">
            <li data-done={detailsDone}><span>Business and representative details</span>{detailsDone ? <span>Done</span> : <button type="button" className="text-button" onClick={() => setActiveTab("profile")}>Complete</button>}</li>
            <li data-done={!missing.length}><span>Trade certificate, trade license, and TIN certificate</span>{missing.length ? <button type="button" className="text-button" onClick={() => setActiveTab("documents")}>Upload {missing.length}</button> : <span>Done</span>}</li>
            <li data-done={Boolean(dealership.submittedAt) && !canSubmit}><span>Submitted for review</span><span>{dealership.submittedAt && !canSubmit ? formatDate(dealership.submittedAt) : "Not yet"}</span></li>
            <li data-done={dealership.status === "Approved"}><span>Decision by CarMart staff</span><span>{dealership.status === "Approved" ? "Approved" : "Not yet"}</span></li>
          </ol>
          {canSubmit && <form className="dashboard-form" onSubmit={submitVerification}>
            <h3>{dealership.status === "Draft" ? "Submit for verification" : "Submit again"}</h3>
            {(!detailsDone || missing.length > 0) && <p className="notice warning">Complete the steps above first{missing.length > 0 && `. Still needed: ${missing.map(documentLabel).join(", ")}`}.</p>}
            <SubmitConsent form={{ legalName: dealership.legalName, tradeName: dealership.tradeName || "" }} consent={consent} onConsent={setConsent} nameConfirmed={nameConfirmed} onNameConfirmed={setNameConfirmed} />
            <button type="submit" className="button button-primary" disabled={busy !== "" || missing.length > 0 || !detailsDone}>{busy === "submit" ? "Sending" : "Submit for verification"}</button>
          </form>}
        </section>
        <section><div className="dashboard-section-title"><h2>At a glance</h2></div><SpecificationList items={[["Listings", `${stock.total} in total: ${stock.active} live, ${stock.pending} in review, ${stock.sold} sold`], ["Trade license", dealership.licenseNumber], ["License expires", dealership.licenseExpiryDate ? `${formatDate(dealership.licenseExpiryDate)}${licenseLeft === null ? "" : licenseLeft >= 0 ? `, ${licenseLeft} ${licenseLeft === 1 ? "day" : "days"} left` : ", already expired"}` : null], ["TIN", dealership.tin], ["Representative", dealership.representativeName], ["Identity checked", dealership.identityReviewedAt ? `By CarMart staff on ${formatDate(dealership.identityReviewedAt)}` : "Not yet"], ["Staff", String(workspace.staff.length)], ["Branches", String(workspace.locations.length)]]} /></section>
      </>}

      {activeTab === "profile" && <section><div className="dashboard-section-title"><h2>Business details</h2></div>
        {!permissions.canManageProfile && <p className="notice">Only the owner can change these details.</p>}
        {permissions.canManageProfile && dealership.status === "Approved" && <p className="notice">Changing the registered details may require a new review.</p>}
        <form className="dashboard-form" onSubmit={saveDetails}><fieldset disabled={!permissions.canManageProfile || busy === "profile"}><BusinessFields form={form} onChange={setForm} /><h3>Authorized representative</h3><RepresentativeFields form={form} onChange={setForm} /></fieldset>{permissions.canManageProfile && <button type="submit" className="button button-primary" disabled={busy !== ""}>{busy === "profile" ? "Saving" : "Save details"}</button>}</form>
        <p className="muted">Your logo, cover photo, and description are in <Link href="/dealer" className="text-link">the public profile</Link>.</p>
      </section>}

      {activeTab === "documents" && <section><div className="dashboard-section-title"><h2>Documents</h2></div>
        <p className="muted dashboard-lead">Only the dealership and CarMart staff can open these. They never appear on public pages.</p>
        {missing.length > 0 && <p className="notice warning">Still needed: {missing.map(documentLabel).join(", ")}.</p>}
        {workspace.documents.length > 0 && <div className="row-list">{workspace.documents.map(documentRow)}</div>}
        {permissions.canUploadDocuments && <form className="dashboard-form" onSubmit={uploadDocument}><h3>Upload a document</h3><div className="wizard-fields two"><label className="field"><span>Type</span><select className="select" value={uploadType} onChange={(event) => setUploadType(event.target.value as DealershipDocumentType)}>{dealershipDocumentTypes.map((doc) => <option key={doc.type} value={doc.type}>{doc.label}</option>)}</select></label><label className="field"><span>File (PDF, JPG, or PNG, up to 4 MB)</span><input key={uploadKey} className="input file-input" type="file" required accept="application/pdf,image/jpeg,image/png" onChange={(event) => setUploadFile(event.target.files?.[0] || null)} /></label></div><button type="submit" className="button button-primary" disabled={busy !== "" || !uploadFile}>{busy === "upload" ? "Uploading" : "Upload"}</button></form>}
      </section>}

      {activeTab === "staff" && <section><div className="dashboard-section-title"><h2>Staff</h2></div>
        <p className="muted dashboard-lead">Managers handle all listings, inquiries, branches, and sales staff. Sales staff only see listings assigned to them.</p>
        {workspace.staff.length ? <div className="row-list">{workspace.staff.map((staff) => <article key={staff.id}><div className="row-main"><div className="row-title"><h3>{staff.fullName}</h3><StatusBadge status={staff.status} /></div><p>{staff.role}. {staff.phone}{staff.email && `, ${staff.email}`}</p>{!staff.userId && <p>Has not joined yet. They join by signing in with this phone number.</p>}</div>{permissions.canManageStaff && (membershipRole === "Owner" || staff.role === "Sales Staff") && <div className="row-actions"><button type="button" className="button button-outline button-small" disabled={busy !== ""} onClick={() => staffAction(staff, staff.status === "Active" ? "suspend" : "activate")}>{staff.status === "Active" ? "Suspend" : "Activate"}<span className="sr-only"> {staff.fullName}</span></button>{removeButton("staff", staff.id, staff.fullName, () => staffAction(staff, "remove"), "Remove")}</div>}</article>)}</div> : <EmptyState title="No staff yet">Add a manager or salesperson to share the work.</EmptyState>}
        {permissions.canManageStaff && <form className="dashboard-form" onSubmit={addStaff}><h3>Add a staff member</h3><div className="wizard-fields two"><label className="field"><span>Full name</span><input {...staffBind("fullName")} required maxLength={120} /></label><label className="field"><span>Mobile number</span><input {...staffBind("phone")} type="tel" required maxLength={30} placeholder="0911 123 456" /></label><label className="field"><span>Email (optional)</span><input {...staffBind("email")} type="email" maxLength={254} /></label><label className="field"><span>Role</span><select className="select" value={staffForm.role} onChange={(event) => setStaffForm({ ...staffForm, role: event.target.value })}>{membershipRole === "Owner" && <option>Manager</option>}<option>Sales Staff</option></select></label></div><button type="submit" className="button button-primary" disabled={busy !== ""}>{busy === "staff" ? "Adding" : "Add staff member"}</button></form>}
      </section>}

      {activeTab === "branches" && <section><div className="dashboard-section-title"><h2>Branches</h2></div>
        {workspace.locations.length ? <div className="row-list">{workspace.locations.map((location) => <article key={location.id}><div className="row-main"><div className="row-title"><h3>{location.name}</h3>{location.isPrimary && <span className="status-badge">Main</span>}{location.status !== "Active" && <span className="status-badge">{location.status}</span>}{location.verified && <DealershipBadge badge={location.badge} />}</div><p>{[location.address, location.subCity, location.city, location.region].filter(Boolean).join(", ")}</p>{(location.phone || location.email) && <p>{[location.phone, location.email].filter(Boolean).join(", ")}</p>}</div>{permissions.canManageBranches && <div className="row-actions"><button type="button" className="button button-outline button-small" onClick={() => editBranch(location)}>Edit<span className="sr-only"> {location.name}</span></button>{removeButton("branch", location.id, location.name, () => run(location.id, "/api/dealerships/locations", json({ action: "delete", locationId: location.id }), "Branch deleted.", () => { if (branchForm.id === location.id) setBranchForm(emptyBranch); }))}</div>}</article>)}</div> : <EmptyState title="No branches yet">Add each showroom with its own address and phone.</EmptyState>}
        {permissions.canManageBranches && <form className="dashboard-form" id="branch-form" onSubmit={saveBranch}><h3>{branchForm.id ? "Edit branch" : "Add a branch"}</h3><div className="wizard-fields two"><label className="field"><span>Name</span><input {...branchBind("name")} required maxLength={120} placeholder="Bole showroom" /></label><label className="field"><span>Address</span><input {...branchBind("address")} required maxLength={300} /></label><label className="field"><span>Region</span><input {...branchBind("region")} maxLength={100} /></label><label className="field"><span>City</span><input {...branchBind("city")} maxLength={100} /></label><label className="field"><span>Sub-city or woreda</span><input {...branchBind("subCity")} maxLength={120} /></label><label className="field"><span>Phone</span><input {...branchBind("phone")} type="tel" maxLength={30} /></label><label className="field"><span>Email</span><input {...branchBind("email")} type="email" maxLength={254} /></label><label className="field"><span>Status</span><select className="select" value={branchForm.status} onChange={(event) => setBranchForm({ ...branchForm, status: event.target.value })}><option>Active</option><option>Inactive</option></select></label><label className="checkbox-label wide"><input type="checkbox" checked={branchForm.isPrimary} onChange={(event) => setBranchForm({ ...branchForm, isPrimary: event.target.checked })} /><span>This is the main location</span></label></div><div className="button-row"><button type="submit" className="button button-primary" disabled={busy !== ""}>{busy === "branch" ? "Saving" : branchForm.id ? "Save branch" : "Add branch"}</button>{branchForm.id && <button type="button" className="button button-outline" onClick={() => setBranchForm(emptyBranch)}>Cancel</button>}</div></form>}
      </section>}

      {activeTab === "activity" && <>
        <section><div className="dashboard-section-title"><h2>Review decisions</h2></div>{workspace.verifications.length ? <ol className="event-list">{workspace.verifications.map((entry) => <li key={entry.id}><time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time><div><strong>{eventLabel(entry.action)}</strong>{entry.reason && <p>{entry.reason}</p>}</div></li>)}</ol> : <p className="muted">Nothing has been submitted yet.</p>}</section>
        {workspace.licenseHistory.length > 0 && <section><div className="dashboard-section-title"><h2>Trade licenses</h2></div><ol className="event-list">{workspace.licenseHistory.map((entry) => <li key={entry.id}><time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time><div><strong>{entry.licenseNumber}</strong>{entry.expiryDate && <p>Expires {formatDate(entry.expiryDate)}</p>}</div></li>)}</ol></section>}
        <section><div className="dashboard-section-title"><h2>All changes</h2></div>{workspace.auditLogs.length ? <ol className="event-list">{workspace.auditLogs.map((entry) => <li key={entry.id}><time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time><div><strong>{eventLabel(entry.action)}</strong>{entry.detail && <p>{entry.detail}</p>}</div></li>)}</ol> : <p className="muted">Changes to this dealership appear here.</p>}</section>
      </>}
    </DashboardShell>
  );
}
