"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { FileText, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { dealershipStatuses, documentLabel } from "@/lib/dealershipMeta";
import type { AdminDealershipRecord } from "@/lib/dealerships";
import { formatDate } from "@/lib/vehicles";
import { DashboardShell, type DashboardMessage, type DashboardTab } from "./DashboardShell";
import { eventLabel, fileSize } from "./DealershipDashboard";
import { DealershipBadge } from "./DealershipBadge";
import { EmptyState } from "./EmptyState";
import { SpecificationList } from "./SpecificationList";
import { StatusBadge } from "./StatusBadge";

const waiting = (status: string) => status === "Submitted" || status === "Under Review";
const byUrgency = (a: AdminDealershipRecord, b: AdminDealershipRecord) => Number(waiting(b.dealership.status)) - Number(waiting(a.dealership.status));

export function AdminDealerships({ initialDealerships }: { initialDealerships: AdminDealershipRecord[] }) {
  const [dealerships, setDealerships] = useState(initialDealerships);
  const [activeTab, setActiveTab] = useState("cases");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<DashboardMessage>(null);
  const [reason, setReason] = useState("");
  const [level, setLevel] = useState("Verified Dealership");
  const [note, setNote] = useState("");
  const [identityConfirmed, setIdentityConfirmed] = useState(false);
  const [documentNotes, setDocumentNotes] = useState<Record<string, string>>({});
  const dismiss = useCallback(() => setMessage(null), []);

  const selected = dealerships.find((record) => record.dealership.id === selectedId) || null;
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return dealerships.filter(({ dealership, ownerName, ownerEmail }) => (statusFilter === "All" || dealership.status === statusFilter) && (!needle || `${dealership.legalName} ${dealership.tradeName || ""} ${dealership.tin || ""} ${dealership.licenseNumber || ""} ${ownerName} ${ownerEmail}`.toLowerCase().includes(needle))).sort(byUrgency);
  }, [dealerships, query, statusFilter]);
  const waitingCount = dealerships.filter((record) => waiting(record.dealership.status)).length;
  const tabs: DashboardTab[] = [{ id: "cases", label: "Dealerships", icon: ShieldCheck, count: waitingCount }, { id: "guide", label: "Review guide", icon: FileText }];

  function open(record: AdminDealershipRecord | null) {
    setSelectedId(record?.dealership.id || "");
    setLevel(record?.dealership.verificationLevel === "Premium Verified Dealer" ? "Premium Verified Dealer" : "Verified Dealership");
    setIdentityConfirmed(false); setReason(""); setNote(""); setMessage(null);
    window.scrollTo({ top: 0 });
  }

  async function act(action: string, success: string, extra: Record<string, unknown> = {}, key = action) {
    if (!selected || busy) return;
    if (["request_info", "reject", "suspend"].includes(action) && reason.trim().length < 5) { setMessage({ text: "Write a message to the dealership first, at least 5 characters.", tone: "error" }); return; }
    setBusy(key);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/dealerships", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, id: selected.dealership.id, reason, ...extra }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The decision could not be saved.");
      if (Array.isArray(data.dealerships)) setDealerships(data.dealerships);
      setMessage({ text: success, tone: "success" });
      if (!extra.documentId && !extra.locationId) { setReason(""); setNote(""); setIdentityConfirmed(false); }
    } catch (error) { setMessage({ text: error instanceof Error && !(error instanceof TypeError) ? error.message : "CarMart could not be reached. Try again.", tone: "error" }); }
    finally { setBusy(""); }
  }

  function caseView(record: AdminDealershipRecord) {
    const { dealership } = record;
    const canDecide = ["Submitted", "Under Review", "More Information Required"].includes(dealership.status);
    const current = dealership.status === "Approved";
    return <>
      <button type="button" className="text-button" onClick={() => open(null)}>Back to all dealerships</button>
      <section><div className="row-title case-title"><h2>{dealership.tradeName || dealership.legalName}</h2><StatusBadge status={dealership.status} />{current && <DealershipBadge badge={dealership.verificationLevel} />}</div>
        {record.missingDocuments.length > 0 && <p className="notice warning">Missing: {record.missingDocuments.map(documentLabel).join(", ")}. This case cannot be approved yet.</p>}
        {dealership.rejectionReason && <p className="notice"><strong>Last message to the dealership:</strong> {dealership.rejectionReason}</p>}
        <SpecificationList items={[["Registered name", dealership.legalName], ["Legal form", dealership.legalForm], ["TIN", dealership.tin], ["Trade license", dealership.licenseNumber], ["License issued", dealership.licenseIssueDate && formatDate(dealership.licenseIssueDate)], ["License expires", dealership.licenseExpiryDate && formatDate(dealership.licenseExpiryDate)], ["Issuing authority", dealership.issuingAuthority], ["Address", [dealership.address, dealership.subCity, dealership.city, dealership.region].filter(Boolean).join(", ")], ["Business phone", dealership.businessPhone], ["Business email", dealership.businessEmail], ["Account owner", [record.ownerName, record.ownerEmail, record.ownerPhone].filter(Boolean).join(", ")], ["Representative", [dealership.representativeName, dealership.representativePosition].filter(Boolean).join(", ")], ["Representative contact", [dealership.representativePhone, dealership.representativeEmail].filter(Boolean).join(", ")], ["Representative authorized", dealership.authorizationConfirmed ? "Stated by the owner" : "Not stated"], ["Submitted", dealership.submittedAt && formatDate(dealership.submittedAt)], ["Identity checked", dealership.identityReviewedAt ? `By staff on ${formatDate(dealership.identityReviewedAt)}` : "Not yet"], ["Identity note", dealership.identityReviewNote], ["Listings, staff, branches", `${record.listingCount}, ${record.staffCount}, ${record.locationCount}`]]} />
      </section>
      <section><div className="dashboard-section-title"><h2>Documents</h2></div>{record.documents.length ? <div className="row-list">{record.documents.map((document) => <article key={document.id}><div className="row-main"><div className="row-title"><h3>{document.label}</h3><StatusBadge status={document.status === "Accepted" ? "Approved" : document.status} /></div><p>{document.name}, {fileSize(document.sizeBytes)}, uploaded {formatDate(document.createdAt)}</p>{document.reviewNote && <p>{document.reviewNote}</p>}<label className="field"><span>Note to the dealership (required to reject)</span><input className="input" maxLength={400} value={documentNotes[document.id] || ""} onChange={(event) => setDocumentNotes({ ...documentNotes, [document.id]: event.target.value })} /></label></div><div className="row-actions"><a className="button button-outline button-small" href={document.signedUrl} target="_blank" rel="noopener noreferrer">Open<span className="sr-only"> {document.label}</span></a><button type="button" className="button button-dark button-small" disabled={busy !== "" || document.status === "Accepted"} onClick={() => act("document_review", "Document accepted.", { documentId: document.id, documentStatus: "Accepted", note: documentNotes[document.id] || "" }, document.id)}>Accept<span className="sr-only"> {document.label}</span></button><button type="button" className="button button-reject button-small" disabled={busy !== "" || document.status === "Rejected"} onClick={() => act("document_review", "Document rejected.", { documentId: document.id, documentStatus: "Rejected", note: documentNotes[document.id] || "" }, document.id)}>Reject<span className="sr-only"> {document.label}</span></button></div></article>)}</div> : <p className="muted">No documents uploaded.</p>}</section>
      {record.locations.length > 0 && <section><div className="dashboard-section-title"><h2>Branches</h2></div>{!current && <p className="muted dashboard-lead">Approve the dealership before verifying its branches.</p>}<div className="row-list">{record.locations.map((location) => <article key={location.id}><div className="row-main"><div className="row-title"><h3>{location.name}</h3>{location.verified && <DealershipBadge badge={location.badge} />}</div><p>{[location.address, location.subCity, location.city, location.region].filter(Boolean).join(", ")}</p>{(location.phone || location.email) && <p>{[location.phone, location.email].filter(Boolean).join(", ")}</p>}</div><div className="row-actions"><button type="button" className="button button-outline button-small" disabled={busy !== "" || (!location.verified && !current)} onClick={() => act(location.verified ? "unverify_branch" : "verify_branch", location.verified ? "Branch badge removed." : "Branch verified.", { locationId: location.id }, location.id)}>{location.verified ? "Remove badge" : "Verify"}<span className="sr-only"> {location.name}</span></button></div></article>)}</div></section>}
      <section className="dashboard-form decision-form"><h2>Decision</h2>
        {canDecide && <><label className="field"><span>Badge</span><select className="select" value={level} onChange={(event) => setLevel(event.target.value)}><option>Verified Dealership</option><option>Premium Verified Dealer</option></select></label><label className="field"><span>Identity evidence (optional, internal)</span><input className="input" maxLength={400} value={note} onChange={(event) => setNote(event.target.value)} /></label><label className="checkbox-label"><input type="checkbox" checked={identityConfirmed} onChange={(event) => setIdentityConfirmed(event.target.checked)} /><span>I compared the documents with these details and checked the representative&rsquo;s identity.</span></label><button type="button" className="button button-primary" disabled={busy !== "" || !identityConfirmed || record.missingDocuments.length > 0} onClick={() => act("approve", "Dealership approved. Its badge is now public.", { identityConfirmed, verificationLevel: level, note })}>{busy === "approve" ? "Saving" : "Approve dealership"}</button></>}
        <label className="field"><span>Message to the dealership</span><textarea className="textarea" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /><small className="field-hint">Required to ask for documents, reject, or suspend.</small></label>
        <div className="button-row">{dealership.status === "Submitted" && <button type="button" className="button button-outline" disabled={busy !== ""} onClick={() => act("review", "Marked as in review.")}>Start review</button>}{canDecide && <><button type="button" className="button button-outline" disabled={busy !== ""} onClick={() => act("request_info", "The dealership was asked for more documents.")}>Request documents</button><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => act("reject", "Dealership rejected.")}>Reject</button></>}{(canDecide || current) && <button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => act("suspend", "Dealership suspended. Its listings are hidden.")}>Suspend</button>}{(current || dealership.status === "Submitted") && <button type="button" className="button button-outline" disabled={busy !== ""} onClick={() => act("expire", "Marked as expired. The badge is removed.")}>Mark license expired</button>}{["Suspended", "Expired", "Rejected"].includes(dealership.status) && <button type="button" className="button button-outline" disabled={busy !== ""} onClick={() => act("reactivate", "Dealership reactivated.")}>Reactivate</button>}</div>
      </section>
      <section><div className="dashboard-section-title"><h2>History</h2></div>{record.verifications.length ? <ol className="event-list">{record.verifications.map((entry) => <li key={entry.id}><time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time><div><strong>{eventLabel(entry.action)}</strong>{entry.reason && <p>{entry.reason}</p>}</div></li>)}</ol> : <p className="muted">No decisions yet.</p>}</section>
    </>;
  }

  return (
    <DashboardShell label="Dealership review" title="Dealership reviews" subtitle={waitingCount ? `${waitingCount} waiting for a decision.` : "Nothing is waiting for a decision."} tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} message={message} onDismiss={dismiss} actions={<Link href="/admin" className="button button-outline button-small">Marketplace admin</Link>}>
      {activeTab === "guide" && <section><div className="dashboard-section-title"><h2>Before you approve</h2></div><ul className="check-list"><li>Open the trade certificate, trade license, and TIN certificate. The names and numbers must match this record.</li><li>The trade license must be current. The badge disappears when it expires.</li><li>Check the representative&rsquo;s identity. If they are not the account owner, an authorization letter is required.</li><li>A TIN or license number in the right format is not proof of registration.</li></ul>
        <div className="dashboard-section-title"><h2>What each decision does</h2></div><SpecificationList items={[["Approve", "Listings can go public and the verified badge appears."], ["Request documents", "Listings stay hidden. The dealership can update and submit again."], ["Reject", "Listings are hidden. The dealership sees your message."], ["Suspend", "Listings are hidden and the owner is signed out."], ["Mark license expired", "The badge and listings are removed until renewal."]]} /></section>}
      {activeTab === "cases" && (selected ? caseView(selected) : <section>
        <div className="dashboard-toolbar"><label className="field"><span className="sr-only">Search dealerships</span><input className="input" type="search" placeholder="Name, TIN, license, or owner" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label className="field"><span className="sr-only">Filter by status</span><select className="select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="All">All statuses</option>{dealershipStatuses.map((status) => <option key={status}>{status}</option>)}</select></label></div>
        {filtered.length ? <div className="row-list">{filtered.map((record) => <article key={record.dealership.id} className={cn(waiting(record.dealership.status) && "needs-review")}><div className="row-main"><div className="row-title"><h3>{record.dealership.tradeName || record.dealership.legalName}</h3><StatusBadge status={record.dealership.status} /></div><p>{record.ownerName}. TIN {record.dealership.tin || "not given"}, license {record.dealership.licenseNumber || "not given"}.</p><p>{record.documents.length} {record.documents.length === 1 ? "document" : "documents"}{record.missingDocuments.length > 0 && `, ${record.missingDocuments.length} missing`}. {record.dealership.submittedAt ? `Submitted ${formatDate(record.dealership.submittedAt)}` : "Not submitted"}.</p></div><div className="row-actions"><button type="button" className="button button-dark button-small" onClick={() => open(record)}>Open<span className="sr-only"> {record.dealership.tradeName || record.dealership.legalName}</span></button></div></article>)}</div> : <EmptyState title={dealerships.length ? "Nothing matches" : "No dealerships have registered yet"}>{dealerships.length ? "Try another word or status." : "Registrations appear here as soon as a dealer starts one."}</EmptyState>}
      </section>)}
    </DashboardShell>
  );
}
