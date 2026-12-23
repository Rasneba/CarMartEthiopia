"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, Building2, Check, CheckCircle2, Clock, FileText, ShieldCheck, Upload, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { dealershipDocumentTypes, type DealershipDocumentType } from "@/lib/dealershipMeta";
import { faydaConfigured } from "@/lib/fayda";

type FormState = {
  legalName: string; tradeName: string; tin: string; licenseNumber: string; legalForm: string;
  licenseIssueDate: string; licenseExpiryDate: string; issuingAuthority: string;
  region: string; city: string; subCity: string; address: string; businessPhone: string; businessEmail: string;
  representativeName: string; representativePhone: string; representativeEmail: string; representativePosition: string;
  representativeFaydaStatus: string; authorizationConfirmed: boolean;
};

type UploadState = Partial<Record<DealershipDocumentType, { id?: string; name?: string; error?: string; uploading?: boolean }>>;

const steps = [
  { short: "Business", title: "Business information", description: "Enter the registered business identity and trade license details.", icon: Building2 },
  { short: "Representative", title: "Authorized representative", description: "Identify the person authorized to act for the dealership.", icon: UserRound },
  { short: "Documents", title: "Business documents", description: "Upload clear PDF, JPG, or PNG files. Documents stay private.", icon: FileText },
  { short: "Review", title: "Review and submit", description: "Confirm accuracy, consent to verification, and submit for administrative review.", icon: ShieldCheck },
];

const legalForms = ["Sole proprietorship", "Private limited company (PLC)", "Share company (SC)", "General partnership", "Other"];

function namesConsistent(legalName: string, tradeName: string) {
  const ignored = new Set(["plc", "sc", "llc", "ltd", "limited", "private", "pvt", "share", "company", "the", "and"]);
  const tokens = (value: string) => value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((token) => token.length > 1 && !ignored.has(token));
  const a = new Set(tokens(legalName));
  const b = tokens(tradeName);
  if (!a.size || !b.length) return true;
  return b.some((token) => a.has(token));
}

