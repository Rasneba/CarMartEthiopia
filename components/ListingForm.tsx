"use client";

import Link from "next/link";
import { FormEvent, useEffect, useId, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, Camera, Images, Trash2 } from "lucide-react";
import { clearDraftPhotos, compressPhoto, loadDraftPhotos, syncDraftPhotos, type StoredDraftPhoto } from "@/lib/photoDraft";
import { bodyTypes, brands, conditions, fuels, locationLabel, locations, modelsByBrand, transmissions, type Vehicle } from "@/lib/vehicles";
import { cn } from "@/lib/utils";
import { PriceDisplay } from "./PriceDisplay";
import { SearchableSelect } from "./SearchableSelect";
import { SpecificationList } from "./SpecificationList";

export type ListingSeller = { kind: "Private seller" | "Dealership"; name: string; phone: string; email: string; locked: boolean };
export type EditableListing = { id: string; vehicle: Vehicle; photos: { id: string; url: string }[]; moderationStatus: string; moderationReason: string | null };

type FormState = {
  brand: string; model: string; trim: string; year: string; type: string; condition: string;
  mileage: string; transmission: string; fuel: string; drivetrain: string; engine: string; color: string; interiorColor: string; seats: string; importStatus: string; registrationStatus: string;
  price: string; priceOnRequest: boolean; description: string; features: string;
  location: string; sellerName: string; phone: string; email: string; contactPublic: boolean; contactAuthorized: boolean;
};
type Field = keyof FormState | "photos" | "confirmed";
type Errors = Partial<Record<Field, string>>;
type Photo = { id: string; name: string; url: string; size: number; blob?: Blob; stored?: boolean; status: "preparing" | "ready" | "error"; error?: string };

const DRAFT_KEY = "carmart-private-listing-draft-v1";
const DRAFT_VERSION = 2;
const MAX_PHOTOS = 8;
const drivetrains = ["2WD", "FWD", "RWD", "4WD", "AWD"];
const importStatuses = ["Duty paid", "Duty free", "Assembled in Ethiopia"];
const registrations = ["Registered in Ethiopia", "Not registered yet"];
const locationOptions = [...new Set(locations.map(locationLabel))].sort();
const currentYear = new Date().getFullYear();
const digits = (value: string) => value.replace(/\D/g, "");
const grouped = (value: string) => value ? Number(value).toLocaleString("en-US") : "";

const steps: Array<{ short: string; title: string; description: string; fields: Field[] }> = [
  { short: "Vehicle", title: "Which car are you selling?", description: "If your make or model is not in the list, type it and choose Use.", fields: ["brand", "model", "trim", "year", "condition", "type"] },
  { short: "Specifications", title: "Specifications", description: "Copy these from the car or its ownership book.", fields: ["mileage", "transmission", "fuel", "drivetrain", "engine", "seats", "color", "interiorColor", "importStatus", "registrationStatus"] },
  { short: "Price", title: "Price", description: "Enter the full price in Ethiopian birr.", fields: ["price", "priceOnRequest"] },
  { short: "Description", title: "Description", description: "Say what a buyer would ask about: service history, accidents, repairs, and tires.", fields: ["description", "features"] },
  { short: "Photos", title: "Photos", description: "Add up to eight. The first photo is the one buyers see in search.", fields: ["photos"] },
  { short: "Location and contact", title: "Location and contact", description: "Where the car is, and how buyers reach you.", fields: ["location", "sellerName", "phone", "email", "contactPublic", "contactAuthorized"] },
  { short: "Preview", title: "Check your listing", description: "This is what buyers will see.", fields: ["confirmed"] },
];
const LAST = steps.length;

function blankForm(seller: ListingSeller): FormState {
  return { brand: "", model: "", trim: "", year: "", type: "", condition: "Used", mileage: "", transmission: "", fuel: "", drivetrain: "", engine: "", color: "", interiorColor: "", seats: "", importStatus: "", registrationStatus: "", price: "", priceOnRequest: false, description: "", features: "", location: "", sellerName: seller.name, phone: seller.phone, email: seller.email, contactPublic: false, contactAuthorized: false };
}

