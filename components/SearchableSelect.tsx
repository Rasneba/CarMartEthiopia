"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

export function SearchableSelect({ label, value, options, onChange, placeholder = "Select an option", disabled = false, id: givenId, error, allowCustom = false }: { id?: string; error?: string; allowCustom?: boolean; label: string; value: string; options: string[]; onChange: (value: string) => void; placeholder?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const generatedId = useId();
  const id = givenId || generatedId;
  const filtered = options.filter((option) => option.toLowerCase().includes(query.toLowerCase()));

  function closeAndFocus() {
    setOpen(false);
    window.requestAnimationFrame(() => trigger.current?.focus());
  }

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); closeAndFocus(); } };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", key); };
  }, [open]);

  return (
    <div className="field searchable-select" ref={root}>
      <label id={`${id}-label`} htmlFor={`${id}-button`}>{label}</label>
      <button ref={trigger} id={`${id}-button`} type="button" className="searchable-trigger" aria-labelledby={`${id}-label ${id}-button`} aria-haspopup="listbox" aria-expanded={open} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} disabled={disabled} onClick={() => { setOpen((current) => !current); setQuery(""); }}>
        <span className={value ? "" : "placeholder"}>{value || placeholder}</span><ChevronDown size={18} aria-hidden="true" />
      </button>
      {open && <div className="searchable-popover">
        <div className="searchable-input-wrap"><Search size={17} aria-hidden="true" /><input autoFocus type="search" onKeyDown={(event) => { if (event.key === "ArrowDown") { event.preventDefault(); root.current?.querySelector<HTMLElement>("[role='option']")?.focus(); } }} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${label.toLowerCase()}…`} aria-label={`Search ${label}`} /></div>
        <div className="searchable-options" role="listbox" aria-label={label}>
          {!query.trim() && <button type="button" role="option" aria-selected={!value} onClick={() => { onChange(""); closeAndFocus(); }}><span>{placeholder}</span>{!value && <Check size={17} />}</button>}
          {filtered.map((option) => <button type="button" role="option" aria-selected={value === option} key={option} onClick={() => { onChange(option); closeAndFocus(); }}><span>{option}</span>{value === option && <Check size={17} />}</button>)}
          {allowCustom && query.trim() && !options.some((option) => option.toLowerCase() === query.trim().toLowerCase()) && <button type="button" role="option" aria-selected={false} onClick={() => { onChange(query.trim()); closeAndFocus(); }}><span>Use &ldquo;{query.trim()}&rdquo;</span></button>}
          {filtered.length === 0 && !allowCustom && <p className="searchable-empty">No matches. Try another spelling.</p>}
        </div>
        {value && <button type="button" className="searchable-clear" onClick={() => { onChange(""); setQuery(""); }}><X size={14} /> Clear {label.toLowerCase()}</button>}
      </div>}
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}
