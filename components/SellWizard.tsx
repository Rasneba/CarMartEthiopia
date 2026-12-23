"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, Camera, Car, Check, CheckCircle2, Clock, DollarSign, FileText, Gauge, Images, Send, Settings, ShieldCheck, Star, Trash2, UserRound } from "lucide-react";
import { brands, locations, modelsByBrand } from "@/lib/vehicles";
import { cn } from "@/lib/utils";
import { SearchableSelect } from "./SearchableSelect";
import { clearDraftPhotos, compressPhoto, loadDraftPhotos, syncDraftPhotos, type StoredDraftPhoto } from "@/lib/photoDraft";

type FormState = {
  brand: string; model: string; year: string; mileage: string; type: string; condition: string;
  transmission: string; fuel: string; drivetrain: string; engine: string; color: string; seats: string;
  description: string; features: string; price: string; priceOnRequest: boolean; trim: string; interiorColor: string; priceUsd: string;
  importStatus: string; registrationStatus: string; ownershipEvidence: string; inspectionDocuments: string;
  location: string; sellerName: string; phone: string; email: string; sellerType: string; contactAuthorized: boolean;
};
type Photo = StoredDraftPhoto & { url: string; progress: number; status: "preparing" | "ready" | "error"; error?: string };
type SaveStatus = "idle" | "saving" | "saved" | "error";

