"use client";

import { FormEvent, useState } from "react";
import { CheckCircle2, MessageCircle, Phone, Send } from "lucide-react";
import type { Vehicle } from "@/lib/vehicles";
import { CONTACT } from "@/lib/contact";
import { cn } from "@/lib/utils";
import { MobileSheet } from "./MobileSheet";

export function ContactActions({ vehicle, className }: { vehicle: Vehicle; className?: string }) {
  const [open, setOpen] = useState(false);
  const [followUp, setFollowUp] = useState<"Call" | "WhatsApp" | "General">("General");
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const name = `${vehicle.brand} ${vehicle.model}`;
  const sellerWhatsapp = vehicle.seller.whatsapp ? `https://wa.me/${vehicle.seller.whatsapp}` : CONTACT.whatsappUrl;
  const sellerPhone = vehicle.seller.phone || CONTACT.phoneDisplay;
  const sellerPhoneHref = vehicle.seller.phone ? `tel:${vehicle.seller.phone}` : CONTACT.phoneHref;
  const baseMessage = `Hello, I am interested in the ${vehicle.year} ${name} listed at ${vehicle.priceOnRequest ? "price on request" : `ETB ${vehicle.price.toLocaleString("en-US")}`}. Is it still available?`;
  const message = followUp === "General" ? baseMessage : `${baseMessage}\n\nI would prefer ${followUp === "Call" ? "a phone call" : "a WhatsApp follow-up"} after the seller reviews this saved inquiry.`;

  function openInquiry(method: "Call" | "WhatsApp" | "General") {
    setFollowUp(method);
    setOpen(true);
    setStatus("idle");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/inquiries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vehicleId: vehicle.id, name: form.get("name"), contact: form.get("contact"), message: form.get("message"), website: form.get("website") }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "We could not save this inquiry.");
      setReference(data.reference);
      setStatus("success");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      setStatus("error");
    }
  }

  return (
    <>
      <div className={cn("contact-actions", className)}>
        <button type="button" className="contact-action" onClick={() => openInquiry("Call")}><Phone size={19} /><span>Call request</span></button>
        <button type="button" className="contact-action whatsapp-action" onClick={() => openInquiry("WhatsApp")}><MessageCircle size={19} /><span>WhatsApp request</span></button>
        <button type="button" className="contact-action inquiry-action" onClick={() => openInquiry("General")}><Send size={18} /><span>Send inquiry</span></button>
      </div>
      <MobileSheet open={open} onClose={() => setOpen(false)} title="Ask the seller" eyebrow={name.toUpperCase()} className="inquiry-sheet" footer={status === "success" ? <button type="button" className="button button-primary sheet-success-done" onClick={() => setOpen(false)}>Done</button> : <button type="submit" form="inquiry-form" className="button button-primary sheet-inquiry-submit" disabled={status === "sending"}>{status === "sending" ? "Sending…" : "Send inquiry"}<Send size={17} /></button>}>
        <div className="demo-notice">Prefer direct contact? <a href={sellerWhatsapp} target="_blank" rel="noreferrer">WhatsApp {sellerPhone}</a> · <a href={sellerPhoneHref}>Call {sellerPhone}</a> · <a href={CONTACT.telegramUrl} target="_blank" rel="noreferrer">Telegram {CONTACT.telegramHandle}</a> · <a href={CONTACT.instagramUrl} target="_blank" rel="noreferrer">Instagram {CONTACT.instagramHandle}</a></div>
        {status === "success" ? <div className="inquiry-success" role="status"><CheckCircle2 size={44} /><h3>Inquiry sent</h3><p>Your inquiry has been received. Reference: <strong>{reference}</strong>.</p><div className="demo-notice">Your contact details are shared privately with authorized seller/moderator users. You can also reach CarMart Ethiopia directly using the links above.</div></div> : <form id="inquiry-form" className="inquiry-form" onSubmit={submit}>
          <div className="demo-notice">Your contact details are shared privately with the seller and moderators. No public message is posted.</div>
          <label className="field"><span>Your name</span><input className="input" name="name" autoComplete="name" required minLength={2} maxLength={80} placeholder="Full name" /></label>
          <label className="field"><span>Phone or email</span><input className="input" name="contact" autoComplete="email" required minLength={5} maxLength={120} placeholder="How the seller can reach you" /></label>
          <label className="field"><span>Message</span><textarea key={followUp} className="textarea" name="message" required minLength={10} maxLength={1200} defaultValue={message} rows={5} /></label>
          <label className="honeypot" aria-hidden="true">Website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
          <label className="checkbox-label"><input type="checkbox" required /><span>I confirm this is a genuine vehicle inquiry.</span></label>
          {status === "error" && <p className="field-error" role="alert">{error}</p>}
        </form>}
      </MobileSheet>
    </>
  );
}