function formFrom({ vehicle }: EditableListing, seller: ListingSeller): FormState {
  return {
    ...blankForm(seller), brand: vehicle.brand, model: vehicle.model, trim: vehicle.trim || "", year: String(vehicle.year), type: vehicle.type, condition: vehicle.condition, mileage: String(vehicle.mileage),
    transmission: vehicle.transmission, fuel: vehicle.fuel, drivetrain: vehicle.drivetrain, engine: vehicle.engine, color: vehicle.color, interiorColor: vehicle.interiorColor || "", seats: String(vehicle.seats),
    importStatus: vehicle.importStatus || "", registrationStatus: vehicle.registrationStatus || "", price: vehicle.price > 0 ? String(vehicle.price) : "", priceOnRequest: Boolean(vehicle.priceOnRequest),
    description: vehicle.description, features: vehicle.features.join(", "), location: vehicle.location, contactPublic: Boolean(vehicle.contactPublic), contactAuthorized: true,
  };
}

const uuid = () => crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (part) => (Number(part) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(part) / 4)))).toString(16));

function TextField({ label, error, hint, optional, className, children }: { label: string; error?: string; hint?: string; optional?: boolean; className?: string; children: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => React.ReactNode }) {
  const id = useId();
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  return <div className={cn("field", className)}><label htmlFor={id}>{label}{optional && <em> (optional)</em>}</label>{children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}{hint && <small className="field-hint" id={`${id}-hint`}>{hint}</small>}{error && <p className="field-error" id={`${id}-error`}>{error}</p>}</div>;
}