const DRAFT_KEY = "carmart-private-listing-draft-v1";
const initialForm: FormState = { brand: "", model: "", year: "", mileage: "", type: "SUV", condition: "Used", transmission: "Automatic", fuel: "Petrol", drivetrain: "", engine: "", color: "", seats: "5", description: "", features: "", price: "", priceOnRequest: false, trim: "", interiorColor: "", priceUsd: "", importStatus: "", registrationStatus: "", ownershipEvidence: "", inspectionDocuments: "", location: "", sellerName: "", phone: "", email: "", sellerType: "Private seller", contactAuthorized: false };
const steps = [
  { short: "Vehicle", title: "Choose your vehicle", description: "Start with the brand and model. You can refine the details next.", icon: Car },
  { short: "Mileage", title: "Year and mileage", description: "Accurate basics help buyers understand the vehicle at a glance.", icon: Gauge },
  { short: "Details", title: "Technical specifications", description: "Tell buyers what makes your vehicle unique.", icon: Settings },
  { short: "Price", title: "Set your price", description: "Enter a clear price in Ethiopian Birr and choose the vehicle location.", icon: DollarSign },
  { short: "Photos", title: "Add exceptional photographs", description: "Add up to eight images. Large photos are compressed on your device.", icon: Camera },
  { short: "Seller", title: "Seller details", description: "Share your details only with the authorization you choose.", icon: UserRound },
  { short: "Review", title: "Review your listing", description: "Check every detail before continuing to the final submission step.", icon: FileText },
  { short: "Submit", title: "Submit your listing", description: "Confirm accuracy and securely save your listing and photos.", icon: Send },
];

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function SellWizard({ canSubmit, initialSellerName = "", initialEmail = "" }: { canSubmit: boolean; initialSellerName?: string; initialEmail?: string }) {
  function freshForm(): FormState { return { ...initialForm, sellerName: initialSellerName, email: initialEmail }; }
  const [form, setForm] = useState<FormState>(freshForm);
  const [step, setStep] = useState(1);
  const [maxStep, setMaxStep] = useState(1);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [coverId, setCoverId] = useState("");
  const [error, setError] = useState("");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [hydrated, setHydrated] = useState(false);
  const [restoreWarning, setRestoreWarning] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitProgress, setSubmitProgress] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [reference, setReference] = useState("");
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const photosRef = useRef<Photo[]>([]);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  photosRef.current = photos;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  }

  useEffect(() => {
    let active = true;
    async function restore() {
      let saved: { form?: Partial<FormState>; step?: number; maxStep?: number; coverId?: string; photos?: Array<{ id: string; status?: string; position?: number }> } | null = null;
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (raw) saved = JSON.parse(raw);
        if (saved?.form && active) {
          setForm({ ...freshForm(), ...saved.form });
          setStep(Math.min(8, Math.max(1, saved.step || 1)));
          setMaxStep(Math.min(8, Math.max(1, saved.maxStep || saved.step || 1)));
          setCoverId(saved.coverId || "");
        }
      } catch { if (active) setRestoreWarning("The saved draft could not be read. You can start a fresh listing."); }
      try {
        const records = await loadDraftPhotos();
        if (!active) return;
        const savedOrder = new Map((saved?.photos || []).map((photo, index) => [photo.id, photo.position ?? index]));
        const restored = records.filter((record) => record.blob instanceof Blob).sort((a, b) => (a.position ?? savedOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (b.position ?? savedOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER)).map((record) => ({ ...record, url: URL.createObjectURL(record.blob), progress: 100, status: "ready" as const }));
        setPhotos(restored);
        setCoverId((current) => restored.some((photo) => photo.id === current) ? current : restored[0]?.id || "");
        if (saved?.photos && saved.photos.length > restored.length && active) setRestoreWarning("Some photos were interrupted and need to be selected again. Your written draft is restored.");
      } catch { if (active) setRestoreWarning("Photo recovery is unavailable in this browser. Your written draft is still saved."); }
      finally { if (active) setHydrated(true); }
    }
    restore();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setSaveStatus("saving");
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ form, step, maxStep, coverId, photos: photos.map(({ id, name, type, size, status, position }) => ({ id, name, type, size, status, position })) }));
        const ready = photos.filter((photo) => photo.status === "ready").map(({ id, blob, name, type, size, position }) => ({ id, blob, name, type, size, position }));
        syncDraftPhotos(ready).then(() => setSaveStatus("saved")).catch(() => setSaveStatus("error"));
      } catch { setSaveStatus("error"); }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [form, step, maxStep, coverId, photos, hydrated]);

  useEffect(() => () => {
    xhrRef.current?.abort();
    photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url));
  }, []);

  function validate(currentStep: number) {
    if (currentStep === 1 && (!form.brand || !form.model)) return "Select both a brand and a model to continue.";
    const year = Number(form.year);
    if (currentStep === 2 && (!year || year < 1990 || year > new Date().getFullYear() + 1)) return `Enter a year between 1990 and ${new Date().getFullYear() + 1}.`;
    if (currentStep === 2 && (form.mileage === "" || Number(form.mileage) < 0)) return "Enter the current mileage in kilometers.";
    if (currentStep === 3 && (!form.drivetrain || !form.engine.trim() || !form.color.trim() || !form.seats)) return "Complete the drivetrain, engine, color, and seat fields.";
    if (currentStep === 3 && form.description.trim().length < 20) return "Add a description of at least 20 characters.";
    if (currentStep === 4 && !form.priceOnRequest && (!form.price || Number(form.price) < 1000)) return "Enter a valid price of at least ETB 1,000, or select price on request.";
    if (currentStep === 4 && !form.location) return "Select the vehicle location.";
    if (currentStep === 5 && photos.length === 0) return "Add at least one vehicle photograph.";
    if (currentStep === 5 && photos.length > 8) return "Remove photos so the listing has no more than eight.";
    if (currentStep === 5 && photos.some((photo) => photo.status === "preparing")) return "Wait for your photos to finish preparing.";
    if (currentStep === 5 && photos.some((photo) => photo.status === "error")) return "Remove any photos marked with an error before continuing.";
    if (currentStep === 5 && photos.reduce((total, photo) => total + photo.size, 0) > 4_000_000) return "Compressed photos must total 4 MB or less. Remove a photo or choose smaller images.";
    if (currentStep === 6 && form.sellerName.trim().length < 2) return "Enter the seller's full name or dealership name.";
    if (currentStep === 6 && form.phone.replace(/\D/g, "").length < 7) return "Enter a valid phone number with at least 7 digits.";
    if (currentStep === 6 && !/^\S+@\S+\.\S+$/.test(form.email)) return "Enter a valid email address.";
    if (currentStep === 6 && !form.contactAuthorized) return "Confirm your contact-sharing authorization before continuing.";
    return "";
  }

  function scrollToCard() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("wizard-card")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }

  function next(event?: FormEvent) {
    event?.preventDefault();
    const validation = validate(step);
    if (validation) { setError(validation); return; }
    setError("");
    const nextStep = Math.min(8, step + 1);
    setStep(nextStep);
    setMaxStep((current) => Math.max(current, nextStep));
    window.setTimeout(scrollToCard, 30);
  }

  function previous() {
    setError("");
    setStep((current) => Math.max(1, current - 1));
    window.setTimeout(scrollToCard, 30);
  }

  async function prepareFiles(files: File[]) {
    const available = Math.max(0, 8 - photosRef.current.length);
    if (!files.length) return;
    if (files.length > available) { setError(`You can add up to eight photos. ${available} more ${available === 1 ? "slot is" : "slots are"} available.`); return; }
    setError("");
    let nextPosition = photosRef.current.reduce((maximum, photo, index) => Math.max(maximum, (photo.position ?? index) + 1), 0);
    for (const file of files) {
      const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
      const temporaryUrl = URL.createObjectURL(file);
      const position = nextPosition++;
      const temporary: Photo = { id, blob: file, name: file.name, type: file.type, size: file.size, position, url: temporaryUrl, progress: 12, status: "preparing" };
      setPhotos((current) => [...current, temporary]);
      if (position === 0) setCoverId((current) => current || id);
      try {
        const blob = await compressPhoto(file);
        setPhotos((current) => current.map((photo) => photo.id === id ? { ...photo, progress: 72 } : photo));
        await new Promise((resolve) => window.setTimeout(resolve, 280));
        const readyUrl = URL.createObjectURL(blob);
        URL.revokeObjectURL(temporaryUrl);
        setPhotos((current) => current.map((photo) => photo.id === id ? { ...photo, blob, type: blob.type || "image/webp", size: blob.size, url: readyUrl, progress: 100, status: "ready" } : photo));
        setCoverId((current) => current || id);
      } catch (caught) {
        setPhotos((current) => current.map((photo) => photo.id === id ? { ...photo, progress: 0, status: "error", error: caught instanceof Error ? caught.message : "Could not prepare this photo." } : photo));
      }
    }
    if (cameraInput.current) cameraInput.current.value = "";
    if (galleryInput.current) galleryInput.current.value = "";
  }

  function removePhoto(id: string) {
    setPhotos((current) => {
      const removed = current.find((photo) => photo.id === id);
      if (removed) URL.revokeObjectURL(removed.url);
      const next = current.filter((photo) => photo.id !== id);
      if (coverId === id) setCoverId(next[0]?.id || "");
      return next;
    });
  }

  function submitListing(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) { setError("Sign in as an individual seller or dealer to save a listing. Your draft is safe on this device."); return; }
    if (!confirmed) { setError("Confirm that the listing is accurate and you are authorized to submit it."); return; }
    const validation = [1, 2, 3, 4, 5, 6].map(validate).find(Boolean);
    if (validation) { setError(validation); return; }
    setSubmitting(true);
    setSubmitProgress(0);
    setError("");
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, String(value)));
    data.append("coverId", coverId);
    photos.forEach((photo) => data.append("photos", photo.blob, `${photo.id}.webp`));
    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open("POST", "/api/listings");
    xhr.timeout = 60_000;
    xhr.upload.onprogress = (progress) => { if (progress.lengthComputable) setSubmitProgress(Math.min(90, Math.round(progress.loaded / progress.total * 90))); };
    xhr.onload = () => {
      xhrRef.current = null;
      try {
        const response = JSON.parse(xhr.responseText);
        if (xhr.status < 200 || xhr.status >= 300) throw new Error(response.error || "The listing could not be saved.");
        setSubmitProgress(100);
        setReference(response.reference);
        setSubmitted(true);
        setHydrated(false);
        localStorage.removeItem(DRAFT_KEY);
        clearDraftPhotos().catch(() => undefined);
        photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url));
        setPhotos([]);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "The listing could not be saved. Your draft is safe; please retry.");
        setSubmitting(false);
      }
    };
    const interrupted = () => {
      xhrRef.current = null;
      setSubmitting(false);
      setError("Upload interrupted. Your written draft and recovered photos are safe on this device. Reconnect and retry when ready.");
    };
    xhr.onerror = interrupted;
    xhr.ontimeout = interrupted;
    xhr.onabort = interrupted;
    xhr.send(data);
  }

  function resetWizard() {
    setForm(freshForm());
    setStep(1);
    setMaxStep(1);
    setCoverId("");
    setConfirmed(false);
    setSubmitted(false);
    setReference("");
    setSubmitProgress(0);
    setError("");
    setHydrated(true);
  }

  const StepIcon = steps[step - 1].icon;
  const totalSize = photos.reduce((total, photo) => total + photo.size, 0);
  const featureList = form.features.split(",").map((feature) => feature.trim()).filter(Boolean);

  function renderStep() {
    switch (step) {
      case 1: return <div className="form-grid wizard-form-grid"><SearchableSelect label="Vehicle brand" value={form.brand} options={brands} placeholder="Select brand" onChange={(value) => setForm((current) => ({ ...current, brand: value, model: "" }))} /><SearchableSelect label="Vehicle model" value={form.model} options={form.brand ? modelsByBrand[form.brand] || [] : []} placeholder={form.brand ? "Select model" : "Select a brand first"} disabled={!form.brand} onChange={(value) => update("model", value)} /><div className="wizard-field-note"><ShieldCheck size={20} /><p>Choose the exact model where possible. Clear model information helps your listing appear in relevant searches.</p></div></div>;
      case 2: return <div className="form-grid wizard-form-grid"><label className="field"><span>Model year</span><input className="input" type="number" inputMode="numeric" min="1990" max={new Date().getFullYear() + 1} placeholder="e.g. 2023" value={form.year} onChange={(event) => update("year", event.target.value)} required /></label><label className="field"><span>Mileage (kilometers)</span><input className="input" type="number" inputMode="numeric" min="0" step="1" placeholder="e.g. 25000" value={form.mileage} onChange={(event) => update("mileage", event.target.value)} required /><small>Enter 0 for a new vehicle.</small></label></div>;
      case 3: return <><div className="form-grid wizard-form-grid"><label className="field"><span>Vehicle type</span><select className="select" value={form.type} onChange={(event) => update("type", event.target.value)}><option>SUV</option><option>Sedan</option><option>Coupe</option><option>Electric</option><option>Pickup</option></select></label><label className="field"><span>Condition</span><select className="select" value={form.condition} onChange={(event) => update("condition", event.target.value)}><option>New</option><option>Used</option><option>Certified pre-owned</option></select></label><label className="field"><span>Transmission</span><select className="select" value={form.transmission} onChange={(event) => update("transmission", event.target.value)}><option>Automatic</option><option>Manual</option><option>CVT</option><option>Dual-clutch</option></select></label><label className="field"><span>Fuel type</span><select className="select" value={form.fuel} onChange={(event) => update("fuel", event.target.value)}><option>Petrol</option><option>Diesel</option><option>Hybrid</option><option>Electric</option></select></label><label className="field"><span>Drivetrain</span><select className="select" value={form.drivetrain} onChange={(event) => update("drivetrain", event.target.value)}><option value="">Select drivetrain</option><option>2WD</option><option>4WD</option><option>AWD</option><option>RWD</option><option>FWD</option></select></label><label className="field"><span>Number of seats</span><input className="input" type="number" inputMode="numeric" min="1" max="12" value={form.seats} onChange={(event) => update("seats", event.target.value)} /></label><label className="field"><span>Engine</span><input className="input" placeholder="e.g. 3.0L V6 Turbo" value={form.engine} onChange={(event) => update("engine", event.target.value)} /></label><label className="field"><span>Exterior color</span><input className="input" placeholder="e.g. Obsidian Black" value={form.color} onChange={(event) => update("color", event.target.value)} /></label></div><label className="field wizard-wide-field"><span>Description</span><textarea className="textarea" rows={5} maxLength={1000} placeholder="Service history, ownership, condition, and what makes this vehicle special…" value={form.description} onChange={(event) => update("description", event.target.value)} /><small>{form.description.length}/1,000 characters · minimum 20</small></label><label className="field wizard-wide-field"><span>Features (comma separated)</span><textarea className="textarea" rows={3} placeholder="Panoramic roof, Leather seats, 360° camera…" value={form.features} onChange={(event) => update("features", event.target.value)} /></label></>;
      case 4: return <div className="form-grid wizard-form-grid"><label className="field wizard-price-field"><span>Asking price</span><div className="wizard-price-input"><span>ETB</span><input type="number" inputMode="numeric" min="1000" step="10000" placeholder="0" aria-label="Asking price in ETB" aria-describedby="seller-price-hint" value={form.price} onChange={(event) => update("price", event.target.value)} required={!form.priceOnRequest} disabled={form.priceOnRequest} /></div><small id="seller-price-hint">Buyers will see this exact price throughout the marketplace.</small></label><label className="checkbox-label"><input type="checkbox" checked={form.priceOnRequest} onChange={(event) => update("priceOnRequest", event.target.checked)} /><span>Price on request (hide the exact price from public listings)</span></label><label className="field"><span>USD reference price (optional)</span><input className="input" type="number" inputMode="numeric" min="0" placeholder="For internal pricing reference only" value={form.priceUsd} onChange={(event) => update("priceUsd", event.target.value)} /></label><label className="field"><span>Vehicle location</span><select className="select" aria-label="Vehicle location" aria-describedby="seller-location-hint" value={form.location} onChange={(event) => update("location", event.target.value)}><option value="">Select location</option>{locations.map((location) => <option key={location}>{location}</option>)}</select><small id="seller-location-hint">Only the general area is shown publicly.</small></label>{form.priceOnRequest ? <div className="price-preview"><span>Listing price preview</span><strong>Price on request</strong></div> : form.price && Number(form.price) >= 1000 && <div className="price-preview"><span>Listing price preview</span><strong>{form.priceOnRequest ? "Price on request" : `ETB ${Number(form.price).toLocaleString("en-US")}`}</strong></div>}</div>;
      case 5: return <div className="photo-step"><div className="photo-dropzone"><span><Images size={28} /></span><h3>Show every angle</h3><p>Use your camera or choose existing photos. WebP compression happens privately on this device.</p><div className="photo-input-actions"><button type="button" className="button button-outline" onClick={() => cameraInput.current?.click()} disabled={photos.length >= 8}><Camera size={19} /> Take photo</button><button type="button" className="button button-primary" onClick={() => galleryInput.current?.click()} disabled={photos.length >= 8}><Images size={19} /> Choose gallery</button></div><input ref={cameraInput} className="sr-only" type="file" accept="image/*" capture="environment" aria-label="Take a vehicle photo" onChange={(event) => prepareFiles(Array.from(event.target.files || []))} /><input ref={galleryInput} className="sr-only" type="file" accept="image/*" multiple aria-label="Choose vehicle photos from gallery" onChange={(event) => prepareFiles(Array.from(event.target.files || []))} /><small>{photos.length}/8 photos · JPEG, PNG, HEIC, or WebP · 20 MB each before compression · 4 MB compressed total</small></div>{photos.length > 0 && <div className="photo-grid">{photos.map((photo) => <article className={cn("photo-card", photo.status === "error" && "photo-error")} key={photo.id}><div className="photo-preview"><Image src={photo.url} alt={`Vehicle upload: ${photo.name}`} fill unoptimized sizes="(max-width: 600px) 45vw, 240px" />{coverId === photo.id && <span><Star size={13} fill="currentColor" /> Cover</span>}</div><div className="photo-progress"><div><span>{photo.status === "preparing" ? "Compressing…" : photo.status === "error" ? "Needs attention" : "Ready to upload"}</span><strong>{photo.progress}%</strong></div><progress max="100" value={photo.progress} aria-label={`Preparation progress for ${photo.name}`} /><small>{formatBytes(photo.size)}{photo.status === "ready" && photo.size !== photo.blob.size ? "" : ""}</small>{photo.error && <p role="alert">{photo.error}</p>}</div><div className="photo-card-actions"><label className="cover-select"><input type="radio" name="cover-photo" checked={coverId === photo.id} onChange={() => setCoverId(photo.id)} disabled={photo.status !== "ready"} /><Star size={15} /> Cover</label><button type="button" className="icon-button" onClick={() => removePhoto(photo.id)} aria-label={`Remove ${photo.name}`}><Trash2 size={18} /></button></div></article>)}</div>}<p className="photo-privacy-note"><ShieldCheck size={17} /> Photos stay on this device until final submission. Interrupted, completed photos can be recovered from private IndexedDB storage.</p></div>;
      case 6: return <><div className="form-grid wizard-form-grid"><label className="field"><span>Seller or dealership name</span><input className="input" autoComplete="name" placeholder="Full name or business" value={form.sellerName} onChange={(event) => update("sellerName", event.target.value)} /></label><label className="field"><span>I am listing as</span><select className="select" value={form.sellerType} onChange={(event) => update("sellerType", event.target.value)}><option>Private seller</option><option>Dealership</option></select></label><label className="field"><span>Phone number</span><input className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="+251 …" value={form.phone} onChange={(event) => update("phone", event.target.value)} /></label><label className="field"><span>Email address</span><input className="input" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(event) => update("email", event.target.value)} /></label></div><label className="authorization-card"><input type="checkbox" checked={form.contactAuthorized} onChange={(event) => update("contactAuthorized", event.target.checked)} /><span><ShieldCheck size={21} /><strong>Private contact-storage authorization</strong><small>I authorize secure storage of these details for seller verification and marketplace operations. They are not included in public vehicle data or sent to buyers automatically.</small></span></label><p className="draft-privacy-note">Your draft is stored only in this browser. Avoid saving sensitive drafts on a shared device.</p></>;
      case 7: return <div className="review-listing"><section><div className="review-section-heading"><h3>Vehicle</h3><button type="button" onClick={() => setStep(1)}>Edit</button></div><dl><div><dt>Brand and model</dt><dd>{form.brand} {form.model}</dd></div><div><dt>Year and mileage</dt><dd>{form.year} · {Number(form.mileage).toLocaleString("en-US")} km</dd></div><div><dt>Type and condition</dt><dd>{form.type} · {form.condition}</dd></div></dl><button type="button" className="review-edit-secondary" onClick={() => setStep(2)}>Edit year and mileage</button></section><section><div className="review-section-heading"><h3>Specifications</h3><button type="button" onClick={() => setStep(3)}>Edit</button></div><dl><div><dt>Engine</dt><dd>{form.engine}</dd></div><div><dt>Drivetrain</dt><dd>{form.drivetrain} · {form.transmission}</dd></div><div><dt>Fuel and color</dt><dd>{form.fuel} · {form.color}</dd></div><div><dt>Seats</dt><dd>{form.seats}</dd></div></dl><p>{form.description}</p>{featureList.length > 0 && <div className="review-features">{featureList.map((feature) => <span key={feature}><Check size={13} />{feature}</span>)}</div>}</section><section><div className="review-section-heading"><h3>Price and location</h3><button type="button" onClick={() => setStep(4)}>Edit</button></div><strong className="review-price">{form.priceOnRequest ? "Price on request" : `ETB ${Number(form.price).toLocaleString("en-US")}`}</strong><p>{form.location}</p></section><section><div className="review-section-heading"><h3>Photographs · {photos.length}</h3><button type="button" onClick={() => setStep(5)}>Edit</button></div><div className="review-photos">{photos.map((photo) => <div key={photo.id}><Image src={photo.url} alt="Listing review" fill unoptimized sizes="120px" />{coverId === photo.id && <span>Cover</span>}</div>)}</div></section><section><div className="review-section-heading"><h3>Seller</h3><button type="button" onClick={() => setStep(6)}>Edit</button></div><dl><div><dt>Name</dt><dd>{form.sellerName} · {form.sellerType}</dd></div><div><dt>Contact</dt><dd>{form.phone} · {form.email}</dd></div><div><dt>Sharing</dt><dd>{form.contactAuthorized ? "Authorized for private marketplace storage" : "Not authorized"}</dd></div></dl></section></div>;
      case 8: return submitted ? <div className="submission-success" role="status"><span><CheckCircle2 size={42} /></span><p className="eyebrow">SUBMISSION SAVED</p><h3>Your listing is awaiting moderation.</h3><p>Reference <strong>{reference}</strong></p><div className="demo-notice">Your listing and photos are saved in PostgreSQL. The listing appears publicly after the required listing and seller approvals.</div><div className="submission-success-actions"><Link href="/dealer" className="button button-outline">Open dealer workspace</Link><button type="button" className="button button-primary" onClick={resetWizard}>Create another</button></div></div> : <div className="final-submit"><div className="final-submit-summary"><span><FileText size={25} /></span><div><h3>{form.year} {form.brand} {form.model}</h3><p>{form.priceOnRequest ? "Price on request" : `ETB ${Number(form.price).toLocaleString("en-US")}`} · {photos.length} {photos.length === 1 ? "photo" : "photos"} · {formatBytes(totalSize)}</p></div></div><div className="upload-explainer"><ShieldCheck size={20} /><p><strong>Private persistent upload</strong><br />Your compressed photos are stored privately in PostgreSQL. Authorized dealers and moderators can review them; public visibility requires approval.</p></div><label className="authorization-card"><input type="checkbox" checked={confirmed} onChange={(event) => { setConfirmed(event.target.checked); setError(""); }} disabled={submitting} /><span><CheckCircle2 size={21} /><strong>Confirm and submit</strong><small>I confirm this information is accurate, the photos are mine to use, and I am authorized to submit this listing.</small></span></label>{(submitting || submitProgress > 0) && <div className="submission-progress" aria-live="polite"><div><span>{submitProgress === 100 ? "Saved" : "Saving securely…"}</span><strong>{submitProgress}%</strong></div><progress max="100" value={submitProgress} aria-label="Listing upload progress" /><small>Keep this page open. If interrupted, your draft remains available for retry.</small></div>}</div>;
      default: return null;
    }
  }

  return (
    <>
      <section className="sell-wizard-hero"><div className="container"><p className="eyebrow">SELL WITH CONFIDENCE</p><h1>Your next chapter<br /><em>starts here.</em></h1><p>Eight guided steps. Professional presentation. Progress saved as you go.</p><div><span><Check size={15} /> Camera ready</span><span><Clock size={15} /> Autosave drafts</span><span><ShieldCheck size={15} /> Private by design</span></div></div></section>
      <div className="container wizard-shell">
        <div className="wizard-progress-card"><div className="wizard-progress-top"><div><span>STEP {step} OF 8</span><strong>{steps[step - 1].short}</strong></div><span className={cn("draft-status", saveStatus === "error" && "error")} role="status">{saveStatus === "saving" ? "Saving draft…" : saveStatus === "saved" ? "Draft saved" : saveStatus === "error" ? "Draft storage unavailable" : "Autosave on"}</span></div><div className="wizard-progress-track"><span style={{ width: `${step / 8 * 100}%` }} /></div><ol className="wizard-stepper">{steps.map((item, index) => <li key={item.short}><button type="button" className={cn(step === index + 1 && "active", index + 1 < step && "complete")} disabled={index + 1 > maxStep || submitting} onClick={() => { setStep(index + 1); setError(""); }} aria-current={step === index + 1 ? "step" : undefined}><span>{index + 1 < step ? <Check size={14} /> : index + 1}</span><small>{item.short}</small></button></li>)}</ol></div>
        {restoreWarning && <div className="restore-warning" role="status"><AlertCircle size={19} /><p>{restoreWarning}</p><button type="button" onClick={() => setRestoreWarning("")} aria-label="Dismiss recovery message">Dismiss</button></div>}
        {!canSubmit && <div className="demo-notice" role="status">Sign in as an individual seller or dealer to save and submit this listing. Your local draft remains available. <Link className="text-link" href="/login?next=/sell">Sign in to sell</Link>.</div>}
        <form id="wizard-card" className="wizard-card" onSubmit={step === 8 ? submitListing : next} noValidate>
          <div className="wizard-card-heading"><span><StepIcon size={24} /></span><div><p className="eyebrow">STEP {step} · {steps[step - 1].short.toUpperCase()}</p><h2>{submitted ? "Submission received" : steps[step - 1].title}</h2><p>{submitted ? "Your saved reference is ready." : steps[step - 1].description}</p></div></div>
          {error && <div className="wizard-error" role="alert"><AlertCircle size={19} /><span>{error}</span></div>}
          <div className="wizard-step-content">{renderStep()}</div>
          {!submitted && <div className="wizard-navigation">{step > 1 ? <button type="button" className="button button-ghost" onClick={previous} disabled={submitting}><ArrowLeft size={18} /> Back</button> : <span />}{step < 8 ? <button type="submit" className="button button-primary">{step === 7 ? "Continue to submit" : "Save & continue"}<ArrowRight size={18} /></button> : <button type="submit" className="button button-primary" disabled={submitting || !canSubmit}>{submitting ? `Saving ${submitProgress}%` : "Submit listing"}<Send size={17} /></button>}</div>}
        </form>
        <p className="wizard-demo-footer">Listings and photos are saved to PostgreSQL · public only after moderation.</p>
      </div>
    </>
  );
}
