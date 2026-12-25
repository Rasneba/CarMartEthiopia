"use client";

import { FormEvent, useState } from "react";

type Kind = "individual_seller" | "dealer";

/** Lets a buyer, including anyone who joined with Google, start selling without a second account. */
export function AccountUpgrade({ hasPhone, only }: { hasPhone: boolean; only?: Kind }) {
  const [kind, setKind] = useState<Kind>(only || "individual_seller");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/account/upgrade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountType: kind, phone: new FormData(event.currentTarget).get("phone") || undefined }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your account could not be changed.");
      window.location.assign(kind === "dealer" ? "/dealership" : "/sell");
    } catch (caught) {
      setError(caught instanceof Error && !(caught instanceof TypeError) ? caught.message : "CarMart could not be reached. Check your connection and try again.");
      setSaving(false);
    }
  }

  return (
    <form className="auth-form account-upgrade" onSubmit={submit}>
      {!only && <fieldset className="choice-list"><legend>How will you sell?</legend>
        <label className="choice"><input type="radio" name="kind" checked={kind === "individual_seller"} onChange={() => setKind("individual_seller")} /><span><strong>As a private seller</strong><small>List your own car.</small></span></label>
        <label className="choice"><input type="radio" name="kind" checked={kind === "dealer"} onChange={() => setKind("dealer")} /><span><strong>As a dealership</strong><small>You need a TIN and a trade license.</small></span></label>
      </fieldset>}
      {!hasPhone && <label className="field"><span>Mobile number</span><input className="input" type="tel" name="phone" autoComplete="tel" inputMode="tel" required placeholder="0911 123 456" /><small className="field-hint">CarMart uses it to reach you about your listing.</small></label>}
      {error && <p className="field-error" role="alert">{error}</p>}
      <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Please wait" : kind === "dealer" ? "Continue as a dealership" : "Continue as a private seller"}</button>
    </form>
  );
}