export function ListingForm({ seller, listing, canSubmit = true, signedIn = true }: { seller: ListingSeller; listing?: EditableListing; canSubmit?: boolean; signedIn?: boolean }) {
  const editing = Boolean(listing);
  const [form, setForm] = useState<FormState>(() => listing ? formFrom(listing, seller) : blankForm(seller));
  const [photos, setPhotos] = useState<Photo[]>(() => (listing?.photos || []).map((photo, index) => ({ id: photo.id, name: `Photo ${index + 1}`, url: photo.url, size: 0, stored: true, status: "ready" })));
  const [step, setStep] = useState(1);
  const [reached, setReached] = useState(editing ? LAST : 1);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [hydrated, setHydrated] = useState(editing);
  const [restoreWarning, setRestoreWarning] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ id: string; reference: string; review?: boolean; moderationStatus?: string } | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const card = useRef<HTMLFormElement>(null);
  const photosRef = useRef<Photo[]>([]);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const requestId = useRef("");
  photosRef.current = photos;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => { const next = { ...current }; delete next[key]; return next; });
    setFormError("");
  }

  // ---- Draft ----
  useEffect(() => {
    if (editing) return;
    let active = true;
    async function restore() {
      let saved: { version?: number; requestId?: string; form?: Partial<FormState>; step?: number; reached?: number; coverId?: string; photos?: Array<{ id: string }> } | null = null;
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (raw) saved = JSON.parse(raw);
        if (saved?.form && active) {
          const known = Object.fromEntries(Object.entries(saved.form).filter(([key, value]) => key in blankForm(seller) && typeof value === typeof blankForm(seller)[key as keyof FormState]));
          const locked = seller.locked ? { sellerName: seller.name, phone: seller.phone, email: seller.email } : {};
          setForm({ ...blankForm(seller), ...known, ...locked } as FormState);
          requestId.current = saved.requestId || "";
          // Older drafts used different steps. Keep the answers and start from the first step.
          if (saved.version === DRAFT_VERSION) { setStep(Math.min(LAST, Math.max(1, saved.step || 1))); setReached(Math.min(LAST, Math.max(1, saved.reached || 1))); }
        }
      } catch { if (active) setRestoreWarning("Your saved draft could not be read, so this is a new listing."); }
      try {
        const records = await loadDraftPhotos();
        if (!active) return;
        const restored = records.filter((record) => record.blob instanceof Blob).sort((a, b) => Number(b.id === saved?.coverId) - Number(a.id === saved?.coverId) || (a.position ?? 99) - (b.position ?? 99));
        setPhotos(restored.map((record) => ({ id: record.id, name: record.name, blob: record.blob, size: record.blob.size, url: URL.createObjectURL(record.blob), status: "ready" })));
        if ((saved?.photos?.length || 0) > restored.length) setRestoreWarning("Some photos were not finished before you left. Add them again. Everything you typed is here.");
      } catch { if (active) setRestoreWarning("This browser cannot keep photos in a draft. Everything you typed is still saved."); }
      finally { if (active) setHydrated(true); }
    }
    restore();
    return () => { active = false; };
    // The draft is read once, when the form opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated || editing || result) return;
    setSaveStatus("saving");
    const timer = window.setTimeout(() => {
      try {
        if (!requestId.current) requestId.current = uuid();
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ version: DRAFT_VERSION, requestId: requestId.current, form, step, reached, photos: photos.map(({ id }) => ({ id })) }));
        const ready: StoredDraftPhoto[] = photos.flatMap((photo, position) => photo.status === "ready" && photo.blob ? [{ id: photo.id, blob: photo.blob, name: photo.name, type: photo.blob.type, size: photo.size, position }] : []);
        syncDraftPhotos(ready).then(() => setSaveStatus("saved")).catch(() => setSaveStatus("error"));
      } catch { setSaveStatus("error"); }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [form, step, reached, photos, hydrated, editing, result]);

  useEffect(() => () => {
    xhrRef.current?.abort();
    photosRef.current.forEach((photo) => { if (!photo.stored) URL.revokeObjectURL(photo.url); });
  }, []);

  // ---- Validation ----
  function validate(target: number): Errors {
    const found: Errors = {};
    const need = (field: keyof FormState, message: string) => { if (!String(form[field]).trim()) found[field] = message; };
    if (target === 1) {
      need("brand", "Choose the make."); need("model", "Choose the model."); need("type", "Choose the body type.");
      const year = Number(form.year);
      if (!year || year < 1990 || year > currentYear + 1) found.year = `Enter a year between 1990 and ${currentYear + 1}.`;
    }
    if (target === 2) {
      if (form.mileage === "") found.mileage = "Enter the mileage in kilometers."; else if (Number(form.mileage) > 2_000_000) found.mileage = "Check the mileage. It looks too high.";
      need("transmission", "Choose the transmission."); need("fuel", "Choose the fuel."); need("drivetrain", "Choose the drivetrain."); need("engine", "Enter the engine, for example 2.0L."); need("color", "Enter the exterior color.");
      const seats = Number(form.seats);
      if (!seats || seats > 12) found.seats = "Enter between 1 and 12 seats.";
    }
    if (target === 3 && !form.priceOnRequest && Number(form.price) < 1000) found.price = "Enter a price of at least ETB 1,000, or choose price on request.";
    if (target === 4 && form.description.trim().length < 20) found.description = "Write at least 20 characters.";
    if (target === 5) {
      if (!photos.length) found.photos = "Add at least one photo.";
      else if (photos.some((photo) => photo.status === "preparing")) found.photos = "Wait for the photos to finish.";
      else if (photos.some((photo) => photo.status === "error")) found.photos = "Remove the photos that could not be prepared.";
      else if (photos.reduce((total, photo) => total + photo.size, 0) > 4_000_000) found.photos = "These photos are too large together. Remove one and try again.";
    }
    if (target === 6) {
      need("location", "Choose where the car is.");
      if (!editing) {
        if (form.sellerName.trim().length < 2) found.sellerName = "Enter your name.";
        if (digits(form.phone).length < 7) found.phone = "Enter a phone number CarMart can reach you on.";
        if (!/^\S+@\S+\.\S+$/.test(form.email)) found.email = "Enter a valid email address.";
        if (!form.contactAuthorized) found.contactAuthorized = "CarMart needs your permission to store these details.";
      }
    }
    if (target === LAST && !confirmed) found.confirmed = "Confirm before you continue.";
    return found;
  }

  function showStep(target: number, found: Errors = {}) {
    setStep(target);
    setReached((current) => Math.max(current, target));
    setErrors(found);
    window.setTimeout(() => {
      const invalid = card.current?.querySelector<HTMLElement>("[aria-invalid=true]");
      if (invalid) { invalid.focus({ preventScroll: true }); invalid.scrollIntoView({ block: "center" }); return; }
      const heading = card.current?.querySelector<HTMLElement>("h2");
      heading?.focus({ preventScroll: true });
      if (card.current && card.current.getBoundingClientRect().top < 0) card.current.scrollIntoView({ block: "start" });
    }, 40);
  }

  // ---- Photos ----
  async function addFiles(files: File[]) {
    const available = MAX_PHOTOS - photosRef.current.length;
    if (!files.length) return;
    setErrors((current) => ({ ...current, photos: files.length > available ? `Only ${Math.max(0, available)} more ${available === 1 ? "photo fits" : "photos fit"}. The rest were not added.` : undefined }));
    for (const file of files.slice(0, Math.max(0, available))) {
      const id = uuid();
      const temporaryUrl = URL.createObjectURL(file);
      setPhotos((current) => [...current, { id, name: file.name, url: temporaryUrl, size: file.size, status: "preparing" }]);
      try {
        const blob = await compressPhoto(file);
        const url = URL.createObjectURL(blob);
        setPhotos((current) => current.map((photo) => photo.id === id ? { ...photo, blob, url, size: blob.size, status: "ready" } : photo));
        URL.revokeObjectURL(temporaryUrl);
      } catch (caught) {
        setPhotos((current) => current.map((photo) => photo.id === id ? { ...photo, status: "error", error: caught instanceof Error ? caught.message : "This photo could not be prepared." } : photo));
      }
    }
  }

  function removePhoto(id: string) {
    const removed = photosRef.current.find((photo) => photo.id === id);
    if (removed && !removed.stored) URL.revokeObjectURL(removed.url);
    setPhotos((current) => current.filter((photo) => photo.id !== id));
    setErrors((current) => ({ ...current, photos: undefined }));
  }

  function movePhoto(index: number, target: number) {
    setPhotos((current) => { const next = [...current]; const [moved] = next.splice(index, 1); next.splice(target, 0, moved); return next; });
  }

  // ---- Submit ----
  function save() {
    if (submitting || xhrRef.current) return;
    if (!canSubmit) { setFormError(signedIn ? "Choose how you will sell above, then submit." : "Sign in to submit. Your draft stays on this device."); return; }
    for (let target = 1; target <= LAST; target += 1) {
      const found = validate(target);
      if (Object.keys(found).length) { showStep(target, found); return; }
    }
    setSubmitting(true);
    setProgress(0);
    setFormError("");
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, String(value)));
    data.append("photoOrder", photos.map((photo) => photo.id).join(","));
    if (!editing) { data.append("sellerType", seller.kind); data.append("coverId", photos[0].id); data.append("requestId", requestId.current); }
    photos.forEach((photo) => { if (photo.blob && !photo.stored) data.append("photos", photo.blob, `${photo.id}.${photo.blob.type === "image/jpeg" ? "jpg" : "webp"}`); });
    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open(editing ? "PATCH" : "POST", listing ? `/api/listings/${listing.id}` : "/api/listings");
    xhr.timeout = 90_000;
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) setProgress(Math.min(95, Math.round(event.loaded / event.total * 95))); };
    xhr.onload = () => {
      xhrRef.current = null;
      setSubmitting(false);
      let response: { error?: string; field?: Field; id?: string; reference?: string; review?: boolean; moderationStatus?: string } = {};
      try { response = JSON.parse(xhr.responseText); } catch { /* A proxy can answer with HTML. The status decides below. */ }
      if (xhr.status < 200 || xhr.status >= 300 || !response.id) {
        const message = response.error || "The listing could not be saved. Please try again.";
        const target = response.field ? steps.findIndex((item) => item.fields.includes(response.field!)) + 1 : 0;
        if (target) showStep(target, { [response.field!]: message });
        setFormError(message);
        return;
      }
      setResult({ id: response.id, reference: response.reference || "", review: response.review, moderationStatus: response.moderationStatus });
      if (!editing) { localStorage.removeItem(DRAFT_KEY); requestId.current = ""; clearDraftPhotos().catch(() => undefined); }
      window.scrollTo({ top: 0 });
    };
    const interrupted = () => { xhrRef.current = null; setSubmitting(false); setFormError(editing ? "The connection dropped, so your changes may not be saved. Try again." : "The connection dropped. Your draft is safe on this device. Try again when you are back online."); };
    xhr.onerror = interrupted;
    xhr.ontimeout = interrupted;
    xhr.send(data);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!hydrated) return;
    if (step === LAST) { save(); return; }
    const found = validate(step);
    showStep(Object.keys(found).length ? step : step + 1, found);
  }

  function startAnother() {
    setForm(blankForm(seller)); setPhotos([]); setConfirmed(false); setResult(null); setReached(1); setProgress(0); setErrors({}); setStep(1);
  }

  if (result) return (
    <div className="container message-page submission-success" role="status">
      {editing ? <><h1>Changes saved</h1><p>{result.review ? "You changed details that CarMart checks, so the listing is back in review. It is hidden until it is approved." : result.moderationStatus === "Approved" ? "The listing is updated." : "The listing is still waiting for review."}</p></> : <><h1>Your listing is waiting for review</h1><p>CarMart checks it before buyers can see it. Your reference is <strong>{result.reference}</strong>.</p></>}
      <div className="button-row"><Link href="/dealer" className="button button-primary">Go to your listings</Link>{editing ? <Link href={`/cars/${result.id}`} className="button button-outline">View this listing</Link> : <button type="button" className="button button-outline" onClick={startAnother}>List another car</button>}</div>
    </div>
  );

  const current = steps[step - 1];
  const select = (field: keyof FormState, label: string, options: readonly string[], placeholder?: string, optional = false) => {
    const value = String(form[field]);
    return <TextField label={label} error={errors[field]} optional={optional}>{(props) => <select {...props} className="select" value={value} onChange={(event) => update(field, event.target.value as never)}>{placeholder !== undefined && <option value="">{placeholder}</option>}{value && !options.includes(value) && <option value={value}>{value}</option>}{options.map((option) => <option key={option}>{option}</option>)}</select>}</TextField>;
  };
  const text = (field: keyof FormState, label: string, attributes: React.InputHTMLAttributes<HTMLInputElement> = {}, options: { hint?: string; optional?: boolean; className?: string } = {}) =>
    <TextField label={label} error={errors[field]} {...options}>{(props) => <input {...props} {...attributes} className="input" value={String(form[field])} onChange={(event) => update(field, event.target.value as never)} />}</TextField>;
  const numeric = (field: "mileage" | "price", label: string, unit: string) =>
    <TextField label={label} error={errors[field]}>{(props) => <span className="input-unit"><input {...props} className="input" inputMode="numeric" autoComplete="off" value={grouped(form[field])} disabled={field === "price" && form.priceOnRequest} onChange={(event) => update(field, digits(event.target.value).slice(0, 12))} /><span aria-hidden="true">{unit}</span></span>}</TextField>;
  const photosReady = photos.filter((photo) => photo.status === "ready").length;

  function renderStep() {
    switch (step) {
      case 1: return <div className="wizard-fields two">
        <SearchableSelect label="Make" value={form.brand} options={brands} allowCustom placeholder="Choose the make" error={errors.brand} onChange={(value) => { update("brand", value); if (value !== form.brand) update("model", ""); }} />
        <SearchableSelect label="Model" value={form.model} options={[...new Set(modelsByBrand[form.brand] || [])]} allowCustom placeholder={form.brand ? "Choose the model" : "Choose the make first"} disabled={!form.brand} error={errors.model} onChange={(value) => update("model", value)} />
        {text("trim", "Trim or version", { maxLength: 80, placeholder: "VXR" }, { optional: true })}
        {text("year", "Year", { inputMode: "numeric", maxLength: 4, placeholder: String(currentYear - 3) })}
        {select("condition", "Condition", conditions)}
        {select("type", "Body type", bodyTypes, "Choose the body type")}
      </div>;
      case 2: return <div className="wizard-fields two">
        {numeric("mileage", "Mileage", "km")}
        {select("transmission", "Transmission", transmissions, "Choose")}
        {select("fuel", "Fuel", fuels, "Choose")}
        {select("drivetrain", "Drivetrain", drivetrains, "Choose")}
        {text("engine", "Engine", { maxLength: 120, placeholder: "2.0L or 75 kWh" })}
        {text("seats", "Seats", { inputMode: "numeric", maxLength: 2, placeholder: "5" })}
        {text("color", "Exterior color", { maxLength: 80 })}
        {text("interiorColor", "Interior color", { maxLength: 80 }, { optional: true })}
        {select("importStatus", "Import and duty", importStatuses, "Not stated", true)}
        {select("registrationStatus", "Registration", registrations, "Not stated", true)}
      </div>;
      case 3: return <div className="wizard-fields">
        {numeric("price", "Price", "ETB")}
        <label className="checkbox-label"><input type="checkbox" checked={form.priceOnRequest} onChange={(event) => { update("priceOnRequest", event.target.checked); setErrors({}); }} /><span>Show &ldquo;Price on request&rdquo; instead<br /><small className="field-hint">Buyers who filter by price will not see the car.</small></span></label>
      </div>;
      case 4: return <div className="wizard-fields">
        <TextField label="Description" error={errors.description} hint={`${form.description.length} of 1,000 characters`}>{(props) => <textarea {...props} className="textarea" rows={7} maxLength={1000} value={form.description} onChange={(event) => update("description", event.target.value)} />}</TextField>
        <TextField label="Features" optional error={errors.features} hint="Separate each one with a comma. List only what the car has.">{(props) => <textarea {...props} className="textarea" rows={3} maxLength={1500} placeholder="Sunroof, reverse camera, leather seats" value={form.features} onChange={(event) => update("features", event.target.value)} />}</TextField>
      </div>;
      case 5: return <div className="wizard-fields">
        <div className="upload-zone"><p>{photosReady} of {MAX_PHOTOS} photos. Large photos are made smaller on your device before they upload.</p>
          <input ref={galleryInput} className="sr-only" tabIndex={-1} type="file" accept="image/*" multiple aria-label="Choose photos" onChange={(event) => { addFiles([...(event.target.files || [])]); event.target.value = ""; }} />
          <input ref={cameraInput} className="sr-only" tabIndex={-1} type="file" accept="image/*" capture="environment" aria-label="Take a photo" onChange={(event) => { addFiles([...(event.target.files || [])]); event.target.value = ""; }} />
          <div className="button-row"><button type="button" className="button button-dark" disabled={photos.length >= MAX_PHOTOS} aria-invalid={errors.photos ? true : undefined} onClick={() => galleryInput.current?.click()}><Images size={18} aria-hidden="true" />Choose photos</button><button type="button" className="button button-outline camera-button" disabled={photos.length >= MAX_PHOTOS} onClick={() => cameraInput.current?.click()}><Camera size={18} aria-hidden="true" />Take a photo</button></div>
        </div>
        {errors.photos && <p className="field-error" role="alert">{errors.photos}</p>}
        {photos.length > 0 && <ol className="photo-grid">{photos.map((photo, index) => <li className={cn("photo-card", index === 0 && "cover")} key={photo.id}>
          {/* eslint-disable-next-line @next/next/no-img-element -- local previews are blob URLs */}
          <div className="photo-preview"><img src={photo.url} alt={`Photo ${index + 1}: ${photo.name}`} /></div>
          <div className="photo-card-body"><p role="status" className={photo.status === "error" ? "field-error" : undefined}>{photo.status === "preparing" ? "Preparing" : photo.status === "error" ? photo.error : index === 0 ? "Main photo" : `Photo ${index + 1}`}</p>
            <div className="photo-card-actions">{index > 0 && photo.status === "ready" ? <><button type="button" className="text-button" onClick={() => movePhoto(index, 0)} aria-label={`Make photo ${index + 1} the main photo`}>Make main</button><button type="button" className="icon-button" onClick={() => movePhoto(index, index - 1)} aria-label={`Move photo ${index + 1} earlier`}><ArrowLeft size={18} aria-hidden="true" /></button></> : <span />}<button type="button" className="icon-button" onClick={() => removePhoto(photo.id)} aria-label={`Remove photo ${index + 1}`}><Trash2 size={18} aria-hidden="true" /></button></div>
          </div></li>)}</ol>}
      </div>;
      case 6: return <div className="wizard-fields two">
        <div className="wide"><SearchableSelect label="Where is the car?" value={form.location ? locationLabel(form.location) : ""} options={locationOptions} allowCustom placeholder="Choose the area or city" error={errors.location} onChange={(value) => update("location", value)} /></div>
        {editing || seller.locked ? <div className="wide notice">Listed by <strong>{seller.name}</strong>.{editing ? "" : " Contact details come from the dealership profile."}</div> : <>
          {text("sellerName", seller.kind === "Dealership" ? "Dealership name" : "Your name", { autoComplete: seller.kind === "Dealership" ? "organization" : "name", maxLength: 120 }, { hint: "Shown on the listing." })}
          {text("phone", "Phone number", { type: "tel", autoComplete: "tel", maxLength: 40, placeholder: "0911 123 456" })}
          {text("email", "Email", { type: "email", autoComplete: "email", maxLength: 120 }, { className: "wide", hint: "Never shown to buyers." })}
        </>}
        <label className="checkbox-label wide"><input type="checkbox" checked={form.contactPublic} onChange={(event) => update("contactPublic", event.target.checked)} /><span>Show the phone number on this listing<br /><small className="field-hint">Buyers can then call or use WhatsApp. If you leave this off, they can only send a message through CarMart.</small></span></label>
        {!editing && <div className="wide"><label className="checkbox-label"><input type="checkbox" checked={form.contactAuthorized} aria-invalid={errors.contactAuthorized ? true : undefined} onChange={(event) => update("contactAuthorized", event.target.checked)} /><span>CarMart may store these contact details and use them to reach me about this listing.</span></label>{errors.contactAuthorized && <p className="field-error">{errors.contactAuthorized}</p>}</div>}
      </div>;
      default: return <div className="listing-preview">
        {photos.length > 0 && <div className="review-photos" tabIndex={0} role="region" aria-label="Photos">{photos.map((photo, index) => (
          // eslint-disable-next-line @next/next/no-img-element -- local previews are blob URLs
          <img key={photo.id} src={photo.url} alt={`Photo ${index + 1}`} />))}</div>}
        <h3 className="preview-title">{form.year} {form.brand} {form.model}{form.trim ? ` ${form.trim}` : ""}</h3>
        <PriceDisplay price={Number(form.price)} onRequest={form.priceOnRequest} className="review-price" />
        <PreviewSection title="Vehicle and specifications" step={form.brand ? 2 : 1} onEdit={showStep}><SpecificationList items={[["Condition", form.condition], ["Body type", form.type], ["Mileage", form.mileage ? `${grouped(form.mileage)} km` : ""], ["Transmission", form.transmission], ["Fuel", form.fuel], ["Drivetrain", form.drivetrain], ["Engine", form.engine], ["Seats", form.seats], ["Exterior color", form.color], ["Interior color", form.interiorColor], ["Import and duty", form.importStatus], ["Registration", form.registrationStatus]]} /></PreviewSection>
        <PreviewSection title="Description" step={4} onEdit={showStep}><p className="detail-description">{form.description}</p>{form.features.trim() && <ul className="feature-list">{form.features.split(",").map((item) => item.trim()).filter(Boolean).map((item) => <li key={item}>{item}</li>)}</ul>}</PreviewSection>
        <PreviewSection title="Location and contact" step={6} onEdit={showStep}><p>{form.location ? locationLabel(form.location) : ""}</p><p className="muted">{form.contactPublic ? "Buyers can call, use WhatsApp, or send a message." : "Buyers can send a message. The phone number is hidden."}</p></PreviewSection>
        <div className="authorization-card"><label className="checkbox-label"><input type="checkbox" checked={confirmed} aria-invalid={errors.confirmed ? true : undefined} disabled={submitting} onChange={(event) => { setConfirmed(event.target.checked); setErrors({}); }} /><span>These details are accurate, the photos are of this car, and I am allowed to sell it.</span></label></div>
        {errors.confirmed && <p className="field-error" role="alert">{errors.confirmed}</p>}
        {submitting && <div className="wizard-progress upload-progress" role="progressbar" aria-label="Saving" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div>}
      </div>;
    }
  }

  return (
    <div className="wizard-layout">
      <div>
        <div className="wizard-progress-label"><span>Step {step} of {LAST}</span>{!editing && <span className="draft-status" role="status">{saveStatus === "saving" ? "Saving draft" : saveStatus === "saved" ? "Draft saved" : saveStatus === "error" ? "Draft not saved" : ""}</span>}</div>
        <div className="wizard-progress" aria-hidden="true"><span style={{ width: `${step / LAST * 100}%` }} /></div>
        <ol className="wizard-steps">{steps.map((item, index) => <li key={item.short}><button type="button" disabled={index + 1 > reached || submitting} aria-current={step === index + 1 ? "step" : undefined} onClick={() => showStep(index + 1)}><span>{index + 1}</span>{item.short}</button></li>)}</ol>
      </div>
      <div>
        {listing?.moderationReason && <p className="notice warning wizard-notice"><strong>CarMart asked for a change:</strong> {listing.moderationReason}</p>}
        {listing && listing.moderationStatus === "Approved" && <p className="notice wizard-notice">Price, mileage, location, and contact changes show at once. Changing the car&apos;s details, description, or photos sends the listing back for review and hides it until it is approved.</p>}
        {restoreWarning && <p className="notice warning wizard-notice" role="status">{restoreWarning}</p>}
        <form ref={card} id="wizard-card" className="wizard-card" onSubmit={onSubmit} noValidate aria-busy={!hydrated}>
          <div className="wizard-card-heading"><h2 tabIndex={-1}>{current.title}</h2><p>{current.description}</p></div>
          {formError && <p className="notice error wizard-notice" role="alert"><AlertCircle size={17} aria-hidden="true" /> {formError} {!signedIn && step === LAST && <Link href="/login?next=/sell">Sign in</Link>}</p>}
          {renderStep()}
          <div className="wizard-nav">
            {step > 1 && <button type="button" className="button button-outline" onClick={() => showStep(step - 1)} disabled={submitting}>Back</button>}
            <button type="submit" className="button button-primary" disabled={submitting || !hydrated}>{step < LAST ? "Continue" : submitting ? `Saving ${progress}%` : editing ? "Save changes" : "Submit listing"}</button>
          </div>
        </form>
        {editing && step < LAST && <div className="wizard-foot"><button type="button" className="text-button" onClick={() => showStep(LAST)}>Skip to preview and save</button><Link href="/dealer" className="text-link">Cancel</Link></div>}
      </div>
    </div>
  );
}

function PreviewSection({ title, step, onEdit, children }: { title: string; step: number; onEdit: (step: number) => void; children: React.ReactNode }) {
  return <section className="review-section"><div><h3>{title}</h3><button type="button" className="text-button" onClick={() => onEdit(step)} aria-label={`Edit ${title.toLowerCase()}`}>Edit</button></div>{children}</section>;
}
