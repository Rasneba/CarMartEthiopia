"use client";

import { FormEvent, useState } from "react";
import { CheckCircle2, MessageCircle, Phone, Send } from "lucide-react";
import { formatPrice, vehicleTitle, type Vehicle } from "@/lib/vehicles";
import { cn } from "@/lib/utils";
import { MobileSheet } from "./MobileSheet";

/** Call and WhatsApp appear only when the seller published a number. A private seller is reached through an inquiry. */
export function ContactActions({ vehicle, className }: { vehicle: Vehicle; className?: string }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const title = vehicleTitle(vehicle);
  const message = `Hello, I am interested in the ${title} listed at ${vehicle.priceOnRequest ? "price on request" : formatPrice(vehicle.price)}. Is it still available?`;
  const { phone, whatsapp } = vehicle.seller;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/inquiries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vehicleId: vehicle.id, name: form.get("name"), contact: form.get("contact"), message: form.get("message"), website: form.get("website") }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your message could not be sent. Please try again.");
      setReference(data.reference);
      setStatus("success");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your message could not be sent. Please try again.");
      setStatus("error");
    }
  }

  return (
    <>
      <div className={cn("contact-actions", className)}>
        {phone && <a className="button button-primary" href={`tel:${phone.replace(/\s/g, "")}`}><Phone size={18} aria-hidden="true" />Call</a>}
        {whatsapp && <a className="button button-outline" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden="true" />WhatsApp</a>}
        <button type="button" className={cn("button", phone ? "button-outline" : "button-primary")} onClick={() => { setOpen(true); setStatus("idle"); setError(""); }}><Send size={17} aria-hidden="true" />{phone ? "Message" : "Message the seller"}</button>
      </div>
      <MobileSheet open={open} onClose={() => setOpen(false)} title={status === "success" ? "Message sent" : "Message the seller"} className="inquiry-sheet" footer={status === "success" ? <button type="button" className="button button-dark" onClick={() => setOpen(false)}>Done</button> : <button type="submit" form="inquiry-form" className="button button-primary" disabled={status === "sending"}>{status === "sending" ? "Sending" : "Send message"}</button>}>
        {status === "success" ? <div className="inquiry-success" role="status"><CheckCircle2 size={36} aria-hidden="true" /><p>The seller can now see your message about the {title}. Your reference is <strong>{reference}</strong>.</p><p className="muted">The seller replies to the phone number or email you gave. If you were signed in, any reply saved on CarMart also appears in your account.</p></div> : <form id="inquiry-form" className="inquiry-form" onSubmit={submit}>
          <p className="muted">About the {title}. Only the seller and CarMart staff can see this message.</p>
          <label className="field"><span>Your name</span><input className="input" name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
          <label className="field"><span>Phone or email</span><input className="input" name="contact" autoComplete="tel" required minLength={5} maxLength={120} placeholder="0911 123 456" /></label>
          <label className="field"><span>Message</span><textarea className="textarea" name="message" required minLength={10} maxLength={1200} defaultValue={message} rows={5} /></label>
          <label className="honeypot" aria-hidden="true">Website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
          {status === "error" && <p className="field-error" role="alert">{error}</p>}
        </form>}
      </MobileSheet>
    </>
  );
}
