"use client";

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { dealershipDocumentTypes, type DealershipDocumentType } from "@/lib/dealershipMeta";
import { BusinessFields, RepresentativeFields, SubmitConsent, dealershipForm, type DealershipForm } from "./DealershipFields";
import { SpecificationList } from "./SpecificationList";

type Uploads = Partial<Record<DealershipDocumentType, { id?: string; name?: string; error?: string; uploading?: boolean }>>;

const steps = [
  { short: "Business", title: "Business details", description: "Copy these from the trade license and TIN certificate." },
  { short: "Representative", title: "Authorized representative", description: "The person CarMart contacts about this dealership." },
  { short: "Documents", title: "Business documents", description: "PDF, JPG, or PNG, up to 4 MB each. Only you and CarMart staff can open them." },
  { short: "Review", title: "Check and submit", description: "CarMart staff compare these details with your documents." },
];
const message = (error: unknown, fallback: string) => error instanceof Error && !(error instanceof TypeError) ? error.message : fallback;

export function DealershipOnboarding({ defaultName, defaultEmail, defaultPhone, faydaConfigured }: { defaultName: string; defaultEmail: string; defaultPhone: string; faydaConfigured: boolean }) {
  const [step, setStep] = useState(1);
  const [reached, setReached] = useState(1);
  const [form, setFormState] = useState<DealershipForm>(() => dealershipForm(undefined, { representativeName: defaultName, representativeEmail: defaultEmail, representativePhone: defaultPhone }));
  const [uploads, setUploads] = useState<Uploads>({});
  const [consent, setConsent] = useState(false);
  const [nameConfirmed, setNameConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [fayda, setFayda] = useState({ nationalId: "", dateOfBirth: "", state: "idle", note: "" });
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => { if (!moved.current) return; window.scrollTo({ top: 0 }); heading.current?.focus({ preventScroll: true }); }, [step]);
  function goTo(next: number) { moved.current = true; setError(""); setStep(next); setReached((current) => Math.max(current, next)); }
  function setForm(next: DealershipForm) { setFormState(next); setSaved(false); }
  const missing = dealershipDocumentTypes.filter((doc) => doc.required && !uploads[doc.type]?.id);

  async function saveDraft() {
    const response = await fetch("/api/dealerships", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save", ...form }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "The details could not be saved.");
    setSaved(true);
  }

  async function uploadDocument(type: DealershipDocumentType, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 4_000_000) { setUploads((current) => ({ ...current, [type]: { ...current[type], error: "This file is larger than 4 MB." } })); return; }
    setUploads((current) => ({ ...current, [type]: { ...current[type], uploading: true, error: undefined } }));
    try {
      const body = new FormData();
      body.append("type", type);
      body.append("document", file);
      const response = await fetch("/api/dealerships/documents", { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The document could not be uploaded.");
      setUploads((current) => ({ ...current, [type]: { id: data.document.id, name: data.document.name } }));
    } catch (caught) { setUploads((current) => ({ ...current, [type]: { ...current[type], uploading: false, error: message(caught, "The document could not be uploaded.") } })); }
  }

  async function checkFayda() {
    if (!fayda.nationalId.trim() || form.representativeName.trim().length < 2) { setError("Enter the representative's name and Fayda number first."); return; }
    setError("");
    setFayda({ ...fayda, state: "sending" });
    try {
      const response = await fetch("/api/fayda/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nationalId: fayda.nationalId, fullName: form.representativeName, dateOfBirth: fayda.dateOfBirth || undefined }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The Fayda request could not be sent.");
      setFayda({ ...fayda, state: "sent", note: data.status === "Verified" ? "Fayda confirmed this identity." : "Sent to Fayda. You can continue while it is checked." });
    } catch (caught) { setFayda({ ...fayda, state: "idle" }); setError(message(caught, "The Fayda request could not be sent.")); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (step >= 3 && missing.length) { setError(`Still needed: ${missing.map((doc) => doc.label).join(", ")}.`); return; }
    setBusy(true);
    try {
      if (!saved) await saveDraft();
      if (step < 4) { goTo(step + 1); return; }
      const response = await fetch("/api/dealerships", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "submit", consent, nameConsistencyConfirmed: nameConfirmed }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The registration could not be submitted.");
      window.location.assign("/dealership");
    } catch (caught) { setError(message(caught, "CarMart could not be reached. Check your connection and try again.")); }
    finally { setBusy(false); }
  }

  const current = steps[step - 1];
  return (
    <div className="wizard-layout">
      <div>
        <div className="wizard-progress-label"><strong>{current.short}</strong><span>Step {step} of {steps.length}</span></div>
        <div className="wizard-progress"><span style={{ width: `${step / steps.length * 100}%` }} /></div>
        <ol className="wizard-steps">{steps.map((item, index) => <li key={item.short}><button type="button" aria-current={step === index + 1 ? "step" : undefined} disabled={index + 1 > reached || busy} onClick={() => goTo(index + 1)}><span>{index + 1}</span>{item.short}</button></li>)}</ol>
      </div>
      <form className="wizard-card" onSubmit={submit}>
        <div className="wizard-card-heading"><h2 ref={heading} tabIndex={-1}>{current.title}</h2><p>{current.description}</p></div>
        {step === 1 && <BusinessFields form={form} onChange={setForm} />}
        {step === 2 && <>
          <RepresentativeFields form={form} onChange={setForm} />
          {faydaConfigured && <fieldset className="fayda-fields"><legend>Fayda identity check (optional)</legend><div className="wizard-fields two"><label className="field"><span>Fayda number</span><input className="input" inputMode="numeric" maxLength={20} value={fayda.nationalId} onChange={(event) => setFayda({ ...fayda, nationalId: event.target.value })} /></label><label className="field"><span>Date of birth</span><input className="input" type="date" value={fayda.dateOfBirth} onChange={(event) => setFayda({ ...fayda, dateOfBirth: event.target.value })} /></label></div><button type="button" className="button button-outline" disabled={fayda.state !== "idle"} onClick={checkFayda}>{fayda.state === "sending" ? "Sending" : fayda.state === "sent" ? "Sent" : "Check with Fayda"}</button>{fayda.note && <p className="muted" role="status">{fayda.note}</p>}</fieldset>}
        </>}
        {step === 3 && <ul className="document-list">{dealershipDocumentTypes.map((doc) => {
          const state = uploads[doc.type];
          return <li key={doc.type}><div><h3>{doc.label}{!doc.required && <small> (optional)</small>}</h3><p>{state?.id ? `Uploaded: ${state.name}` : doc.help}</p>{state?.error && <p className="field-error" role="alert">{state.error}</p>}</div><label className="button button-outline button-small">{state?.uploading ? "Uploading" : state?.id ? "Replace" : "Choose file"}<input type="file" className="sr-only" accept="application/pdf,image/jpeg,image/png" aria-label={`${state?.id ? "Replace" : "Choose"} ${doc.label}`} disabled={state?.uploading || busy} onChange={(event) => uploadDocument(doc.type, event)} /></label></li>;
        })}</ul>}
        {step === 4 && <div className="review-stack">
          <h3>Business</h3><SpecificationList items={[["Registered name", form.legalName], ["Trade name", form.tradeName], ["TIN", form.tin], ["License number", form.licenseNumber], ["License expires", form.licenseExpiryDate], ["Legal form", form.legalForm], ["Issuing authority", form.issuingAuthority], ["Address", [form.address, form.subCity, form.city, form.region].filter(Boolean).join(", ")], ["Phone", form.businessPhone], ["Email", form.businessEmail]]} />
          <h3>Representative</h3><SpecificationList items={[["Name", form.representativeName], ["Position", form.representativePosition], ["Mobile", form.representativePhone], ["Email", form.representativeEmail]]} />
          <h3>Documents</h3><SpecificationList items={dealershipDocumentTypes.filter((doc) => doc.required || uploads[doc.type]?.id).map((doc) => [doc.label, uploads[doc.type]?.name || "Missing"])} />
          <SubmitConsent form={form} consent={consent} onConsent={setConsent} nameConfirmed={nameConfirmed} onNameConfirmed={setNameConfirmed} />
        </div>}
        {error && <p className="notice error wizard-error" role="alert">{error}</p>}
        <div className="wizard-nav">{step > 1 && <button type="button" className="button button-outline" disabled={busy} onClick={() => goTo(step - 1)}>Back</button>}<button type="submit" className="button button-primary" disabled={busy}>{busy ? "Saving" : step < 4 ? "Save and continue" : "Submit for verification"}</button></div>
        <p className="field-hint wizard-step-note">Each step saves to your account. You can come back later.</p>
      </form>
    </div>
  );
}