export function DealershipOnboarding({ defaultName, defaultEmail, defaultPhone }: { defaultName: string; defaultEmail: string; defaultPhone: string }) {
  const [step, setStep] = useState(1);
  const [maxStep, setMaxStep] = useState(1);
  const [form, setForm] = useState<FormState>({
    legalName: "", tradeName: "", tin: "", licenseNumber: "", legalForm: "", licenseIssueDate: "", licenseExpiryDate: "", issuingAuthority: "",
    region: "", city: "", subCity: "", address: "", businessPhone: "", businessEmail: "",
    representativeName: defaultName, representativePhone: defaultPhone, representativeEmail: defaultEmail, representativePosition: "",
    representativeFaydaStatus: "Unverified", authorizationConfirmed: false,
  });
  const [uploads, setUploads] = useState<UploadState>({});
  const [consent, setConsent] = useState(false);
  const [nameConfirmed, setNameConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [faydaNationalId, setFaydaNationalId] = useState("");
  const [faydaDateOfBirth, setFaydaDateOfBirth] = useState("");
  const [faydaStatus, setFaydaStatus] = useState<"idle" | "verifying" | "pending" | "verified" | "rejected">("idle");
  const [faydaNote, setFaydaNote] = useState("");

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  function payload() {
    return { action: "save", ...form };
  }

  async function saveDraft() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/dealerships", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload()) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The dealership details could not be saved.");
      setSaved(true);
      return data;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The dealership details could not be saved.");
      return null;
    } finally { setBusy(false); }
  }

  async function next() {
    setError("");
    if (step === 1) {
      if (form.legalName.trim().length < 2) { setError("Enter the registered business name."); return; }
      const result = await saveDraft();
      if (!result) return;
    } else if (step === 2) {
      if (form.representativeName.trim().length < 2) { setError("Enter the authorized representative's full name."); return; }
      const result = await saveDraft();
      if (!result) return;
    } else if (step === 3) {
      const missing = dealershipDocumentTypes.filter((doc) => doc.required && !uploads[doc.type]?.id);
      if (missing.length) { setError(`Upload the required documents: ${missing.map((doc) => doc.label).join(", ")}.`); return; }
    }
    const target = Math.min(4, step + 1);
    setStep(target);
    setMaxStep((current) => Math.max(current, target));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function previous() {
    setError("");
    setStep((current) => Math.max(1, current - 1));
  }

  async function uploadDocument(type: DealershipDocumentType, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 4_000_000) { setUploads((current) => ({ ...current, [type]: { ...current[type], error: "File must be 4 MB or smaller." } })); return; }
    setUploads((current) => ({ ...current, [type]: { ...current[type], uploading: true, error: undefined } }));
    try {
      if (!saved) {
        const draft = await saveDraft();
        if (!draft) throw new Error("Save the business information first.");
      }
      const body = new FormData();
      body.append("type", type);
      body.append("document", file);
      const response = await fetch("/api/dealerships/documents", { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The document could not be uploaded.");
      setUploads((current) => ({ ...current, [type]: { id: data.document.id, name: data.document.name, uploading: false } }));
    } catch (caught) {
      setUploads((current) => ({ ...current, [type]: { uploading: false, error: caught instanceof Error ? caught.message : "Upload failed." } }));
    }
  }

  async function initiateFayda() {
    setError("");
    if (!faydaNationalId) { setError("Enter the Fayda national ID."); return; }
    if (!form.representativeName) { setError("Enter the representative's full name first."); return; }
    setFaydaStatus("verifying");
    try {
      const response = await fetch("/api/fayda/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nationalId: faydaNationalId, fullName: form.representativeName, dateOfBirth: faydaDateOfBirth || undefined }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Fayda verification request could not be started.");
      setFaydaStatus(data.status === "Verified" ? "verified" : "pending");
      setFaydaNote(data.note || "Fayda verification submitted. Awaiting administrative review.");
      await saveDraft();
    } catch (caught) {
      setFaydaStatus("rejected");
      setError(caught instanceof Error ? caught.message : "Fayda verification request failed.");
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!consent) { setError("Consent to business verification is required."); return; }
    const missing = dealershipDocumentTypes.filter((doc) => doc.required && !uploads[doc.type]?.id);
    if (missing.length) { setError(`Upload the required documents: ${missing.map((doc) => doc.label).join(", ")}.`); return; }
    setBusy(true);
    try {
      if (!saved) {
        const draft = await saveDraft();
        if (!draft) return;
      }
      const response = await fetch("/api/dealerships", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "submit", consent, nameConsistencyConfirmed: nameConfirmed }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The dealership registration could not be submitted.");
      window.location.assign("/dealership");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The dealership registration could not be submitted.");
    } finally { setBusy(false); }
  }

  const mismatch = Boolean(form.legalName.trim() && form.tradeName.trim() && !namesConsistent(form.legalName, form.tradeName));

  return (
    <div className="wizard-shell kyb-shell">
      <div className="wizard-progress-card">
        <div className="wizard-progress-top"><div><span>DEALERSHIP KYB</span><strong>Step {step} of {steps.length}</strong></div><span>{Math.round(step / steps.length * 100)}% complete</span></div>
        <div className="wizard-progress-track"><span style={{ width: `${step / steps.length * 100}%` }} /></div>
        <ol className="wizard-stepper kyb-stepper">{steps.map((item, index) => <li key={item.short}><button type="button" className={cn(step === index + 1 && "active", step > index + 1 && "complete")} disabled={index + 1 > maxStep} onClick={() => { if (index + 1 <= maxStep) setStep(index + 1); }}><span>{step > index + 1 ? <Check size={14} /> : index + 1}</span><small>{item.short}</small></button></li>)}</ol>
      </div>

      <form className="wizard-card" onSubmit={submit}>
        {(() => { const Icon = steps[step - 1].icon; return <div className="wizard-card-heading"><span><Icon size={23} /></span><div><p className="eyebrow">STEP {step} · ETHIOPIAN DEALERSHIP VERIFICATION</p><h2>{steps[step - 1].title}</h2><p>{steps[step - 1].description}</p></div></div>; })()}

        {error && <div className="wizard-error" role="alert"><AlertCircle size={18} /><span>{error}</span></div>}

        {step === 1 && <div className="wizard-step-content form-grid kyb-form-grid">
          <label className="field"><span>Registered business name *</span><input className="input" value={form.legalName} onChange={(event) => update("legalName", event.target.value)} required maxLength={160} placeholder="As shown on the trade certificate" /></label>
          <label className="field"><span>Commercial / trade name *</span><input className="input" value={form.tradeName} onChange={(event) => update("tradeName", event.target.value)} maxLength={160} placeholder="Name customers know your dealership by" /></label>
          <label className="field"><span>TIN number *</span><input className="input" value={form.tin} onChange={(event) => update("tin", event.target.value)} inputMode="numeric" maxLength={20} placeholder="10-digit Taxpayer Identification Number" /></label>
          <label className="field"><span>Trade license number *</span><input className="input" value={form.licenseNumber} onChange={(event) => update("licenseNumber", event.target.value)} maxLength={40} placeholder="License number from the issuing authority" /></label>
          <label className="field"><span>Business legal form *</span><select className="select" value={form.legalForm} onChange={(event) => update("legalForm", event.target.value)}><option value="">Select legal form</option>{legalForms.map((formName) => <option key={formName}>{formName}</option>)}</select></label>
          <label className="field"><span>Issuing authority *</span><input className="input" value={form.issuingAuthority} onChange={(event) => update("issuingAuthority", event.target.value)} maxLength={160} placeholder="e.g. Addis Ababa Trade Bureau" /></label>
          <label className="field"><span>License issue date *</span><input className="input" type="date" value={form.licenseIssueDate} onChange={(event) => update("licenseIssueDate", event.target.value)} /></label>
          <label className="field"><span>License expiry date *</span><input className="input" type="date" value={form.licenseExpiryDate} onChange={(event) => update("licenseExpiryDate", event.target.value)} /></label>
          <label className="field"><span>Region *</span><input className="input" value={form.region} onChange={(event) => update("region", event.target.value)} maxLength={100} placeholder="e.g. Addis Ababa" /></label>
          <label className="field"><span>City *</span><input className="input" value={form.city} onChange={(event) => update("city", event.target.value)} maxLength={100} placeholder="e.g. Addis Ababa" /></label>
          <label className="field"><span>Sub-city / woreda</span><input className="input" value={form.subCity} onChange={(event) => update("subCity", event.target.value)} maxLength={120} placeholder="e.g. Bole" /></label>
          <label className="field"><span>Business phone *</span><input className="input" type="tel" value={form.businessPhone} onChange={(event) => update("businessPhone", event.target.value)} maxLength={30} placeholder="0911 123 456" /></label>
          <label className="field"><span>Business email *</span><input className="input" type="email" value={form.businessEmail} onChange={(event) => update("businessEmail", event.target.value)} maxLength={254} placeholder="sales@dealership.et" /></label>
          <label className="field kyb-field-wide"><span>Physical business address *</span><textarea className="textarea" rows={2} value={form.address} onChange={(event) => update("address", event.target.value)} maxLength={300} placeholder="Street, building, landmark" /></label>
          <p className="filter-privacy-note kyb-field-wide">Format validation checks TIN and license structure only. Verification is completed by marketplace administrators using the submitted evidence and available official sources.</p>
        </div>}

        {step === 2 && <div className="wizard-step-content form-grid kyb-form-grid">
          <label className="field"><span>Representative full legal name *</span><input className="input" value={form.representativeName} onChange={(event) => update("representativeName", event.target.value)} maxLength={120} required /></label>
          <label className="field"><span>Position in the company *</span><input className="input" value={form.representativePosition} onChange={(event) => update("representativePosition", event.target.value)} maxLength={120} placeholder="e.g. Managing Director" /></label>
          <label className="field"><span>Representative mobile number *</span><input className="input" type="tel" value={form.representativePhone} onChange={(event) => update("representativePhone", event.target.value)} maxLength={30} placeholder="0911 123 456" /></label>
          <label className="field"><span>Representative email *</span><input className="input" type="email" value={form.representativeEmail} onChange={(event) => update("representativeEmail", event.target.value)} maxLength={254} /></label>
          {faydaConfigured() && <div className="kyb-field-wide">
            <label className="field"><span>Fayda national ID *</span><input className="input" value={faydaNationalId} onChange={(event) => setFaydaNationalId(event.target.value)} maxLength={20} placeholder="Fayda ID number" /></label>
            <label className="field"><span>Date of birth</span><input className="input" type="date" value={faydaDateOfBirth} onChange={(event) => setFaydaDateOfBirth(event.target.value)} /></label>
            <div className="field kyb-field-wide"><button type="button" className="button button-primary" onClick={initiateFayda} disabled={faydaStatus === "verifying" || busy}>{faydaStatus === "verifying" ? "Verifying with Fayda…" : faydaStatus === "verified" ? <><CheckCircle2 size={15} /> Verified</> : <><ShieldCheck size={15} /> Verify with Fayda</>}</button>{faydaNote && <p className="filter-privacy-note">{faydaNote}</p>}</div>
            <small>Official Fayda identity verification is completed through the authorized verification service or administrative review. This form does not claim official verification.</small>
          </div>}
          {!faydaConfigured() && <div className="kyb-field-wide">
            <label className="field"><span>Fayda identity status</span><select className="select" value={form.representativeFaydaStatus} onChange={(event) => update("representativeFaydaStatus", event.target.value)}><option value="Unverified">Not started</option><option value="Pending">Fayda details submitted for review</option></select><small>Official Fayda verification is completed during administrative review or through an authorized verification service. This form does not claim official verification.</small></label>
          </div>}
          <label className="checkbox-label kyb-field-wide"><input type="checkbox" checked={form.authorizationConfirmed} onChange={(event) => update("authorizationConfirmed", event.target.checked)} /><span>I confirm this person is authorized to represent the dealership and act on its behalf. An authorization document is required if the representative is not the account owner.</span></label>
          <p className="filter-privacy-note kyb-field-wide">Upload the authorization letter in the next step when the representative is not the account owner.</p>
        </div>}

        {step === 3 && <div className="wizard-step-content">
          <div className="kyb-doc-grid">{dealershipDocumentTypes.map((doc) => {
            const state = uploads[doc.type];
            return <article className={cn("kyb-doc-card", state?.id && "uploaded")} key={doc.type}>
              <div className="kyb-doc-head"><span><FileText size={20} /></span><div><h3>{doc.label}{doc.required ? " *" : ""}</h3><p>{doc.help}</p></div></div>
              {state?.id ? <div className="kyb-doc-done"><CheckCircle2 size={17} /><span><strong>{state.name}</strong><small>Stored privately · awaiting review</small></span></div> : <>
                <label className="button button-outline button-small kyb-upload-button"><Upload size={15} />{state?.uploading ? "Uploading…" : "Choose file"}<input type="file" accept="application/pdf,image/jpeg,image/png" onChange={(event) => uploadDocument(doc.type, event)} disabled={state?.uploading} hidden /></label>
                {state?.error && <p className="field-error" role="alert">{state.error}</p>}
              </>}
            </article>;
          })}</div>
          <p className="filter-privacy-note">PDF, JPG, and PNG up to 4 MB each. Documents are stored privately and served only through authorized, expiring links. They are never shown publicly.</p>
        </div>}

        {step === 4 && <div className="wizard-step-content">
          <div className="kyb-review-grid">
            <section className="kyb-review-card"><h3>Business information</h3><dl><div><dt>Registered name</dt><dd>{form.legalName || "—"}</dd></div><div><dt>Trade name</dt><dd>{form.tradeName || "—"}</dd></div><div><dt>TIN</dt><dd>{form.tin || "—"}</dd></div><div><dt>License number</dt><dd>{form.licenseNumber || "—"}</dd></div><div><dt>Legal form</dt><dd>{form.legalForm || "—"}</dd></div><div><dt>License expiry</dt><dd>{form.licenseExpiryDate || "—"}</dd></div><div><dt>Issuing authority</dt><dd>{form.issuingAuthority || "—"}</dd></div><div><dt>Location</dt><dd>{[form.subCity, form.city, form.region].filter(Boolean).join(", ") || "—"}</dd></div><div><dt>Address</dt><dd>{form.address || "—"}</dd></div><div><dt>Business contact</dt><dd>{form.businessPhone || "—"} · {form.businessEmail || "—"}</dd></div></dl></section>
            <section className="kyb-review-card"><h3>Authorized representative</h3><dl><div><dt>Full name</dt><dd>{form.representativeName || "—"}</dd></div><div><dt>Position</dt><dd>{form.representativePosition || "—"}</dd></div><div><dt>Mobile</dt><dd>{form.representativePhone || "—"}</dd></div><div><dt>Email</dt><dd>{form.representativeEmail || "—"}</dd></div><div><dt>Fayda status</dt><dd>{form.representativeFaydaStatus}</dd></div><div><dt>Authorization</dt><dd>{form.authorizationConfirmed ? "Confirmed" : "Not confirmed"}</dd></div></dl></section>
          </div>
          <section className="kyb-review-card"><h3>Uploaded documents</h3><div className="kyb-review-docs">{dealershipDocumentTypes.map((doc) => <div key={doc.type}><span className={cn("kyb-dot", uploads[doc.type]?.id && "ok")} /> <strong>{doc.label}</strong><small>{uploads[doc.type]?.id ? uploads[doc.type]?.name : doc.required ? "Missing — required" : "Not provided"}</small></div>)}</div></section>
          {mismatch && <label className="checkbox-label kyb-consent"><input type="checkbox" checked={nameConfirmed} onChange={(event) => setNameConfirmed(event.target.checked)} /><span>I confirm the trade name is consistently associated with the registered business name “{form.legalName}”.</span></label>}
          <label className="checkbox-label kyb-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>I consent to CarMart Ethiopia verifying this dealership&apos;s business identity, documents, and authorized representative. I understand that false information may result in rejection or suspension.</span></label>
          <p className="filter-privacy-note"><ShieldCheck size={15} /> Verification is an evidence-based administrative review. TIN and license format checks alone do not confirm official government registration.</p>
        </div>}

        <div className="wizard-navigation kyb-nav">
          {step > 1 ? <button type="button" className="button button-ghost" onClick={previous} disabled={busy}><ArrowLeft size={17} /> Back</button> : <Link href="/account" className="button button-ghost"><ArrowLeft size={17} /> Account</Link>}
          {step < 4 ? <button type="button" className="button button-primary" onClick={next} disabled={busy}>{busy ? "Saving…" : "Save and continue"}<ArrowRight size={17} /></button> : <button type="submit" className="button button-primary" disabled={busy}>{busy ? "Submitting…" : "Submit for verification"}<ShieldCheck size={17} /></button>}
        </div>
        <p className="wizard-demo-footer"><Clock size={13} /> Drafts are saved to your dealership account. You can sign out and continue later.</p>
      </form>
    </div>
  );
}
