"use client";

import type { DealershipWorkspace } from "@/lib/dealerships";

export type DealershipForm = {
  legalName: string; tradeName: string; tin: string; licenseNumber: string; legalForm: string;
  licenseIssueDate: string; licenseExpiryDate: string; issuingAuthority: string;
  region: string; city: string; subCity: string; address: string; businessPhone: string; businessEmail: string;
  representativeName: string; representativePhone: string; representativeEmail: string; representativePosition: string;
  authorizationConfirmed: boolean;
};

const legalForms = ["Sole proprietorship", "Private limited company (PLC)", "Share company (SC)", "General partnership", "Other"];
const ignoredWords = new Set(["plc", "sc", "llc", "ltd", "limited", "private", "pvt", "share", "company", "the", "and"]);
const nameWords = (value: string) => value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((word) => word.length > 1 && !ignoredWords.has(word));

/** The server repeats this check when the registration is submitted. */
export function namesDiffer(legalName: string, tradeName: string) {
  const legal = new Set(nameWords(legalName));
  const trade = nameWords(tradeName);
  return Boolean(legal.size && trade.length && !trade.some((word) => legal.has(word)));
}

export function dealershipForm(dealership?: DealershipWorkspace["dealership"], defaults: Partial<DealershipForm> = {}): DealershipForm {
  const text = (key: Exclude<keyof DealershipForm, "authorizationConfirmed">) => dealership?.[key] || defaults[key] || "";
  return {
    legalName: text("legalName"), tradeName: text("tradeName"), tin: text("tin"), licenseNumber: text("licenseNumber"), legalForm: text("legalForm"),
    licenseIssueDate: text("licenseIssueDate"), licenseExpiryDate: text("licenseExpiryDate"), issuingAuthority: text("issuingAuthority"),
    region: text("region"), city: text("city"), subCity: text("subCity"), address: text("address"), businessPhone: text("businessPhone"), businessEmail: text("businessEmail"),
    representativeName: text("representativeName"), representativePhone: text("representativePhone"), representativeEmail: text("representativeEmail"), representativePosition: text("representativePosition"),
    authorizationConfirmed: Boolean(dealership?.authorizationConfirmed),
  };
}

type Props = { form: DealershipForm; onChange: (form: DealershipForm) => void };

export function BusinessFields({ form, onChange }: Props) {
  const bind = (key: keyof DealershipForm) => ({ className: "input", value: String(form[key]), onChange: (event: React.ChangeEvent<HTMLInputElement>) => onChange({ ...form, [key]: event.target.value }) });
  return (
    <div className="wizard-fields two">
      <label className="field"><span>Registered business name</span><input {...bind("legalName")} required minLength={2} maxLength={160} /><small className="field-hint">As written on the trade certificate.</small></label>
      <label className="field"><span>Trade name</span><input {...bind("tradeName")} required minLength={2} maxLength={160} /><small className="field-hint">The name buyers know you by.</small></label>
      <label className="field"><span>TIN</span><input {...bind("tin")} required inputMode="numeric" maxLength={20} placeholder="10 digits" /></label>
      <label className="field"><span>Trade license number</span><input {...bind("licenseNumber")} required maxLength={40} /></label>
      <label className="field"><span>Legal form</span><select className="select" required value={form.legalForm} onChange={(event) => onChange({ ...form, legalForm: event.target.value })}><option value="">Choose one</option>{legalForms.map((name) => <option key={name}>{name}</option>)}</select></label>
      <label className="field"><span>Issuing authority</span><input {...bind("issuingAuthority")} required maxLength={160} placeholder="Addis Ababa Trade Bureau" /></label>
      <label className="field"><span>License issue date</span><input {...bind("licenseIssueDate")} type="date" required /></label>
      <label className="field"><span>License expiry date</span><input {...bind("licenseExpiryDate")} type="date" required min={form.licenseIssueDate || undefined} /></label>
      <label className="field"><span>Region</span><input {...bind("region")} required maxLength={100} placeholder="Addis Ababa" /></label>
      <label className="field"><span>City</span><input {...bind("city")} required maxLength={100} placeholder="Addis Ababa" /></label>
      <label className="field"><span>Sub-city or woreda (optional)</span><input {...bind("subCity")} maxLength={120} placeholder="Bole" /></label>
      <label className="field"><span>Business address</span><input {...bind("address")} required minLength={4} maxLength={300} placeholder="Street, building, landmark" /></label>
      <label className="field"><span>Business phone</span><input {...bind("businessPhone")} type="tel" required maxLength={30} placeholder="0911 123 456" /></label>
      <label className="field"><span>Business email</span><input {...bind("businessEmail")} type="email" required maxLength={254} /></label>
    </div>
  );
}

export function RepresentativeFields({ form, onChange }: Props) {
  const bind = (key: keyof DealershipForm) => ({ className: "input", value: String(form[key]), onChange: (event: React.ChangeEvent<HTMLInputElement>) => onChange({ ...form, [key]: event.target.value }) });
  return (
    <div className="wizard-fields two">
      <label className="field"><span>Representative&rsquo;s full name</span><input {...bind("representativeName")} required minLength={2} maxLength={120} /></label>
      <label className="field"><span>Position</span><input {...bind("representativePosition")} required maxLength={120} placeholder="General manager" /></label>
      <label className="field"><span>Representative&rsquo;s mobile</span><input {...bind("representativePhone")} type="tel" required maxLength={30} placeholder="0911 123 456" /></label>
      <label className="field"><span>Representative&rsquo;s email</span><input {...bind("representativeEmail")} type="email" required maxLength={254} /></label>
      <label className="checkbox-label wide"><input type="checkbox" required checked={form.authorizationConfirmed} onChange={(event) => onChange({ ...form, authorizationConfirmed: event.target.checked })} /><span>This person is authorized to act for the dealership. If their email differs from this account, an authorization letter is also needed.</span></label>
    </div>
  );
}

export function SubmitConsent({ form, consent, onConsent, nameConfirmed, onNameConfirmed }: { form: Pick<DealershipForm, "legalName" | "tradeName">; consent: boolean; onConsent: (value: boolean) => void; nameConfirmed: boolean; onNameConfirmed: (value: boolean) => void }) {
  return <>
    {namesDiffer(form.legalName, form.tradeName) && <label className="checkbox-label"><input type="checkbox" required checked={nameConfirmed} onChange={(event) => onNameConfirmed(event.target.checked)} /><span>&ldquo;{form.tradeName}&rdquo; is the trade name of &ldquo;{form.legalName}&rdquo;.</span></label>}
    <label className="checkbox-label"><input type="checkbox" required checked={consent} onChange={(event) => onConsent(event.target.checked)} /><span>CarMart may check this business, its documents, and its representative. False information can lead to rejection or suspension.</span></label>
  </>;
}
