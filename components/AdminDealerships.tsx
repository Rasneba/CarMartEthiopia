"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import {
  AlertCircle, ArrowLeft, BadgeCheck, Building2, CheckCircle2, Clock, ExternalLink, FileText, History,
  MapPin, Search, ShieldCheck, Users, X,
} from "lucide-react";
import { DashboardShell, type DashboardTab } from "./DashboardShell";
import { cn } from "@/lib/utils";
import { dealershipStatuses, dealershipStatusHelp, documentLabel } from "@/lib/dealershipMeta";
import type { AdminDealershipRecord } from "@/lib/dealerships";

const tabs: DashboardTab[] = [
  { id: "verification", label: "Dealership KYB", icon: ShieldCheck },
  { id: "workflow", label: "Review guide", icon: FileText },
];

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

export function AdminDealerships({ initialDealerships }: { initialDealerships: AdminDealershipRecord[] }) {
  const [dealerships, setDealerships] = useState(initialDealerships);
  const [showGuide, setShowGuide] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedId, setSelectedId] = useState(initialDealerships[0]?.dealership.id || "");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [decisionNote, setDecisionNote] = useState("");
  const [verificationLevel, setVerificationLevel] = useState("Verified Dealership");
  const [identityConfirmed, setIdentityConfirmed] = useState(false);
  const [documentNotes, setDocumentNotes] = useState<Record<string, string>>({});

  const selected = useMemo(() => dealerships.find((record) => record.dealership.id === selectedId) || null, [dealerships, selectedId]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return dealerships.filter((record) => {
      const { dealership } = record;
      const matchesStatus = statusFilter === "All" || dealership.status === statusFilter;
      const haystack = `${dealership.legalName} ${dealership.tradeName || ""} ${dealership.tin || ""} ${dealership.licenseNumber || ""} ${record.ownerName} ${record.ownerEmail}`.toLowerCase();
      return matchesStatus && (!needle || haystack.includes(needle));
    });
  }, [dealerships, query, statusFilter]);
  const counts = useMemo(() => ({
    total: dealerships.length,
    pending: dealerships.filter((record) => ["Submitted", "Under Review"].includes(record.dealership.status)).length,
    action: dealerships.filter((record) => ["More Information Required", "Rejected"].includes(record.dealership.status)).length,
    approved: dealerships.filter((record) => record.dealership.status === "Approved").length,
  }), [dealerships]);

  function selectDealership(record: AdminDealershipRecord) {
    setSelectedId(record.dealership.id);
    setVerificationLevel(record.dealership.verificationLevel === "Premium Verified Dealer" ? "Premium Verified Dealer" : "Verified Dealership");
    setIdentityConfirmed(false);
    setReason("");
    setDecisionNote("");
    setError("");
    setNotice("");
  }

  async function act(key: string, payload: Record<string, unknown>, successMessage: string) {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/dealerships", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The dealership verification decision could not be saved.");
      if (Array.isArray(data.dealerships)) setDealerships(data.dealerships);
      setNotice(successMessage);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The dealership verification decision could not be saved.");
      return false;
    } finally {
      setBusy("");
    }
  }

  async function requestInfo() {
    if (!selected) return;
    if (await act("request-info", { action: "request_info", id: selected.dealership.id, reason }, "Additional information requested from the dealership.")) setReason("");
  }

  async function approve() {
    if (!selected) return;
    if (await act("approve", { action: "approve", id: selected.dealership.id, identityConfirmed, verificationLevel, note: decisionNote || reason }, "Dealership approved and seller verification synchronized.")) {
      setIdentityConfirmed(false);
      setDecisionNote("");
      setReason("");
    }
  }

  async function reject() {
    if (!selected) return;
    if (await act("reject", { action: "reject", id: selected.dealership.id, reason }, "Dealership registration rejected.")) setReason("");
  }

  async function suspend() {
    if (!selected) return;
    if (await act("suspend", { action: "suspend", id: selected.dealership.id, reason }, "Dealership suspended and listings hidden from public discovery.")) setReason("");
  }

  async function documentReview(documentId: string, documentStatus: "Accepted" | "Rejected" | "Pending") {
    if (!selected) return;
    await act(`doc-${documentId}-${documentStatus}`, { action: "document_review", id: selected.dealership.id, documentId, documentStatus, note: documentNotes[documentId] || "" }, `Document marked ${documentStatus}.`);
  }

  function submitGuide(event: FormEvent) {
    event.preventDefault();
    setShowGuide(false);
  }

  const notifications = useMemo(() => {
    const items: { title: string; detail: string }[] = [];
    if (counts.pending) items.push({ title: "Dealerships awaiting review", detail: `${counts.pending} submitted or under review` });
    if (counts.action) items.push({ title: "Dealerships needing follow-up", detail: `${counts.action} rejected or awaiting information` });
    return items;
  }, [counts]);

  return (
    <DashboardShell role="Admin" title="Dealership verification" subtitle="Review Ethiopian dealership KYB cases, private documents, and branch badges." tabs={tabs} activeTab={showGuide ? "workflow" : "verification"} onTabChange={(id) => setShowGuide(id === "workflow")} notifications={notifications}
      actions={<><Link href="/admin" className="button button-outline button-small"><ArrowLeft size={15} /> Admin dashboard</Link></>}>
      {notice && <div className="kyb-alert success" role="status"><CheckCircle2 size={18} /><span>{notice}</span><button type="button" className="icon-button" onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={16} /></button></div>}
      {error && <div className="kyb-alert error" role="alert"><AlertCircle size={18} /><span>{error}</span><button type="button" className="icon-button" onClick={() => setError("")} aria-label="Dismiss error"><X size={16} /></button></div>}

      {showGuide ? <div className="kyb-panel-stack">
        <div className="kyb-section-head"><div><p className="eyebrow">ADMIN REVIEW GUIDE</p><h2>Evidence-based dealership verification</h2><p>Verification decisions must be based on uploaded documents and identity evidence. Format validation alone never confirms official registration or identity.</p></div></div>
        <div className="kyb-two-column">
          <section className="kyb-card"><div className="kyb-card-head"><div><p className="eyebrow">BEFORE APPROVAL</p><h3>Required checks</h3></div><span className="kyb-card-icon"><CheckCircle2 size={20} /></span></div>
            <ul className="kyb-checklist"><li className="done"><CheckCircle2 size={18} /><span>Trade certificate, current trade license, and TIN certificate are uploaded and accepted.</span></li><li className="done"><CheckCircle2 size={18} /><span>The trade license has not expired and the TIN/license numbers are not used by another active dealership.</span></li><li className="done"><CheckCircle2 size={18} /><span>The representative&apos;s identity evidence and authorization have been manually reviewed; authorization evidence is present when the representative is not the owner.</span></li><li className="done"><CheckCircle2 size={18} /><span>Registered name, trade name, address, and business contact details are consistent with the evidence.</span></li></ul>
          </section>
          <section className="kyb-card"><div className="kyb-card-head"><div><p className="eyebrow">STATUS EFFECTS</p><h3>Seller synchronization</h3></div><span className="kyb-card-icon"><ShieldCheck size={20} /></span></div>
            <dl className="kyb-detail-list"><div><dt>Approved</dt><dd>Seller Approved, verified, offers public listings and displays the Verified Dealership or Premium Verified Dealer badge.</dd></div><div><dt>Request information</dt><dd>Seller remains Pending and unverified; dealership can update and resubmit.</dd></div><div><dt>Rejected</dt><dd>Seller is not verified and listings remain hidden from public discovery.</dd></div><div><dt>Suspended</dt><dd>Seller is unverified, listings hidden, and seller sessions revoked.</dd></div><div><dt>Expired</dt><dd>Triggered by license expiry or manual action; dealership must renew and resubmit.</dd></div><div><dt>Branch badge</dt><dd>Verified Dealer Branch is only issuable while the dealership is Approved.</dd></div></dl>
          </section>
        </div>
        <form className="kyb-card" onSubmit={submitGuide}><button type="submit" className="button button-primary"><ShieldCheck size={16} /> Return to verification cases</button></form>
      </div> : <>
        <div className="kyb-stat-grid">
          <article><span><Building2 size={19} /></span><strong>{counts.total}</strong><p>Dealership cases</p><small>All registered dealerships</small></article>
          <article><span><Clock size={19} /></span><strong>{counts.pending}</strong><p>Awaiting review</p><small>Submitted or under review</small></article>
          <article><span><AlertCircle size={19} /></span><strong>{counts.action}</strong><p>Needs follow-up</p><small>Rejected or more information required</small></article>
          <article><span><BadgeCheck size={19} /></span><strong>{counts.approved}</strong><p>Approved dealers</p><small>Public listings enabled</small></article>
        </div>

        <section className="kyb-card kyb-filter-card">
          <div className="kyb-search"><Search size={18} /><input className="input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search business name, TIN, license, or owner" aria-label="Search dealership cases" /></div>
          <label className="field kyb-status-filter"><span>Status</span><select className="select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All</option>{dealershipStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
          <small>{filtered.length} of {dealerships.length} cases shown</small>
        </section>

        {filtered.length === 0 ? <div className="kyb-card kyb-empty"><Building2 size={30} /><h3>No dealership cases match</h3><p>{dealerships.length === 0 ? "Dealership registrations will appear here when dealers complete onboarding." : "Adjust the search or status filter to see other verification cases."}</p></div> : <div className="kyb-admin-layout">
          <div className="kyb-admin-list">{filtered.map((record) => {
            const { dealership } = record;
            return <button type="button" key={dealership.id} className={cn("kyb-admin-list-item", selectedId === dealership.id && "active")} onClick={() => selectDealership(record)} aria-pressed={selectedId === dealership.id}>
              <div className="kyb-admin-item-top"><div><strong>{dealership.tradeName || dealership.legalName}</strong><small>{dealership.legalName}</small></div><span className={cn("status-badge", statusClass(dealership.status))}>{dealership.status}</span></div>
              <div className="kyb-inline-meta"><span>TIN {dealership.tin || "—"}</span><span>License {dealership.licenseNumber || "—"}</span></div>
              <div className="kyb-admin-item-meta"><span><Users size={13} /> {record.ownerName}</span><span><FileText size={13} /> {record.documents.length} docs{record.missingDocuments.length ? ` · ${record.missingDocuments.length} missing` : ""}</span><span><MapPin size={13} /> {record.locationCount} branches</span></div>
              <div className="kyb-admin-item-footer"><small>Submitted {formatDate(dealership.submittedAt)}{dealership.submittedAt ? "" : " · not submitted"}</small><span>Open case <ExternalLink size={13} /></span></div>
            </button>;
          })}</div>

          <div className="kyb-admin-detail">{selected ? <div className="kyb-panel-stack">
            <section className="kyb-card kyb-case-head">
              <div className="kyb-card-head"><div><p className="eyebrow">DEALERSHIP CASE</p><h2>{selected.dealership.legalName}</h2><p>{selected.dealership.tradeName || "No separate trade name"} · {selected.dealership.legalForm || "Legal form not set"}</p></div><div className="kyb-case-badges"><span className={cn("status-badge", statusClass(selected.dealership.status))}>{selected.dealership.status}</span>{selected.dealership.status === "Approved" && <span className="kyb-badge"><BadgeCheck size={15} /> {selected.dealership.verificationLevel}</span>}</div></div>
              {selected.dealership.rejectionReason && <div className="kyb-note warn"><AlertCircle size={16} /><span><strong>Current message to dealer:</strong> {selected.dealership.rejectionReason}</span></div>}
              {selected.missingDocuments.length > 0 && <div className="kyb-note warn"><FileText size={16} /><span><strong>Missing required documents:</strong> {selected.missingDocuments.map(documentLabel).join(", ")}</span></div>}
              <dl className="kyb-detail-grid">
                <div><dt>TIN</dt><dd>{selected.dealership.tin || "—"}</dd></div><div><dt>Trade license</dt><dd>{selected.dealership.licenseNumber || "—"}</dd></div>
                <div><dt>License issue</dt><dd>{formatDate(selected.dealership.licenseIssueDate)}</dd></div><div><dt>License expiry</dt><dd>{formatDate(selected.dealership.licenseExpiryDate)}</dd></div>
                <div><dt>Issuing authority</dt><dd>{selected.dealership.issuingAuthority || "—"}</dd></div><div><dt>Region / city</dt><dd>{[selected.dealership.subCity, selected.dealership.city, selected.dealership.region].filter(Boolean).join(", ") || "—"}</dd></div>
                <div className="wide"><dt>Physical address</dt><dd>{selected.dealership.address || "—"}</dd></div>
                <div><dt>Business phone</dt><dd>{selected.dealership.businessPhone || "—"}</dd></div><div><dt>Business email</dt><dd>{selected.dealership.businessEmail || "—"}</dd></div>
                <div><dt>Owner</dt><dd>{selected.ownerName} · {selected.ownerEmail}{selected.ownerPhone ? ` · ${selected.ownerPhone}` : ""}</dd></div><div><dt>Account owner user</dt><dd className="kyb-mono">{selected.dealership.ownerUserId}</dd></div>
                <div><dt>Representative</dt><dd>{selected.dealership.representativeName || "—"} · {selected.dealership.representativePosition || "—"}</dd></div><div><dt>Representative contact</dt><dd>{selected.dealership.representativePhone || "—"} · {selected.dealership.representativeEmail || "—"}</dd></div>
                <div><dt>Representative Fayda status</dt><dd>{selected.dealership.representativeFaydaStatus}</dd></div><div><dt>Authorization confirmed</dt><dd>{selected.dealership.authorizationConfirmed ? "Yes" : "No"}</dd></div>
                <div><dt>Identity reviewed</dt><dd>{selected.dealership.identityReviewedAt ? `${formatDateTime(selected.dealership.identityReviewedAt)} by ${selected.dealership.identityReviewedBy || "admin"}` : "Not yet reviewed"}</dd></div><div><dt>Identity review note</dt><dd>{selected.dealership.identityReviewNote || "—"}</dd></div>
                <div><dt>Submitted</dt><dd>{formatDateTime(selected.dealership.submittedAt)}</dd></div><div><dt>Consent recorded</dt><dd>{formatDateTime(selected.dealership.consentAt)}</dd></div>
                <div><dt>Seller record</dt><dd className="kyb-mono">{selected.dealership.sellerId || "Not linked"}</dd></div><div><dt>Listings / staff / branches</dt><dd>{selected.listingCount} listings · {selected.staffCount} staff · {selected.locationCount} branches ({selected.verifiedBranchCount} verified)</dd></div>
              </dl>
            </section>

            <section className="kyb-card">
              <div className="kyb-card-head"><div><p className="eyebrow">PRIVATE DOCUMENTS</p><h3>{selected.documents.length} uploaded document{selected.documents.length === 1 ? "" : "s"}</h3></div><span className="kyb-card-icon"><FileText size={20} /></span></div>
              {selected.documents.length === 0 ? <div className="kyb-empty"><FileText size={28} /><h3>No documents uploaded</h3><p>The dealership cannot be approved without the required business documents.</p></div> : <div className="kyb-document-list">{selected.documents.map((document) => <article key={document.id} className="kyb-document-row admin">
                <span className="kyb-document-icon"><FileText size={21} /></span>
                <div className="kyb-document-info"><div className="kyb-inline-meta"><strong>{document.label}</strong><span className={cn("status-badge", statusClass(document.status))}>{document.status}</span></div><small>{document.name} · {(document.sizeBytes / 1024).toFixed(0)} KB · uploaded {formatDate(document.createdAt)}</small>{document.reviewNote && <p className="kyb-small-note">Review note: {document.reviewNote}</p>}
                  <input className="input kyb-doc-note" value={documentNotes[document.id] || ""} onChange={(event) => setDocumentNotes({ ...documentNotes, [document.id]: event.target.value })} placeholder="Review note (required to reject)" maxLength={400} aria-label={`Review note for ${document.label}`} />
                </div>
                <div className="kyb-doc-actions"><a className="button button-outline button-small" href={document.signedUrl} target="_blank" rel="noopener noreferrer">Open privately <ExternalLink size={13} /></a><div className="kyb-row-actions"><button type="button" className="button button-primary button-small" onClick={() => documentReview(document.id, "Accepted")} disabled={Boolean(busy) || document.status === "Accepted"}>Accept</button><button type="button" className="button button-ghost button-small danger-text" onClick={() => documentReview(document.id, "Rejected")} disabled={Boolean(busy) || document.status === "Rejected"}>Reject</button></div></div>
              </article>)}</div>}
            </section>

            <section className="kyb-card">
              <div className="kyb-card-head"><div><p className="eyebrow">BRANCHES</p><h3>{selected.locations.length} branch{selected.locations.length === 1 ? "" : "es"}</h3></div><span className="kyb-card-icon"><MapPin size={20} /></span></div>
              {selected.locations.length === 0 ? <p className="kyb-empty-inline">No branches have been added by the dealership.</p> : <div className="kyb-location-list">{selected.locations.map((location) => <article key={location.id} className="kyb-location-row"><span className="kyb-location-icon"><MapPin size={20} /></span><div className="kyb-location-info"><div className="kyb-inline-meta"><strong>{location.name}</strong>{location.isPrimary && <span className="status-badge submitted">Primary</span>}{location.verified && <span className="kyb-badge small"><BadgeCheck size={13} /> {location.badge || "Verified Dealer Branch"}</span>}</div><small>{[location.subCity, location.city, location.region].filter(Boolean).join(", ")} · {location.address}</small><small>{[location.phone, location.email].filter(Boolean).join(" · ") || "No branch contact details"}</small></div><div className="kyb-row-actions">{location.verified ? <button type="button" className="button button-ghost button-small" onClick={() => act(`branch-${location.id}`, { action: "unverify_branch", id: selected.dealership.id, locationId: location.id }, "Branch badge removed.")} disabled={Boolean(busy)}>Unverify branch</button> : <button type="button" className="button button-outline button-small" onClick={() => act(`branch-${location.id}`, { action: "verify_branch", id: selected.dealership.id, locationId: location.id }, "Verified Dealer Branch badge issued.")} disabled={Boolean(busy) || selected.dealership.status !== "Approved"}><BadgeCheck size={14} /> Verify branch</button>}</div></article>)}</div>}
              {selected.dealership.status !== "Approved" && selected.locations.some((location) => !location.verified) && <p className="kyb-small-note"><AlertCircle size={14} /> Approve the dealership before issuing Verified Dealer Branch badges.</p>}
            </section>

            <section className="kyb-card">
              <div className="kyb-card-head"><div><p className="eyebrow">VERIFICATION HISTORY</p><h3>{selected.verifications.length} event{selected.verifications.length === 1 ? "" : "s"}</h3></div><span className="kyb-card-icon"><History size={20} /></span></div>
              {selected.verifications.length === 0 ? <p className="kyb-empty-inline">No verification events recorded yet.</p> : <ol className="kyb-timeline">{selected.verifications.map((entry) => <li key={entry.id}><span className="kyb-timeline-dot" /><div><div className="kyb-inline-meta"><strong>{entry.action.replace(/[_.]/g, " ")}</strong><span className={cn("status-badge", statusClass(entry.statusTo))}>{entry.statusTo}</span></div><small>{formatDateTime(entry.createdAt)}{entry.statusFrom ? ` · from ${entry.statusFrom}` : ""}</small>{entry.reason && <p className="kyb-small-note">{entry.reason}</p>}</div></li>)}</ol>}
            </section>

            <section className="kyb-card kyb-decision-card">
              <div className="kyb-card-head"><div><p className="eyebrow">ADMINISTRATIVE DECISION</p><h3>Review actions</h3><p>Current status: <strong>{selected.dealership.status}</strong>. {dealershipStatusHelp[selected.dealership.status]}</p></div><span className="kyb-card-icon"><ShieldCheck size={20} /></span></div>
              <div className="kyb-decision-actions">
                {selected.dealership.status === "Submitted" && <button type="button" className="button button-outline" onClick={() => act("review", { action: "review", id: selected.dealership.id }, "Case marked Under Review.")} disabled={Boolean(busy)}><Clock size={16} /> Start review</button>}
                {selected.dealership.status === "Submitted" && <button type="button" className="button button-ghost" onClick={() => act("expire", { action: "expire", id: selected.dealership.id, reason }, "Dealership marked Expired.")} disabled={Boolean(busy)}>Mark expired</button>}
                {selected.dealership.status === "Approved" && <button type="button" className="button button-ghost danger-text" onClick={() => act("expire", { action: "expire", id: selected.dealership.id, reason }, "Dealership marked Expired and seller verification removed.")} disabled={Boolean(busy)}>Mark expired</button>}
                {["Suspended", "Expired", "Rejected"].includes(selected.dealership.status) && <button type="button" className="button button-outline" onClick={() => act("reactivate", { action: "reactivate", id: selected.dealership.id, reason }, "Dealership reactivated.")} disabled={Boolean(busy)}>Reactivate case</button>}
              </div>

              <label className="field"><span>Reason / message to dealership</span><textarea className="textarea" rows={3} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder="Required (5-500 characters) for requesting information, rejection, and suspension. Also used for expiry/reactivation notes." /></label>
              <div className="kyb-decision-actions">
                {["Submitted", "Under Review", "More Information Required"].includes(selected.dealership.status) && <button type="button" className="button button-outline" onClick={requestInfo} disabled={Boolean(busy)}><AlertCircle size={16} /> {busy === "request-info" ? "Saving…" : "Request more information"}</button>}
                {["Submitted", "Under Review", "More Information Required"].includes(selected.dealership.status) && <button type="button" className="button button-ghost danger-text" onClick={reject} disabled={Boolean(busy)}><X size={16} /> {busy === "reject" ? "Saving…" : "Reject registration"}</button>}
                {["Submitted", "Under Review", "Approved", "More Information Required"].includes(selected.dealership.status) && <button type="button" className="button button-ghost danger-text" onClick={suspend} disabled={Boolean(busy)}>Suspend dealership</button>}
              </div>

              {["Submitted", "Under Review", "More Information Required"].includes(selected.dealership.status) && <div className="kyb-approval-box">
                <div className="kyb-approval-fields">
                  <label className="field"><span>Verification level</span><select className="select" value={verificationLevel} onChange={(event) => setVerificationLevel(event.target.value)}><option>Verified Dealership</option><option>Premium Verified Dealer</option></select></label>
                  <label className="field"><span>Identity review note (optional)</span><input className="input" value={decisionNote} onChange={(event) => setDecisionNote(event.target.value)} maxLength={400} placeholder="Evidence reviewed for representative identity" /></label>
                </div>
                <label className="checkbox-label"><input type="checkbox" checked={identityConfirmed} onChange={(event) => setIdentityConfirmed(event.target.checked)} /><span>I confirm the authorized representative&apos;s identity evidence and business documents were manually reviewed. This is an evidence-based administrative attestation, not an automated official government check.</span></label>
                {selected.missingDocuments.length > 0 && <div className="kyb-note warn"><AlertCircle size={16} /><span>Required documents are missing: <strong>{selected.missingDocuments.map(documentLabel).join(", ")}</strong>. Approval will be refused until they are uploaded.</span></div>}
                <button type="button" className="button button-primary" onClick={approve} disabled={Boolean(busy) || !identityConfirmed}><BadgeCheck size={16} /> {busy === "approve" ? "Approving…" : "Approve dealership"}</button>
              </div>}
            </section>
          </div> : <div className="kyb-card kyb-empty"><Building2 size={30} /><h3>Select a dealership case</h3><p>Choose a case from the list to review its documents, branches, and verification history.</p></div>}</div>
        </div>}
      </>}
    </DashboardShell>
  );
}
